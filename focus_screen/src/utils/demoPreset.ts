import { DEFAULT_ACCENT_COLOR, EditorDocument } from '../types/editor';

/**
 * Generates a high-resolution transparent smartphone PNG locally in the browser
 * so users can test the loupe, callouts, arrows, icons, and labels immediately.
 */
export function generateDemoPhonePng(): {
  src: string;
  width: number;
  height: number;
} {
  const w = 640;
  const h = 1120;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);

  // Soft floor drop shadow
  ctx.save();
  const shadowGrad = ctx.createRadialGradient(w / 2, 1068, 20, w / 2, 1068, 250);
  shadowGrad.addColorStop(0, 'rgba(15, 23, 42, 0.32)');
  shadowGrad.addColorStop(0.55, 'rgba(15, 23, 42, 0.12)');
  shadowGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.save();
  ctx.translate(w / 2, 1068);
  ctx.scale(1, 0.14);
  ctx.beginPath();
  ctx.arc(0, 0, 260, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();

  // Side hardware buttons on right edge (Volume rocker + Power button)
  const bodyX = 110;
  const bodyY = 50;
  const bodyW = 420;
  const bodyH = 950;
  const bodyR = 64;

  // Volume rocker (upper right)
  ctx.fillStyle = '#9ca3af';
  ctx.beginPath();
  ctx.roundRect(bodyX + bodyW - 4, 240, 14, 130, 5);
  ctx.fill();
  ctx.fillStyle = '#d1d5db';
  ctx.beginPath();
  ctx.roundRect(bodyX + bodyW + 2, 244, 6, 122, 3);
  ctx.fill();

  // Power button (middle right)
  ctx.fillStyle = '#6b7280';
  ctx.beginPath();
  ctx.roundRect(bodyX + bodyW - 4, 415, 14, 72, 5);
  ctx.fill();
  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.roundRect(bodyX + bodyW + 2, 419, 6, 64, 3);
  ctx.fill();

  // Outer metallic chassis
  const frameGrad = ctx.createLinearGradient(bodyX, bodyY, bodyX + bodyW, bodyY + bodyH);
  frameGrad.addColorStop(0, '#374151');
  frameGrad.addColorStop(0.3, '#1f2937');
  frameGrad.addColorStop(0.7, '#111827');
  frameGrad.addColorStop(1, '#374151');

  ctx.fillStyle = frameGrad;
  ctx.beginPath();
  ctx.roundRect(bodyX, bodyY, bodyW, bodyH, bodyR);
  ctx.fill();

  // Subtle metallic highlight rim
  ctx.strokeStyle = '#6b7280';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(bodyX + 3, bodyY + 3, bodyW - 6, bodyH - 6, bodyR - 2);
  ctx.stroke();

  // Inner black bezel
  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.roundRect(bodyX + 10, bodyY + 10, bodyW - 20, bodyH - 20, bodyR - 8);
  ctx.fill();

  // Glass screen area with subtle reflection
  const scrX = bodyX + 24;
  const scrY = bodyY + 24;
  const scrW = bodyW - 48;
  const scrH = bodyH - 48;
  const scrR = bodyR - 18;

  const screenGrad = ctx.createLinearGradient(scrX, scrY, scrX + scrW, scrY + scrH);
  screenGrad.addColorStop(0, '#1e2024');
  screenGrad.addColorStop(0.4, '#141518');
  screenGrad.addColorStop(1, '#0c0d0f');
  ctx.fillStyle = screenGrad;
  ctx.beginPath();
  ctx.roundRect(scrX, scrY, scrW, scrH, scrR);
  ctx.fill();

  // Earpiece speaker slit
  ctx.fillStyle = '#27272a';
  ctx.beginPath();
  ctx.roundRect(w / 2 - 42, bodyY + 16, 84, 5, 2.5);
  ctx.fill();

  // Front punch-hole camera
  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.arc(w / 2, scrY + 26, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(w / 2, scrY + 26, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(w / 2 - 2, scrY + 24, 2.5, 0, Math.PI * 2);
  ctx.fill();

  return {
    src: canvas.toDataURL('image/png'),
    width: w,
    height: h,
  };
}

export function createDemoDocument(): EditorDocument {
  const phone = generateDemoPhonePng();
  const displayHeight = 368;
  const displayWidth = Math.round((phone.width / phone.height) * displayHeight);

  return {
    canvasWidth: 360,
    canvasHeight: 450,
    layers: [
      {
        id: 'layer-phone',
        type: 'main-image',
        name: 'Smartphone (PNG)',
        visible: true,
        src: phone.src,
        naturalWidth: phone.width,
        naturalHeight: phone.height,
        x: 12,
        y: 66,
        width: displayWidth,
        height: displayHeight,
      },
      {
        id: 'layer-chrono-icon',
        type: 'icon',
        name: 'Icône Chrono',
        visible: true,
        x: 68,
        y: 18,
        width: 34,
        height: 34,
        rotation: 0,
        source: 'builtin',
        builtinId: 'chrono',
        customSrc: null,
        color: DEFAULT_ACCENT_COLOR,
      },
      {
        id: 'layer-text-10s',
        type: 'text',
        name: '10 secondes',
        visible: true,
        x: 108,
        y: 16,
        text: '10\nsecondes',
        mode: 'preset',
        fontFamily: 'Plus Jakarta Sans',
        fontSize: 16,
        bold: true,
        color: DEFAULT_ACCENT_COLOR,
        align: 'left',
      },
      {
        id: 'layer-loupe-buttons',
        type: 'rectangle',
        name: 'Loupe boutons latéraux',
        visible: true,
        x: 204,
        y: 16,
        width: 140,
        height: 140,
        radius: 16,
        borderColor: DEFAULT_ACCENT_COLOR,
        borderWidth: 2,
        backgroundColor: '#FFFFFF',
        shadow: true,
        mode: 'loupe',
        loupeZoom: 1.8,
        loupeOffsetX: -94,
        loupeOffsetY: 104,
        customImageSrc: null,
        customImageNaturalWidth: 0,
        customImageNaturalHeight: 0,
        customImageZoom: 1,
        customImageOffsetX: 0,
        customImageOffsetY: 0,
      },
      {
        id: 'layer-arrow-loupe-1',
        type: 'arrow',
        name: 'Flèche loupe haut',
        visible: true,
        x: 288,
        y: 38,
        size: 16,
        rotation: 180,
        color: DEFAULT_ACCENT_COLOR,
      },
      {
        id: 'layer-arrow-loupe-2',
        type: 'arrow',
        name: 'Flèche loupe bas',
        visible: true,
        x: 288,
        y: 120,
        size: 16,
        rotation: 180,
        color: DEFAULT_ACCENT_COLOR,
      },
      {
        id: 'layer-arrow-vol',
        type: 'arrow',
        name: 'Flèche Volume haut',
        visible: true,
        x: 198,
        y: 158,
        size: 15,
        rotation: 180,
        color: DEFAULT_ACCENT_COLOR,
      },
      {
        id: 'layer-text-vol',
        type: 'text',
        name: 'Volume haut',
        visible: true,
        x: 217,
        y: 157,
        text: 'Volume haut',
        mode: 'preset',
        fontFamily: 'Plus Jakarta Sans',
        fontSize: 13,
        bold: true,
        color: DEFAULT_ACCENT_COLOR,
        align: 'left',
      },
      {
        id: 'layer-arrow-power',
        type: 'arrow',
        name: 'Flèche Marche / Arrêt',
        visible: true,
        x: 198,
        y: 206,
        size: 15,
        rotation: 180,
        color: DEFAULT_ACCENT_COLOR,
      },
      {
        id: 'layer-text-power',
        type: 'text',
        name: 'Marche / Arrêt',
        visible: true,
        x: 217,
        y: 205,
        text: 'Marche / Arrêt',
        mode: 'preset',
        fontFamily: 'Plus Jakarta Sans',
        fontSize: 13,
        bold: true,
        color: DEFAULT_ACCENT_COLOR,
        align: 'left',
      },
    ],
  };
}
