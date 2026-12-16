import { getBuiltinIcon } from '../data/icons';
import {
  ArrowLayer,
  EditorDocument,
  EditorLayer,
  IconLayer,
  MainImageLayer,
  RectangleLayer,
  TextLayer,
} from '../types/editor';
import { getFontCss, measureTextLayer } from './bounds';

const imageCache = new Map<string, HTMLImageElement>();
const alphaCanvasCache = new Map<
  string,
  { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D }
>();

export function isMainImagePixelOpaque(
  layer: MainImageLayer,
  canvasX: number,
  canvasY: number
): boolean {
  const img = imageCache.get(layer.src);
  if (!img || !img.complete || img.naturalWidth === 0) return true;
  if (
    canvasX < layer.x ||
    canvasY < layer.y ||
    canvasX > layer.x + layer.width ||
    canvasY > layer.y + layer.height
  ) {
    return false;
  }

  let cached = alphaCanvasCache.get(layer.src);
  if (!cached) {
    const c = document.createElement('canvas');
    // Sample at a compact resolution (max 300px) for instant alpha lookups
    const scale = Math.min(1, 300 / Math.max(img.naturalWidth, img.naturalHeight));
    c.width = Math.max(1, Math.round(img.naturalWidth * scale));
    c.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return true;
    ctx.drawImage(img, 0, 0, c.width, c.height);
    cached = { canvas: c, ctx };
    alphaCanvasCache.set(layer.src, cached);
  }

  const u = (canvasX - layer.x) / Math.max(1, layer.width);
  const v = (canvasY - layer.y) / Math.max(1, layer.height);
  const px = Math.min(cached.canvas.width - 1, Math.max(0, Math.floor(u * cached.canvas.width)));
  const py = Math.min(cached.canvas.height - 1, Math.max(0, Math.floor(v * cached.canvas.height)));
  const alpha = cached.ctx.getImageData(px, py, 1, 1).data[3];
  return alpha >= 16;
}

