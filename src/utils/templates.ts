import {
  EditorDocument,
  EditorLayer,
  LayoutTemplate,
  MAX_CANVAS_HEIGHT,
  MAX_CANVAS_WIDTH,
  MIN_CANVAS_SIZE,
  MainImageLayer,
  SubjectSlot,
  SubjectSlotTemplateLayer,
  TemplateExportBundle,
  TemplateLayer,
} from '../types/editor';
import { preloadDocumentImages, renderDocumentToCanvas } from './renderer';

export const TEMPLATES_STORAGE_KEY = 'atelier_fiches_templates_v1';
export const DEFAULT_TEMPLATE_ID_STORAGE_KEY = 'atelier_fiches_default_template_id_v1';

function createUniqueId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 7)}`;
}

export function fitImageInSlot(
  naturalWidth: number,
  naturalHeight: number,
  slot: { x: number; y: number; width: number; height: number }
): { x: number; y: number; width: number; height: number } {
  const nw = Math.max(1, naturalWidth);
  const nh = Math.max(1, naturalHeight);
  const scale = Math.min(slot.width / nw, slot.height / nh);
  const w = Math.max(20, Math.round(nw * scale));
  const h = Math.max(20, Math.round(nh * scale));
  const x = Math.round(slot.x + (slot.width - w) / 2);
  const y = Math.round(slot.y + (slot.height - h) / 2);
  return { x, y, width: w, height: h };
}

function cloneLayerWithFreshId(layer: TemplateLayer): TemplateLayer {
  const copy = JSON.parse(JSON.stringify(layer)) as TemplateLayer;
  copy.id = createUniqueId(copy.type === 'subject-slot' ? 'slot' : copy.type);
  return copy;
}

export function createTemplateFromDocument(
  doc: EditorDocument,
  name: string
): LayoutTemplate {
  const trimmedName = name.trim() || 'Gabarit sans titre';
  let hasSubjectSlot = false;

  const templateLayers: TemplateLayer[] = doc.layers.map((layer) => {
    if (layer.type === 'main-image') {
      hasSubjectSlot = true;
      const slotLayer: SubjectSlotTemplateLayer = {
        id: createUniqueId('slot'),
        type: 'subject-slot',
        name: 'Emplacement téléphone',
        visible: layer.visible,
        x: Math.round(layer.x),
        y: Math.round(layer.y),
        width: Math.round(layer.width),
        height: Math.round(layer.height),
      };
      return slotLayer;
    }

    const cloned = JSON.parse(JSON.stringify(layer)) as Exclude<
      EditorLayer,
      MainImageLayer
    >;
    cloned.id = createUniqueId(cloned.type);
    return cloned;
  });

  if (!hasSubjectSlot && doc.subjectSlot) {
    const slotLayer: SubjectSlotTemplateLayer = {
      id: createUniqueId('slot'),
      type: 'subject-slot',
      name: 'Emplacement téléphone',
      visible: true,
      x: Math.round(doc.subjectSlot.x),
      y: Math.round(doc.subjectSlot.y),
      width: Math.round(doc.subjectSlot.width),
      height: Math.round(doc.subjectSlot.height),
    };
    const insertAt = Math.max(
      0,
      Math.min(templateLayers.length, doc.subjectSlot.zIndex)
    );
    templateLayers.splice(insertAt, 0, slotLayer);
  }

  return {
    id: createUniqueId('tpl'),
    name: trimmedName,
    createdAt: new Date().toISOString(),
    canvasWidth: doc.canvasWidth,
    canvasHeight: doc.canvasHeight,
    layers: templateLayers,
  };
}

export function applyTemplateToDocument(
  template: LayoutTemplate,
  currentDoc: EditorDocument
): { nextDoc: EditorDocument; selectedId: string | null } {
  const existingPhone = currentDoc.layers.find(
    (l): l is MainImageLayer => l.type === 'main-image'
  );

  const slotIndex = template.layers.findIndex(
    (l): l is SubjectSlotTemplateLayer => l.type === 'subject-slot'
  );
  const templateSlot =
    slotIndex !== -1
      ? (template.layers[slotIndex] as SubjectSlotTemplateLayer)
      : null;

  const subjectSlot: SubjectSlot | null = templateSlot
    ? {
        x: templateSlot.x,
        y: templateSlot.y,
        width: templateSlot.width,
        height: templateSlot.height,
        zIndex: slotIndex,
      }
    : null;

  const nextLayers: EditorLayer[] = [];
  let phoneInserted = false;
  let phoneLayerId: string | null = null;

  for (const tLayer of template.layers) {
    if (tLayer.type === 'subject-slot') {
      if (existingPhone && !phoneInserted) {
        const fitted = fitImageInSlot(
          existingPhone.naturalWidth,
          existingPhone.naturalHeight,
          tLayer
        );
        const updatedPhone: MainImageLayer = {
          ...existingPhone,
          x: fitted.x,
          y: fitted.y,
          width: fitted.width,
          height: fitted.height,
        };
        nextLayers.push(updatedPhone);
        phoneInserted = true;
        phoneLayerId = updatedPhone.id;
      }
      continue;
    }

    const cloned = cloneLayerWithFreshId(tLayer) as Exclude<
      EditorLayer,
      MainImageLayer
    >;
    nextLayers.push(cloned);
  }

  // If the user already had a phone PNG on the canvas and the template had no
  // explicit subject-slot, still preserve the phone PNG proportionally inside the canvas.
  if (existingPhone && !phoneInserted) {
    const fallbackSlot = {
      x: 20,
      y: 20,
      width: Math.max(40, template.canvasWidth - 40),
      height: Math.max(40, template.canvasHeight - 40),
    };
    const fitted = fitImageInSlot(
      existingPhone.naturalWidth,
      existingPhone.naturalHeight,
      fallbackSlot
    );
    const updatedPhone: MainImageLayer = {
      ...existingPhone,
      x: fitted.x,
      y: fitted.y,
      width: fitted.width,
      height: fitted.height,
    };
    nextLayers.unshift(updatedPhone);
    phoneLayerId = updatedPhone.id;
  }

  return {
    nextDoc: {
      canvasWidth: template.canvasWidth,
      canvasHeight: template.canvasHeight,
      layers: nextLayers,
      subjectSlot,
    },
    selectedId: phoneLayerId ?? nextLayers[nextLayers.length - 1]?.id ?? null,
  };
}

let cachedSilhouetteSrc: string | null = null;

function getPhoneSilhouetteDataUrl(): string {
  if (cachedSilhouetteSrc) return cachedSilhouetteSrc;
  const w = 240;
  const h = 480;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.clearRect(0, 0, w, h);

  // Side buttons
  ctx.fillStyle = '#94A3B8';
  ctx.beginPath();
  ctx.roundRect(w - 8, 108, 6, 56, 3);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(w - 8, 180, 6, 34, 3);
  ctx.fill();

  // Chassis
  ctx.fillStyle = '#CBD5E1';
  ctx.beginPath();
  ctx.roundRect(8, 8, w - 18, h - 16, 34);
  ctx.fill();

  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(9.5, 9.5, w - 21, h - 19, 32);
  ctx.stroke();

  // Inner screen
  ctx.fillStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.roundRect(20, 22, w - 42, h - 44, 24);
  ctx.fill();

  // Earpiece & front camera
  ctx.fillStyle = '#94A3B8';
  ctx.beginPath();
  ctx.roundRect(w / 2 - 22, 13, 44, 4, 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(w / 2, 34, 5, 0, Math.PI * 2);
  ctx.fill();

  cachedSilhouetteSrc = canvas.toDataURL('image/png');
  return cachedSilhouetteSrc;
}

export async function renderTemplatePreviewCanvas(
  canvas: HTMLCanvasElement,
  template: LayoutTemplate
): Promise<void> {
  const silhouetteSrc = getPhoneSilhouetteDataUrl();
  const layers: EditorLayer[] = template.layers.map((layer) => {
    if (layer.type === 'subject-slot') {
      const placeholder: MainImageLayer = {
        id: layer.id,
        type: 'main-image',
        name: layer.name,
        visible: layer.visible,
        src: silhouetteSrc,
        naturalWidth: 240,
        naturalHeight: 480,
        x: layer.x,
        y: layer.y,
        width: layer.width,
        height: layer.height,
      };
      return placeholder;
    }
    return layer;
  });

  const previewDoc: EditorDocument = {
    canvasWidth: template.canvasWidth,
    canvasHeight: template.canvasHeight,
    layers,
  };

  canvas.width = template.canvasWidth;
  canvas.height = template.canvasHeight;

  await preloadDocumentImages(previewDoc);
  renderDocumentToCanvas(canvas, previewDoc);
}

export function loadTemplatesFromStorage(): LayoutTemplate[] {
  try {
    const raw = localStorage.getItem(TEMPLATES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidLayoutTemplate);
  } catch {
    return [];
  }
}

export function saveTemplatesToStorage(templates: LayoutTemplate[]): void {
  try {
    localStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(templates));
  } catch {
    // ignore storage quota errors
  }
}

export function loadDefaultTemplateId(): string | null {
  try {
    return localStorage.getItem(DEFAULT_TEMPLATE_ID_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveDefaultTemplateId(id: string | null): void {
  try {
    if (id) {
      localStorage.setItem(DEFAULT_TEMPLATE_ID_STORAGE_KEY, id);
    } else {
      localStorage.removeItem(DEFAULT_TEMPLATE_ID_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function isValidTemplateLayer(item: unknown): item is TemplateLayer {
  if (!item || typeof item !== 'object') return false;
  const obj = item as Record<string, unknown>;
  const validTypes = ['subject-slot', 'rectangle', 'arrow', 'icon', 'text'];
  if (typeof obj.type !== 'string' || !validTypes.includes(obj.type)) {
    return false;
  }
  if (typeof obj.x !== 'number' || typeof obj.y !== 'number') {
    return false;
  }
  return true;
}

function isValidLayoutTemplate(item: unknown): item is LayoutTemplate {
  if (!item || typeof item !== 'object') return false;
  const obj = item as Record<string, unknown>;
  if (typeof obj.name !== 'string') return false;
  if (
    typeof obj.canvasWidth !== 'number' ||
    typeof obj.canvasHeight !== 'number'
  ) {
    return false;
  }
  if (!Array.isArray(obj.layers)) return false;
  return obj.layers.every(isValidTemplateLayer);
}

function sanitizeImportedTemplate(raw: LayoutTemplate): LayoutTemplate {
  const clampedW = Math.max(
    MIN_CANVAS_SIZE,
    Math.min(MAX_CANVAS_WIDTH, Math.round(raw.canvasWidth))
  );
  const clampedH = Math.max(
    MIN_CANVAS_SIZE,
    Math.min(MAX_CANVAS_HEIGHT, Math.round(raw.canvasHeight))
  );
  return {
    id: createUniqueId('tpl'),
    name: raw.name.trim() || 'Gabarit importé',
    createdAt:
      typeof raw.createdAt === 'string'
        ? raw.createdAt
        : new Date().toISOString(),
    canvasWidth: clampedW,
    canvasHeight: clampedH,
    layers: raw.layers.map(cloneLayerWithFreshId),
  };
}

export function exportTemplatesToJson(
  templates: LayoutTemplate[],
  filename: string
): void {
  const bundle: TemplateExportBundle = {
    format: 'atelier-fiches-gabarits',
    version: 1,
    exportedAt: new Date().toISOString(),
    templates,
  };
  const blob = new Blob([JSON.stringify(bundle, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.json') ? filename : `${filename}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseImportedTemplatesJson(jsonText: string): LayoutTemplate[] {
  const parsed: unknown = JSON.parse(jsonText);

  // Case 1: Export bundle { format, version, templates: [...] }
  if (
    parsed &&
    typeof parsed === 'object' &&
    !Array.isArray(parsed) &&
    Array.isArray((parsed as Record<string, unknown>).templates)
  ) {
    const rawList = (parsed as { templates: unknown[] }).templates;
    const valid = rawList.filter(isValidLayoutTemplate);
    if (valid.length === 0) {
      throw new Error('Aucun gabarit valide trouvé dans ce fichier.');
    }
    return valid.map(sanitizeImportedTemplate);
  }

  // Case 2: Array of templates
  if (Array.isArray(parsed)) {
    const valid = parsed.filter(isValidLayoutTemplate);
    if (valid.length === 0) {
      throw new Error('Aucun gabarit valide trouvé dans ce tableau JSON.');
    }
    return valid.map(sanitizeImportedTemplate);
  }

  // Case 3: Single template object
  if (isValidLayoutTemplate(parsed)) {
    return [sanitizeImportedTemplate(parsed)];
  }

  throw new Error('Format JSON non reconnu pour un gabarit.');
}
