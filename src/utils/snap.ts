import {
  BoundingBox,
  CustomGuide,
  EditorLayer,
  SAFETY_MARGIN,
  SnapGuide,
  SubjectSlot,
} from '../types/editor';
import { getLayerVisualBounds } from './bounds';

const SNAP_THRESHOLD = 6;

interface SnapTarget {
  pos: number;
  kind: SnapGuide['kind'];
}

function collectSnapTargets(
  layers: EditorLayer[],
  excludeId: string,
  canvasWidth: number,
  canvasHeight: number,
  safetyMargin: number = SAFETY_MARGIN,
  customGuides: CustomGuide[] = []
): { xTargets: SnapTarget[]; yTargets: SnapTarget[] } {
  const xTargets: SnapTarget[] = [
    { pos: 0, kind: 'canvas' },
    { pos: safetyMargin, kind: 'margin' },
    { pos: canvasWidth / 2, kind: 'center' },
    { pos: canvasWidth - safetyMargin, kind: 'margin' },
    { pos: canvasWidth, kind: 'canvas' },
  ];

  const yTargets: SnapTarget[] = [
    { pos: 0, kind: 'canvas' },
    { pos: safetyMargin, kind: 'margin' },
    { pos: canvasHeight / 2, kind: 'center' },
    { pos: canvasHeight - safetyMargin, kind: 'margin' },
    { pos: canvasHeight, kind: 'canvas' },
  ];

  for (const g of customGuides) {
    if (g.orientation === 'vertical') {
      xTargets.push({ pos: g.position, kind: 'guide' });
    } else {
      yTargets.push({ pos: g.position, kind: 'guide' });
    }
  }

  for (const other of layers) {
    if (other.id === excludeId || !other.visible) continue;
    const b = getLayerVisualBounds(other);
    xTargets.push(
      { pos: b.x, kind: 'element' },
      { pos: b.x + b.width / 2, kind: 'element' },
      { pos: b.x + b.width, kind: 'element' }
    );
    yTargets.push(
      { pos: b.y, kind: 'element' },
      { pos: b.y + b.height / 2, kind: 'element' },
      { pos: b.y + b.height, kind: 'element' }
    );
  }

  return { xTargets, yTargets };
}

/**
 * Snaps a moving box (x, y, width, height) to canvas, safety margins, center, and other elements.
 */
export function snapMoveBox(
  box: BoundingBox,
  layers: EditorLayer[],
  excludeId: string,
  canvasWidth: number,
  canvasHeight: number,
  snapEnabled: boolean,
  safetyMargin: number = SAFETY_MARGIN,
  customGuides: CustomGuide[] = []
): { x: number; y: number; guides: SnapGuide[] } {
  if (!snapEnabled) {
    return { x: Math.round(box.x), y: Math.round(box.y), guides: [] };
  }

  const { xTargets, yTargets } = collectSnapTargets(
    layers,
    excludeId,
    canvasWidth,
    canvasHeight,
    safetyMargin,
    customGuides
  );

  // Check left, centerX, right of the moving box
  const xCandidates = [
    { offset: 0, val: box.x },
    { offset: box.width / 2, val: box.x + box.width / 2 },
    { offset: box.width, val: box.x + box.width },
  ];

  let bestDx = Infinity;
  let snappedX = box.x;
  let bestXGuide: SnapGuide | null = null;

  for (const cand of xCandidates) {
    for (const target of xTargets) {
      const diff = target.pos - cand.val;
      if (Math.abs(diff) <= SNAP_THRESHOLD && Math.abs(diff) < Math.abs(bestDx)) {
        bestDx = diff;
        snappedX = target.pos - cand.offset;
        bestXGuide = {
          orientation: 'vertical',
          position: target.pos,
          kind: target.kind,
        };
      }
    }
  }

  // Check top, centerY, bottom of the moving box
  const yCandidates = [
    { offset: 0, val: box.y },
    { offset: box.height / 2, val: box.y + box.height / 2 },
    { offset: box.height, val: box.y + box.height },
  ];

  let bestDy = Infinity;
  let snappedY = box.y;
  let bestYGuide: SnapGuide | null = null;

  for (const cand of yCandidates) {
    for (const target of yTargets) {
      const diff = target.pos - cand.val;
      if (Math.abs(diff) <= SNAP_THRESHOLD && Math.abs(diff) < Math.abs(bestDy)) {
        bestDy = diff;
        snappedY = target.pos - cand.offset;
        bestYGuide = {
          orientation: 'horizontal',
          position: target.pos,
          kind: target.kind,
        };
      }
    }
  }

  const guides: SnapGuide[] = [];
  if (bestXGuide) guides.push(bestXGuide);
  if (bestYGuide) guides.push(bestYGuide);

  return {
    x: Math.round(snappedX),
    y: Math.round(snappedY),
    guides,
  };
}

/**
 * Snaps an individual edge value during resize.
 */
