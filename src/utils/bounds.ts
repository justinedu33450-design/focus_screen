import {
  BoundingBox,
  EditorLayer,
  FONT_OPTIONS,
  SAFETY_MARGIN,
  TextLayer,
} from '../types/editor';

let measureCtx: CanvasRenderingContext2D | null = null;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!measureCtx) {
    const c = document.createElement('canvas');
    measureCtx = c.getContext('2d');
  }
  return measureCtx;
}

export function getFontCss(fontFamilyId: TextLayer['fontFamily']): string {
  return FONT_OPTIONS.find((f) => f.id === fontFamilyId)?.css ?? 'Arial, sans-serif';
}

export function measureTextLayer(layer: TextLayer): {
  width: number;
  height: number;
  lineHeight: number;
  lines: string[];
} {
  const lines = (layer.text || ' ').split('\n');
  const lineHeight = Math.round(layer.fontSize * 1.18);
  const ctx = getMeasureContext();
  if (!ctx) {
    const approxWidth = Math.max(
      20,
      ...lines.map((l) => l.length * layer.fontSize * 0.58)
    );
    return {
      width: Math.ceil(approxWidth),
      height: Math.max(lineHeight, lines.length * lineHeight),
      lineHeight,
      lines,
    };
  }

  ctx.save();
  ctx.font = `${layer.bold ? '700' : '400'} ${layer.fontSize}px ${getFontCss(layer.fontFamily)}`;
  let maxW = 12;
  for (const line of lines) {
    const w = ctx.measureText(line || ' ').width;
    if (w > maxW) maxW = w;
  }
  ctx.restore();

  return {
    width: Math.ceil(maxW),
    height: Math.max(lineHeight, lines.length * lineHeight),
    lineHeight,
    lines,
  };
}

function getRotatedAABB(
  cx: number,
  cy: number,
  w: number,
  h: number,
  angleDeg: number
): BoundingBox {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const rw = w * cos + h * sin;
  const rh = w * sin + h * cos;
  return {
    x: cx - rw / 2,
    y: cy - rh / 2,
    width: rw,
    height: rh,
  };
}

/**
 * Returns the unrotated axis-aligned box used for handles (x, y, width, height)
 */
export function getLayerBox(layer: EditorLayer): BoundingBox {
  switch (layer.type) {
    case 'main-image':
    case 'rectangle':
    case 'icon':
      return {
        x: layer.x,
        y: layer.y,
        width: layer.width,
        height: layer.height,
      };
    case 'arrow':
      return {
        x: layer.x,
        y: layer.y,
        width: layer.size,
        height: layer.size,
      };
    case 'text': {
      const m = measureTextLayer(layer);
      return {
        x: layer.x,
        y: layer.y,
        width: m.width,
        height: m.height,
      };
    }
  }
}

/**
 * Returns the visual outer bounding box (accounting for rotation and border stroke)
 * used for snapping & safety-margin checks.
 */
export function getLayerVisualBounds(layer: EditorLayer): BoundingBox {
  switch (layer.type) {
    case 'main-image':
      return {
        x: layer.x,
        y: layer.y,
        width: layer.width,
        height: layer.height,
      };
    case 'rectangle': {
      const bw = Math.max(0, layer.borderWidth);
      const pos = layer.borderPosition ?? 'center';
      const outset =
        pos === 'inside' ? 0 : pos === 'outside' ? bw : bw / 2;
      return {
        x: layer.x - outset,
        y: layer.y - outset,
        width: layer.width + outset * 2,
        height: layer.height + outset * 2,
      };
    }
    case 'arrow': {
      const cx = layer.x + layer.size / 2;
      const cy = layer.y + layer.size / 2;
      return getRotatedAABB(cx, cy, layer.size, layer.size, layer.rotation);
    }
    case 'icon': {
      const cx = layer.x + layer.width / 2;
      const cy = layer.y + layer.height / 2;
      return getRotatedAABB(cx, cy, layer.width, layer.height, layer.rotation);
    }
    case 'text':
      return getLayerBox(layer);
  }
}

export function isLayerOutOfSafeMargin(
  layer: EditorLayer,
  canvasWidth: number,
  canvasHeight: number,
  safetyMargin: number = SAFETY_MARGIN
): boolean {
  if (!layer.visible) return false;
  const b = getLayerVisualBounds(layer);
  const eps = 0.5;
  return (
    b.x < safetyMargin - eps ||
    b.y < safetyMargin - eps ||
    b.x + b.width > canvasWidth - safetyMargin + eps ||
    b.y + b.height > canvasHeight - safetyMargin + eps
  );
}