export function loadImageCached(
  src: string,
  onLoad?: () => void
): HTMLImageElement | null {
  if (!src) return null;
  const existing = imageCache.get(src);
  if (existing) {
    if (existing.complete && existing.naturalWidth > 0) {
      return existing;
    }
    if (onLoad) {
      existing.addEventListener('load', onLoad, { once: true });
    }
    return null;
  }

  const img = new Image();
  img.crossOrigin = 'anonymous';
  imageCache.set(src, img);
  if (onLoad) {
    img.addEventListener('load', onLoad, { once: true });
  }
  img.src = src;
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function preloadDocumentImages(doc: EditorDocument): Promise<void> {
  const srcs: string[] = [];
  for (const layer of doc.layers) {
    if (layer.type === 'main-image' && layer.src) srcs.push(layer.src);
    if (layer.type === 'rectangle' && layer.customImageSrc)
      srcs.push(layer.customImageSrc);
    if (layer.type === 'icon' && layer.source === 'custom' && layer.customSrc)
      srcs.push(layer.customSrc);
  }
  return Promise.all(
    srcs.map(
      (src) =>
        new Promise<void>((resolve) => {
          const cached = imageCache.get(src);
          if (cached && cached.complete) {
            resolve();
            return;
          }
          const img = cached ?? new Image();
          img.crossOrigin = 'anonymous';
          if (!cached) {
            imageCache.set(src, img);
            img.src = src;
          }
          img.addEventListener('load', () => resolve(), { once: true });
          img.addEventListener('error', () => resolve(), { once: true });
        })
    )
  ).then(() => undefined);
}

function drawMainImage(
  ctx: CanvasRenderingContext2D,
  layer: MainImageLayer,
  onAssetLoaded?: () => void
) {
  const img = loadImageCached(layer.src, onAssetLoaded);
  if (!img) return;
  ctx.drawImage(img, layer.x, layer.y, layer.width, layer.height);
}

function drawRectangle(
  ctx: CanvasRenderingContext2D,
  layer: RectangleLayer,
  mainImageLayer: MainImageLayer | undefined,
  onAssetLoaded?: () => void
) {
  const { x, y, width, height } = layer;
  const maxR = Math.min(width / 2, height / 2);
  const r = Math.max(0, Math.min(layer.radius, maxR));
  const bw = Math.max(0, layer.borderWidth);
  const borderPos = layer.borderPosition ?? 'center';

  // Stroke centerline geometry depending on border alignment
  const strokeOffset =
    borderPos === 'inside' ? -bw / 2 : borderPos === 'outside' ? bw / 2 : 0;
  const sx = x - strokeOffset;
  const sy = y - strokeOffset;
  const sw = width + strokeOffset * 2;
  const sh = height + strokeOffset * 2;
  const sr =
    r > 0
      ? Math.max(0, Math.min(r + strokeOffset, sw / 2, sh / 2))
      : 0;

  // Outer silhouette for shadow casting
  const outerOffset =
    borderPos === 'inside' ? 0 : borderPos === 'outside' ? bw : bw / 2;
  const ox = x - outerOffset;
  const oy = y - outerOffset;
  const ow = width + outerOffset * 2;
  const oh = height + outerOffset * 2;
  const or =
    r > 0
      ? Math.max(0, Math.min(r + outerOffset, ow / 2, oh / 2))
      : 0;

  ctx.save();

  // Drop shadow around the outer silhouette (shape + border)
  if (layer.shadow) {
    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.22)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 4;
    if (layer.backgroundColor === 'transparent') {
      if (bw > 0 && sw > 0 && sh > 0) {
        ctx.beginPath();
        ctx.roundRect(sx, sy, sw, sh, sr);
        ctx.strokeStyle = layer.borderColor;
        ctx.lineWidth = bw;
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.roundRect(x, y, width, height, r);
        ctx.strokeStyle = layer.borderColor;
        ctx.lineWidth = Math.max(1, bw);
        ctx.stroke();
      }
    } else {
      ctx.beginPath();
      ctx.roundRect(ox, oy, ow, oh, or);
      ctx.fillStyle =
        bw > 0 && borderPos !== 'inside'
          ? layer.borderColor
          : layer.backgroundColor;
      ctx.fill();
    }
    ctx.restore();
  }

  // Clipped interior
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, r);
  ctx.clip();

  if (layer.backgroundColor !== 'transparent') {
    ctx.fillStyle = layer.backgroundColor;
    ctx.fillRect(x, y, width, height);
  }

  if (layer.mode === 'loupe') {
    if (mainImageLayer && mainImageLayer.visible) {
      const img = loadImageCached(mainImageLayer.src, onAssetLoaded);
      if (img) {
        const rectCx = x + width / 2;
        const rectCy = y + height / 2;
        const aimX = rectCx + layer.loupeOffsetX;
        const aimY = rectCy + layer.loupeOffsetY;
        const z = layer.loupeZoom;

        const drawX = rectCx + (mainImageLayer.x - aimX) * z;
        const drawY = rectCy + (mainImageLayer.y - aimY) * z;
        const drawW = mainImageLayer.width * z;
        const drawH = mainImageLayer.height * z;

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, drawX, drawY, drawW, drawH);
      }
    }
  } else if (layer.mode === 'image' && layer.customImageSrc) {
    const img = loadImageCached(layer.customImageSrc, onAssetLoaded);
    if (img) {
      // Base "cover" fit inside rectangle, multiplied by customImageZoom + offset
      const natW = img.naturalWidth || layer.customImageNaturalWidth || width;
      const natH = img.naturalHeight || layer.customImageNaturalHeight || height;
      const baseScale = Math.max(width / natW, height / natH);
      const drawW = natW * baseScale * layer.customImageZoom;
      const drawH = natH * baseScale * layer.customImageZoom;
      const drawX = x + (width - drawW) / 2 + layer.customImageOffsetX;
      const drawY = y + (height - drawH) / 2 + layer.customImageOffsetY;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, drawX, drawY, drawW, drawH);
    }
  }

  ctx.restore();

  // Crisp border stroke on top
  if (bw > 0) {
    if (sw > 0 && sh > 0) {
      ctx.beginPath();
      ctx.roundRect(sx, sy, sw, sh, sr);
      ctx.strokeStyle = layer.borderColor;
      ctx.lineWidth = bw;
      ctx.stroke();
    } else {
      // Fallback if inside border thickness exceeds box dimensions
      ctx.beginPath();
      ctx.roundRect(x, y, width, height, r);
      ctx.fillStyle = layer.borderColor;
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawArrow(ctx: CanvasRenderingContext2D, layer: ArrowLayer) {
  const { x, y, size, rotation, color } = layer;
  const cx = x + size / 2;
  const cy = y + size / 2;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rotation * Math.PI) / 180);

  // Triangle pointing right (0 deg) centered inside [-size/2, size/2]
  const tipX = size * 0.44;
  const baseX = -size * 0.4;
  const halfH = size * 0.44;

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(tipX, 0);
  ctx.lineTo(baseX, -halfH);
  ctx.lineTo(baseX, halfH);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawIcon(
  ctx: CanvasRenderingContext2D,
  layer: IconLayer,
  onAssetLoaded?: () => void
) {
  const { x, y, width, height, rotation } = layer;
  const cx = x + width / 2;
  const cy = y + height / 2;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rotation * Math.PI) / 180);

  if (layer.source === 'builtin') {
    const def = getBuiltinIcon(layer.builtinId);
    ctx.translate(-width / 2, -height / 2);
    ctx.scale(width / def.viewBox, height / def.viewBox);
    def.drawToCanvas(ctx, layer.color);
  } else if (layer.customSrc) {
    const img = loadImageCached(layer.customSrc, onAssetLoaded);
    if (img) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, -width / 2, -height / 2, width, height);
    }
  }

  ctx.restore();
}