export function snapResizeEdge(
  value: number,
  axis: 'x' | 'y',
  layers: EditorLayer[],
  excludeId: string,
  canvasWidth: number,
  canvasHeight: number,
  snapEnabled: boolean,
  safetyMargin: number = SAFETY_MARGIN,
  customGuides: CustomGuide[] = []
): { value: number; guide: SnapGuide | null } {
  if (!snapEnabled) return { value: Math.round(value), guide: null };

  const { xTargets, yTargets } = collectSnapTargets(
    layers,
    excludeId,
    canvasWidth,
    canvasHeight,
    safetyMargin,
    customGuides
  );
  const targets = axis === 'x' ? xTargets : yTargets;

  let bestDiff = Infinity;
  let bestTarget: SnapTarget | null = null;
  for (const t of targets) {
    const diff = t.pos - value;
    if (Math.abs(diff) <= SNAP_THRESHOLD && Math.abs(diff) < Math.abs(bestDiff)) {
      bestDiff = diff;
      bestTarget = t;
    }
  }

  if (bestTarget) {
    return {
      value: Math.round(bestTarget.pos),
      guide: {
        orientation: axis === 'x' ? 'vertical' : 'horizontal',
        position: bestTarget.pos,
        kind: bestTarget.kind,
      },
    };
  }
  return { value: Math.round(value), guide: null };
}

export interface GuideSnapTarget {
  pos: number;
  kind: 'canvas' | 'margin' | 'center' | 'element' | 'slot';
  layerId?: string;
  role: 'edge' | 'half';
}

export interface GuideSnapResult {
  position: number;
  snapped: boolean;
  matchedTargets: GuideSnapTarget[];
}

/**
 * Snaps a custom guide position to visible layers (edges & half-width/half-height),
 * canvas halves, canvas edges, safety margins, and reserved subject slot.
 */
export function snapGuidePosition(
  rawValue: number,
  orientation: 'horizontal' | 'vertical',
  layers: EditorLayer[],
  canvasWidth: number,
  canvasHeight: number,
  snapEnabled: boolean,
  safetyMargin: number = SAFETY_MARGIN,
  subjectSlot?: SubjectSlot | null,
  threshold: number = SNAP_THRESHOLD
): GuideSnapResult {
  const maxPos = orientation === 'vertical' ? canvasWidth : canvasHeight;
  const clampedRaw = Math.max(0, Math.min(maxPos, rawValue));
  if (!snapEnabled) {
    return {
      position: Math.round(clampedRaw),
      snapped: false,
      matchedTargets: [],
    };
  }

  const targets: GuideSnapTarget[] = [
    { pos: 0, kind: 'canvas', role: 'edge' },
    { pos: maxPos / 2, kind: 'center', role: 'half' },
    { pos: maxPos, kind: 'canvas', role: 'edge' },
  ];

  if (safetyMargin > 0) {
    targets.push(
      { pos: safetyMargin, kind: 'margin', role: 'edge' },
      { pos: maxPos - safetyMargin, kind: 'margin', role: 'edge' }
    );
  }

  const hasVisibleMainImage = layers.some(
    (l) => l.type === 'main-image' && l.visible
  );
  if (!hasVisibleMainImage && subjectSlot) {
    if (orientation === 'vertical') {
      targets.push(
        { pos: subjectSlot.x, kind: 'slot', role: 'edge' },
        {
          pos: subjectSlot.x + subjectSlot.width / 2,
          kind: 'slot',
          role: 'half',
        },
        { pos: subjectSlot.x + subjectSlot.width, kind: 'slot', role: 'edge' }
      );
    } else {
      targets.push(
        { pos: subjectSlot.y, kind: 'slot', role: 'edge' },
        {
          pos: subjectSlot.y + subjectSlot.height / 2,
          kind: 'slot',
          role: 'half',
        },
        { pos: subjectSlot.y + subjectSlot.height, kind: 'slot', role: 'edge' }
      );
    }
  }

  for (const layer of layers) {
    if (!layer.visible) continue;
    const b = getLayerVisualBounds(layer);
    if (orientation === 'vertical') {
      targets.push(
        { pos: b.x, kind: 'element', layerId: layer.id, role: 'edge' },
        {
          pos: b.x + b.width / 2,
          kind: 'element',
          layerId: layer.id,
          role: 'half',
        },
        { pos: b.x + b.width, kind: 'element', layerId: layer.id, role: 'edge' }
      );
    } else {
      targets.push(
        { pos: b.y, kind: 'element', layerId: layer.id, role: 'edge' },
        {
          pos: b.y + b.height / 2,
          kind: 'element',
          layerId: layer.id,
          role: 'half',
        },
        { pos: b.y + b.height, kind: 'element', layerId: layer.id, role: 'edge' }
      );
    }
  }

  let bestDiff = Infinity;
  let bestTarget: GuideSnapTarget | null = null;
  for (const t of targets) {
    const diff = Math.abs(t.pos - rawValue);
    if (diff <= threshold && diff < bestDiff) {
      bestDiff = diff;
      bestTarget = t;
    }
  }

  if (!bestTarget) {
    return {
      position: Math.round(clampedRaw),
      snapped: false,
      matchedTargets: [],
    };
  }

  const snappedPos = Math.max(0, Math.min(maxPos, Math.round(bestTarget.pos)));
  const matchedTargets = targets.filter(
    (t) => Math.abs(t.pos - bestTarget!.pos) <= 0.6
  );

  return {
    position: snappedPos,
    snapped: true,
    matchedTargets,
  };
}
