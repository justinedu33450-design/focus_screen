/**
 * Trims fully/nearly transparent outer pixels from an image Data URL
 * while preserving alpha transparency (rounded corners, soft shadows, etc.).
 */
export function trimTransparentPixels(
  src: string,
  alphaThreshold = 2
): Promise<{ src: string; width: number; height: number; trimmed: boolean }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      if (!w || !h) {
        resolve({ src, width: 200, height: 200, trimmed: false });
        return;
      }

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        resolve({ src, width: w, height: h, trimmed: false });
        return;
      }

      ctx.drawImage(img, 0, 0);
      let imageData: ImageData;
      try {
        imageData = ctx.getImageData(0, 0, w, h);
      } catch {
        resolve({ src, width: w, height: h, trimmed: false });
        return;
      }

      const data = imageData.data;
      let minX = w;
      let minY = h;
      let maxX = -1;
      let maxY = -1;

      for (let y = 0; y < h; y++) {
        const rowOffset = y * w * 4;
        for (let x = 0; x < w; x++) {
          const alpha = data[rowOffset + x * 4 + 3];
          if (alpha > alphaThreshold) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      // Completely transparent image
      if (maxX < minX || maxY < minY) {
        resolve({ src, width: w, height: h, trimmed: false });
        return;
      }

      // Already tightly cropped
      if (minX === 0 && minY === 0 && maxX === w - 1 && maxY === h - 1) {
        resolve({ src, width: w, height: h, trimmed: false });
        return;
      }

      const trimW = maxX - minX + 1;
      const trimH = maxY - minY + 1;
      const out = document.createElement('canvas');
      out.width = trimW;
      out.height = trimH;
      const outCtx = out.getContext('2d');
      if (!outCtx) {
        resolve({ src, width: w, height: h, trimmed: false });
        return;
      }

      outCtx.drawImage(img, minX, minY, trimW, trimH, 0, 0, trimW, trimH);
      resolve({
        src: out.toDataURL('image/png'),
        width: trimW,
        height: trimH,
        trimmed: true,
      });
    };
    img.onerror = () => {
      resolve({ src, width: 200, height: 200, trimmed: false });
    };
    img.src = src;
  });
}