function drawText(ctx: CanvasRenderingContext2D, layer: TextLayer) {
  const measured = measureTextLayer(layer);
  ctx.save();
  ctx.font = `${layer.bold ? '700' : '400'} ${layer.fontSize}px ${getFontCss(layer.fontFamily)}`;
  ctx.fillStyle = layer.color;
  ctx.textBaseline = 'top';
  ctx.textAlign = layer.align;

  let drawX = layer.x;
  if (layer.align === 'center') drawX = layer.x + measured.width / 2;
  if (layer.align === 'right') drawX = layer.x + measured.width;

  measured.lines.forEach((line, idx) => {
    ctx.fillText(line, drawX, layer.y + idx * measured.lineHeight);
  });

  ctx.restore();
}

export function renderDocumentToCanvas(
  canvas: HTMLCanvasElement,
  doc: EditorDocument,
  options?: {
    scaleX?: number;
    scaleY?: number;
    onAssetLoaded?: () => void;
  }
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const scaleX = options?.scaleX ?? 1;
  const scaleY = options?.scaleY ?? 1;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.scale(scaleX, scaleY);

  const mainImageLayer = doc.layers.find(
    (l): l is MainImageLayer => l.type === 'main-image'
  );

  for (const layer of doc.layers) {
    if (!layer.visible) continue;
    switch (layer.type) {
      case 'main-image':
        drawMainImage(ctx, layer, options?.onAssetLoaded);
        break;
      case 'rectangle':
        drawRectangle(ctx, layer, mainImageLayer, options?.onAssetLoaded);
        break;
      case 'arrow':
        drawArrow(ctx, layer);
        break;
      case 'icon':
        drawIcon(ctx, layer, options?.onAssetLoaded);
        break;
      case 'text':
        drawText(ctx, layer);
        break;
    }
  }

  ctx.restore();
}
