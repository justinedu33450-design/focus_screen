export const MAX_CANVAS_WIDTH = 600;
export const MAX_CANVAS_HEIGHT = 500;
export const MIN_CANVAS_SIZE = 40;
export const SAFETY_MARGIN = 10;
export const DEFAULT_ACCENT_COLOR = '#1F3A5F';
export const MAX_HISTORY_STEPS = 80;

export const FONT_OPTIONS = [
  { id: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans', css: '"Plus Jakarta Sans", sans-serif' },
  { id: 'DM Sans', label: 'DM Sans', css: '"DM Sans", sans-serif' },
  { id: 'Arial', label: 'Arial', css: 'Arial, Helvetica, sans-serif' },
  { id: 'Verdana', label: 'Verdana', css: 'Verdana, Geneva, sans-serif' },
  { id: 'Trebuchet MS', label: 'Trebuchet MS', css: '"Trebuchet MS", Helvetica, sans-serif' },
] as const;

export type FontId = (typeof FONT_OPTIONS)[number]['id'];

export const DEFAULT_TEXT_PRESETS = [
  'Volume haut',
  'Volume bas',
  'Marche / Arrêt',
  '10 secondes',
  'Maintenir appuyé',
  'Port USB-C',
  'Tiroir SIM',
  'Haut-parleur',
  'Microphone',
];

export type LayerType = 'main-image' | 'rectangle' | 'arrow' | 'icon' | 'text';

export interface BaseLayer {
  id: string;
  type: LayerType;
  name: string;
  visible: boolean;
}

export interface MainImageLayer extends BaseLayer {
  type: 'main-image';
  src: string;
  naturalWidth: number;
  naturalHeight: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export type RectangleMode = 'loupe' | 'image';
export type BorderPosition = 'inside' | 'center' | 'outside';

export interface RectangleLayer extends BaseLayer {
  type: 'rectangle';
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
  borderColor: string;
  borderWidth: number;
  borderPosition?: BorderPosition;
  backgroundColor: string;
  shadow: boolean;
  mode: RectangleMode;
  // Loupe settings
  loupeZoom: number; // 1 to 6
  loupeOffsetX: number; // px offset from rectangle center
  loupeOffsetY: number;
  // Custom image mode settings
  customImageSrc: string | null;
  customImageNaturalWidth: number;
  customImageNaturalHeight: number;
  customImageZoom: number; // 0.5 to 5
  customImageOffsetX: number;
  customImageOffsetY: number;
}

export interface ArrowLayer extends BaseLayer {
  type: 'arrow';
  x: number;
  y: number;
  size: number; // width/height bounding box size
  rotation: number; // degrees: 0=right, 90=down, 180=left, 270=up
  color: string;
}

export interface IconLayer extends BaseLayer {
  type: 'icon';
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  source: 'builtin' | 'custom';
  builtinId: string;
  customSrc: string | null;
  color: string;
}

export type TextAlign = 'left' | 'center' | 'right';

export interface TextLayer extends BaseLayer {
  type: 'text';
  x: number;
  y: number;
  text: string;
  mode: 'preset' | 'free';
  fontFamily: FontId;
  fontSize: number;
  bold: boolean;
  color: string;
  align: TextAlign;
}

export type EditorLayer =
  | MainImageLayer
  | RectangleLayer
  | ArrowLayer
  | IconLayer
  | TextLayer;

export interface SubjectSlot {
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
}

export interface EditorDocument {
  canvasWidth: number;
  canvasHeight: number;
  layers: EditorLayer[]; // ordered bottom-to-top (index 0 = back, last = front)
  subjectSlot?: SubjectSlot | null;
}

export interface SubjectSlotTemplateLayer {
  id: string;
  type: 'subject-slot';
  name: string;
  visible: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
}

export type TemplateAnnotationLayer =
  | RectangleLayer
  | ArrowLayer
  | IconLayer
  | TextLayer;

export type TemplateLayer = SubjectSlotTemplateLayer | TemplateAnnotationLayer;

export interface LayoutTemplate {
  id: string;
  name: string;
  createdAt: string;
  canvasWidth: number;
  canvasHeight: number;
  layers: TemplateLayer[]; // ordered bottom-to-top
}

export interface TemplateExportBundle {
  format: 'atelier-fiches-gabarits';
  version: 1;
  exportedAt: string;
  templates: LayoutTemplate[];
}

export interface CustomGuide {
  id: string;
  orientation: 'horizontal' | 'vertical';
  position: number;
}

export interface SnapGuide {
  orientation: 'vertical' | 'horizontal';
  position: number;
  kind: 'canvas' | 'margin' | 'center' | 'element' | 'guide';
}

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}
