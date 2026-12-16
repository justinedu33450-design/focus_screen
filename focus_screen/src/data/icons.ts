export interface BuiltinIconDef {
  id: string;
  label: string;
  viewBox: number;
  /** Draws the icon onto a Canvas 2D context inside a (0,0)-(100,100) coordinate box */
  drawToCanvas: (ctx: CanvasRenderingContext2D, color: string) => void;
  /** SVG markup inside viewBox="0 0 100 100" using currentColor for crisp UI thumbnails */
  svgContent: string;
}

export const BUILTIN_ICONS: BuiltinIconDef[] = [
  {
    id: 'chrono',
    label: 'Chrono',
    viewBox: 100,
    svgContent: `
      <circle cx="50" cy="56" r="32" fill="none" stroke="currentColor" stroke-width="7" />
      <path d="M41 14 L59 14 M50 14 L50 24" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" />
      <path d="M74 30 L82 22 M26 30 L18 22" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" />
      <path d="M50 38 L50 56 L64 64" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" />
    `,
    drawToCanvas: (ctx, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.arc(50, 56, 32, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(41, 14);
      ctx.lineTo(59, 14);
      ctx.moveTo(50, 14);
      ctx.lineTo(50, 24);
      ctx.moveTo(74, 30);
      ctx.lineTo(82, 22);
      ctx.moveTo(26, 30);
      ctx.lineTo(18, 22);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(50, 38);
      ctx.lineTo(50, 56);
      ctx.lineTo(64, 64);
      ctx.stroke();
    },
  },
  {
    id: 'power',
    label: 'Marche / Arrêt',
    viewBox: 100,
    svgContent: `
      <path d="M30 27 A32 32 0 1 0 70 27" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" />
      <line x1="50" y1="14" x2="50" y2="50" stroke="currentColor" stroke-width="8" stroke-linecap="round" />
    `,
    drawToCanvas: (ctx, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(50, 54, 32, -Math.PI * 0.28, Math.PI * 1.28, false);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(50, 14);
      ctx.lineTo(50, 50);
      ctx.stroke();
    },
  },
  {
    id: 'arrow-right',
    label: 'Flèche simple',
    viewBox: 100,
    svgContent: `
      <line x1="16" y1="50" x2="78" y2="50" stroke="currentColor" stroke-width="8" stroke-linecap="round" />
      <polyline points="56,26 82,50 56,74" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" />
    `,
    drawToCanvas: (ctx, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(16, 50);
      ctx.lineTo(78, 50);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(56, 26);
      ctx.lineTo(82, 50);
      ctx.lineTo(56, 74);
      ctx.stroke();
    },
  },
  {
    id: 'circle-outline',
    label: 'Cercle repère',
    viewBox: 100,
    svgContent: `
      <circle cx="50" cy="50" r="36" fill="none" stroke="currentColor" stroke-width="7" />
    `,
    drawToCanvas: (ctx, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(50, 50, 36, 0, Math.PI * 2);
      ctx.stroke();
    },
  },
  {
    id: 'circle-dashed',
    label: 'Cercle pointillé',
    viewBox: 100,
    svgContent: `
      <circle cx="50" cy="50" r="36" fill="none" stroke="currentColor" stroke-width="7" stroke-dasharray="14 10" stroke-linecap="round" />
    `,
    drawToCanvas: (ctx, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.arc(50, 50, 36, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    },
  },
  {
    id: 'eye',
    label: 'Œil / Aperçu',
    viewBox: 100,
    svgContent: `
      <path d="M10 50 Q50 14 90 50 Q50 86 10 50 Z" fill="none" stroke="currentColor" stroke-width="7" stroke-linejoin="round" />
      <circle cx="50" cy="50" r="13" fill="none" stroke="currentColor" stroke-width="7" />
      <circle cx="50" cy="50" r="5" fill="currentColor" />
    `,
    drawToCanvas: (ctx, color) => {
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = 7;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(10, 50);
      ctx.quadraticCurveTo(50, 14, 90, 50);
      ctx.quadraticCurveTo(50, 86, 10, 50);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(50, 50, 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(50, 50, 5, 0, Math.PI * 2);
      ctx.fill();
    },
  },
  {
    id: 'touch-hold',
    label: 'Appui long',
    viewBox: 100,
    svgContent: `
      <circle cx="50" cy="30" r="18" fill="none" stroke="currentColor" stroke-width="6" />
      <path d="M42 78 L42 36 A8 8 0 0 1 58 36 L58 78" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" />
      <line x1="34" y1="84" x2="66" y2="84" stroke="currentColor" stroke-width="7" stroke-linecap="round" />
    `,
    drawToCanvas: (ctx, color) => {
      ctx.strokeStyle = color;
      ctx.lineCap = 'round';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(50, 32, 18, Math.PI * 0.85, Math.PI * 0.15, false);
      ctx.stroke();
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(42, 78);
      ctx.lineTo(42, 36);
      ctx.arc(50, 36, 8, Math.PI, 0, false);
      ctx.lineTo(58, 78);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(34, 84);
      ctx.lineTo(66, 84);
      ctx.stroke();
    },
  },
  {
    id: 'volume',
    label: 'Haut-parleur',
    viewBox: 100,
    svgContent: `
      <polygon points="18,40 34,40 54,22 54,78 34,60 18,60" fill="none" stroke="currentColor" stroke-width="7" stroke-linejoin="round" />
      <path d="M68 36 A20 20 0 0 1 68 64" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" />
      <path d="M78 24 A34 34 0 0 1 78 76" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" />
    `,
    drawToCanvas: (ctx, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 7;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(18, 40);
      ctx.lineTo(34, 40);
      ctx.lineTo(54, 22);
      ctx.lineTo(54, 78);
      ctx.lineTo(34, 60);
      ctx.lineTo(18, 60);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(58, 50, 18, -Math.PI * 0.35, Math.PI * 0.35, false);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(58, 50, 30, -Math.PI * 0.4, Math.PI * 0.4, false);
      ctx.stroke();
    },
  },
  {
    id: 'mic',
    label: 'Microphone',
    viewBox: 100,
    svgContent: `
      <rect x="38" y="16" width="24" height="40" rx="12" fill="none" stroke="currentColor" stroke-width="7" />
      <path d="M26 48 A24 24 0 0 0 74 48" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" />
      <line x1="50" y1="72" x2="50" y2="86" stroke="currentColor" stroke-width="7" stroke-linecap="round" />
      <line x1="34" y1="86" x2="66" y2="86" stroke="currentColor" stroke-width="7" stroke-linecap="round" />
    `,
    drawToCanvas: (ctx, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.roundRect(38, 16, 24, 40, 12);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(50, 48, 24, 0, Math.PI, false);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(50, 72);
      ctx.lineTo(50, 86);
      ctx.moveTo(34, 86);
      ctx.lineTo(66, 86);
      ctx.stroke();
    },
  },
  {
    id: 'usb',
    label: 'Port USB-C',
    viewBox: 100,
    svgContent: `
      <rect x="14" y="34" width="72" height="32" rx="16" fill="none" stroke="currentColor" stroke-width="7" />
      <line x1="30" y1="50" x2="70" y2="50" stroke="currentColor" stroke-width="7" stroke-linecap="round" />
    `,
    drawToCanvas: (ctx, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.roundRect(14, 34, 72, 32, 16);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(30, 50);
      ctx.lineTo(70, 50);
      ctx.stroke();
    },
  },
  {
    id: 'sim',
    label: 'Carte SIM',
    viewBox: 100,
    svgContent: `
      <path d="M26 14 L60 14 L76 30 L76 86 L26 86 Z" fill="none" stroke="currentColor" stroke-width="7" stroke-linejoin="round" />
      <rect x="38" y="46" width="24" height="24" rx="3" fill="none" stroke="currentColor" stroke-width="6" />
    `,
    drawToCanvas: (ctx, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 7;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(26, 14);
      ctx.lineTo(60, 14);
      ctx.lineTo(76, 30);
      ctx.lineTo(76, 86);
      ctx.lineTo(26, 86);
      ctx.closePath();
      ctx.stroke();
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(38, 46, 24, 24, 3);
      ctx.stroke();
    },
  },
  {
    id: 'refresh',
    label: 'Redémarrage',
    viewBox: 100,
    svgContent: `
      <path d="M78 44 A29 29 0 1 0 74 68" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" />
      <polyline points="62,46 80,46 80,28" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" />
    `,
    drawToCanvas: (ctx, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.arc(50, 50, 29, Math.PI * 0.22, -Math.PI * 0.08, false);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(62, 46);
      ctx.lineTo(80, 46);
      ctx.lineTo(80, 28);
      ctx.stroke();
    },
  },
  {
    id: 'alert',
    label: 'Attention',
    viewBox: 100,
    svgContent: `
      <polygon points="50,14 88,82 12,82" fill="none" stroke="currentColor" stroke-width="7" stroke-linejoin="round" />
      <line x1="50" y1="38" x2="50" y2="58" stroke="currentColor" stroke-width="7" stroke-linecap="round" />
      <circle cx="50" cy="70" r="4" fill="currentColor" />
    `,
    drawToCanvas: (ctx, color) => {
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = 7;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(50, 14);
      ctx.lineTo(88, 82);
      ctx.lineTo(12, 82);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(50, 38);
      ctx.lineTo(50, 58);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(50, 70, 4, 0, Math.PI * 2);
      ctx.fill();
    },
  },
  {
    id: 'battery',
    label: 'Batterie',
    viewBox: 100,
    svgContent: `
      <rect x="14" y="30" width="66" height="40" rx="6" fill="none" stroke="currentColor" stroke-width="7" />
      <line x1="86" y1="42" x2="86" y2="58" stroke="currentColor" stroke-width="7" stroke-linecap="round" />
      <polygon points="52,37 40,52 50,52 46,63 58,48 48,48" fill="currentColor" />
    `,
    drawToCanvas: (ctx, color) => {
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.roundRect(14, 30, 66, 40, 6);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(86, 42);
      ctx.lineTo(86, 58);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(52, 37);
      ctx.lineTo(40, 52);
      ctx.lineTo(50, 52);
      ctx.lineTo(46, 63);
      ctx.lineTo(58, 48);
      ctx.lineTo(48, 48);
      ctx.closePath();
      ctx.fill();
    },
  },
  {
    id: 'plus',
    label: 'Plus (+)',
    viewBox: 100,
    svgContent: `
      <circle cx="50" cy="50" r="34" fill="none" stroke="currentColor" stroke-width="7" />
      <line x1="50" y1="33" x2="50" y2="67" stroke="currentColor" stroke-width="7" stroke-linecap="round" />
      <line x1="33" y1="50" x2="67" y2="50" stroke="currentColor" stroke-width="7" stroke-linecap="round" />
    `,
    drawToCanvas: (ctx, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(50, 50, 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(50, 33);
      ctx.lineTo(50, 67);
      ctx.moveTo(33, 50);
      ctx.lineTo(67, 50);
      ctx.stroke();
    },
  },
  {
    id: 'minus',
    label: 'Moins (-)',
    viewBox: 100,
    svgContent: `
      <circle cx="50" cy="50" r="34" fill="none" stroke="currentColor" stroke-width="7" />
      <line x1="33" y1="50" x2="67" y2="50" stroke="currentColor" stroke-width="7" stroke-linecap="round" />
    `,
    drawToCanvas: (ctx, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(50, 50, 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(33, 50);
      ctx.lineTo(67, 50);
      ctx.stroke();
    },
  },
];

export function getBuiltinIcon(id: string): BuiltinIconDef {
  return BUILTIN_ICONS.find((icon) => icon.id === id) ?? BUILTIN_ICONS[0];
}
