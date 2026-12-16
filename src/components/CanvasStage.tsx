import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Crosshair, ImagePlus, Sparkles, ZoomIn, ZoomOut } from 'lucide-react';
import {
  CustomGuide,
  EditorDocument,
  EditorLayer,
  SnapGuide,
} from '../types/editor';
import {
  getLayerBox,
  getLayerVisualBounds,
  isLayerOutOfSafeMargin,
} from '../utils/bounds';
import {
  isMainImagePixelOpaque,
  renderDocumentToCanvas,
} from '../utils/renderer';
import {
  GuideSnapTarget,
  snapGuidePosition,
  snapMoveBox,
  snapResizeEdge,
} from '../utils/snap';

type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface DragState {
  kind: 'move' | 'resize' | 'rotate' | 'loupe-crosshair' | 'loupe-pan' | 'image-pan';
  layerId: string;
  handle?: ResizeHandle;
  startClientX: number;
  startClientY: number;
  startDoc: EditorDocument;
  startBox: { x: number; y: number; width: number; height: number };
  startRotation: number;
  startCenterAngle: number;
  startOffsetX: number;
  startOffsetY: number;
  moved: boolean;
}

interface CanvasStageProps {
  doc: EditorDocument;
  selectedId: string | null;
  safetyMargin: number;
  showSafetyMargin: boolean;
  showRectCenters: boolean;
  snapEnabled: boolean;
  loupeAimMode: boolean;
  customGuides: CustomGuide[];
  selectedGuideId: string | null;
  showCustomGuides: boolean;
  onSelectGuide: (id: string | null) => void;
  onAddGuide: (orientation: 'horizontal' | 'vertical', position: number) => void;
  onUpdateGuide: (id: string, position: number) => void;
  onSelectLayer: (id: string | null) => void;
  onLiveChangeDoc: (nextDoc: EditorDocument) => void;
  onCommitDoc: (prevDoc: EditorDocument, nextDoc: EditorDocument) => void;
  onUploadMainImage: (file: File) => void;
  onLoadDemo: () => void;
}

export const CanvasStage: React.FC<CanvasStageProps> = ({
  doc,
  selectedId,
  safetyMargin,
  showSafetyMargin,
  showRectCenters,
  snapEnabled,
  loupeAimMode,
  customGuides,
  selectedGuideId,
  showCustomGuides,
  onSelectGuide,
  onAddGuide,
  onUpdateGuide,
  onSelectLayer,
  onLiveChangeDoc,
  onCommitDoc,
  onUploadMainImage,
  onLoadDemo,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [viewZoom, setViewZoom] = useState<number>(1);
  const [guides, setGuides] = useState<SnapGuide[]>([]);
  const [isFileDragOver, setIsFileDragOver] = useState(false);
  const [renderTick, setRenderTick] = useState(0);
  const dragRef = useRef<DragState | null>(null);
  const guideDragRef = useRef<{
    guideId: string;
    orientation: 'horizontal' | 'vertical';
    startClientX: number;
    startClientY: number;
    startPosition: number;
  } | null>(null);
  const rulerDragRef = useRef<{
    orientation: 'horizontal' | 'vertical';
    position: number;
    inBounds: boolean;
  } | null>(null);
  const [pendingRulerGuide, setPendingRulerGuide] = useState<{
    orientation: 'horizontal' | 'vertical';
    position: number;
    inBounds: boolean;
  } | null>(null);
  const [guideSnapHighlight, setGuideSnapHighlight] = useState<{
    orientation: 'horizontal' | 'vertical';
    position: number;
    targets: GuideSnapTarget[];
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const latestDocRef = useRef(doc);
  latestDocRef.current = doc;

  const selectedLayer = doc.layers.find((l) => l.id === selectedId) ?? null;

  // Render Canvas 2D artwork whenever doc or asset load tick changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = doc.canvasWidth;
    canvas.height = doc.canvasHeight;
    renderDocumentToCanvas(canvas, doc, {
      onAssetLoaded: () => setRenderTick((t) => t + 1),
    });
  }, [doc, renderTick]);

  // Hit-test layers top-to-bottom at canvas coordinates (cx, cy)
  const hitTestLayer = useCallback(
    (cx: number, cy: number): EditorLayer | null => {
      for (let i = doc.layers.length - 1; i >= 0; i--) {
        const layer = doc.layers[i];
        if (!layer.visible) continue;
        const b = getLayerVisualBounds(layer);
        // Slightly generous 4px padding for small arrows/thin text
        const pad = layer.type === 'arrow' || layer.type === 'text' ? 4 : 0;
        if (
          cx >= b.x - pad &&
          cx <= b.x + b.width + pad &&
          cy >= b.y - pad &&
          cy <= b.y + b.height + pad
        ) {
          if (layer.type === 'main-image' && !isMainImagePixelOpaque(layer, cx, cy)) {
            continue;
          }
          return layer;
        }
      }
      return null;
    },
    [doc.layers]
  );

  const clientToCanvas = useCallback(
    (clientX: number, clientY: number) => {
      const el = stageRef.current;
      if (!el) return { x: 0, y: 0 };
      const rect = el.getBoundingClientRect();
      return {
        x: (clientX - rect.left) / viewZoom,
        y: (clientY - rect.top) / viewZoom,
      };
    },
    [viewZoom]
  );

  const startMove = (e: React.PointerEvent, layer: EditorLayer) => {
    e.stopPropagation();
    const box = getLayerBox(layer);
    const isAltPan =
      e.altKey &&
      layer.type === 'rectangle' &&
      (layer.mode === 'loupe' || layer.mode === 'image');

    let kind: DragState['kind'] = 'move';
    let startOffsetX = 0;
    let startOffsetY = 0;

    if (layer.type === 'rectangle' && (loupeAimMode || isAltPan)) {
      if (layer.mode === 'loupe') {
        kind = 'loupe-pan';
        startOffsetX = layer.loupeOffsetX;
        startOffsetY = layer.loupeOffsetY;
      } else {
        kind = 'image-pan';
        startOffsetX = layer.customImageOffsetX;
        startOffsetY = layer.customImageOffsetY;
      }
    }

    onSelectLayer(layer.id);
    dragRef.current = {
      kind,
      layerId: layer.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startDoc: doc,
      startBox: box,
      startRotation: 0,
      startCenterAngle: 0,
      startOffsetX,
      startOffsetY,
      moved: false,
    };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const hitTestCustomGuide = useCallback(
    (cx: number, cy: number): CustomGuide | null => {
      if (!showCustomGuides) return null;
      const tol = 5 / viewZoom;
      for (let i = customGuides.length - 1; i >= 0; i--) {
        const g = customGuides[i];
        if (g.orientation === 'vertical' && Math.abs(cx - g.position) <= tol) {
          return g;
        }
        if (g.orientation === 'horizontal' && Math.abs(cy - g.position) <= tol) {
          return g;
        }
      }
      return null;
    },
    [customGuides, showCustomGuides, viewZoom]
  );

  const startGuideDrag = (e: React.PointerEvent, guide: CustomGuide) => {
    e.stopPropagation();
    onSelectGuide(guide.id);
    guideDragRef.current = {
      guideId: guide.id,
      orientation: guide.orientation,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startPosition: guide.position,
    };
  };

  const startNewGuideFromRuler = (
    e: React.PointerEvent,
    orientation: 'horizontal' | 'vertical'
  ) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    const pt = clientToCanvas(e.clientX, e.clientY);
    const maxPos =
      orientation === 'vertical' ? doc.canvasWidth : doc.canvasHeight;
    const raw = orientation === 'vertical' ? pt.x : pt.y;
    const initial = {
      orientation,
      position: Math.max(0, Math.min(maxPos, Math.round(raw))),
      inBounds: raw >= 0 && raw <= maxPos,
    };
    rulerDragRef.current = initial;
    setPendingRulerGuide(initial);
  };

  const handleStagePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const pt = clientToCanvas(e.clientX, e.clientY);
    const hitGuide = hitTestCustomGuide(pt.x, pt.y);
    // If clicking an already-selected guide line or clicking a guide on empty canvas
    if (hitGuide && hitGuide.id === selectedGuideId) {
      startGuideDrag(e, hitGuide);
      return;
    }
    const hit = hitTestLayer(pt.x, pt.y);
    if (!hit) {
      if (hitGuide) {
        startGuideDrag(e, hitGuide);
        return;
      }
      onSelectLayer(null);
      onSelectGuide(null);
      return;
    }
    startMove(e, hit);
  };

  const handleResizePointerDown = (
    e: React.PointerEvent,
    layer: EditorLayer,
    handle: ResizeHandle
  ) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    const box = getLayerBox(layer);
    dragRef.current = {
      kind: 'resize',
      layerId: layer.id,
      handle,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startDoc: doc,
      startBox: box,
      startRotation: 0,
      startCenterAngle: 0,
      startOffsetX: 0,
      startOffsetY: 0,
      moved: false,
    };
  };

  const handleRotatePointerDown = (
    e: React.PointerEvent,
    layer: EditorLayer
  ) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    if (layer.type !== 'arrow' && layer.type !== 'icon') return;
    const box = getLayerBox(layer);
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    const pt = clientToCanvas(e.clientX, e.clientY);
    const startCenterAngle =
      (Math.atan2(pt.y - cy, pt.x - cx) * 180) / Math.PI;

    dragRef.current = {
      kind: 'rotate',
      layerId: layer.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startDoc: doc,
      startBox: box,
      startRotation: layer.rotation,
      startCenterAngle,
      startOffsetX: 0,
      startOffsetY: 0,
      moved: false,
    };
  };

  const handleCrosshairPointerDown = (
    e: React.PointerEvent,
    layer: EditorLayer
  ) => {
    e.stopPropagation();
    if (e.button !== 0 || layer.type !== 'rectangle') return;
    dragRef.current = {
      kind: 'loupe-crosshair',
      layerId: layer.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startDoc: doc,
      startBox: getLayerBox(layer),
      startRotation: 0,
      startCenterAngle: 0,
      startOffsetX: layer.loupeOffsetX,
      startOffsetY: layer.loupeOffsetY,
      moved: false,
    };
  };

  // Global window pointermove / pointerup during drag
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;

      const dx = (e.clientX - drag.startClientX) / viewZoom;
      const dy = (e.clientY - drag.startClientY) / viewZoom;
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
        drag.moved = true;
      }

      const startLayer = drag.startDoc.layers.find(
        (l) => l.id === drag.layerId
      );
      if (!startLayer) return;

      if (drag.kind === 'move') {
        const rawBox = {
          x: drag.startBox.x + dx,
          y: drag.startBox.y + dy,
          width: drag.startBox.width,
          height: drag.startBox.height,
        };
        const snapped = snapMoveBox(
          rawBox,
          drag.startDoc.layers,
          drag.layerId,
          drag.startDoc.canvasWidth,
          drag.startDoc.canvasHeight,
          snapEnabled,
          safetyMargin,
          showCustomGuides ? customGuides : []
        );
        setGuides(snapped.guides);

        const nextLayers = drag.startDoc.layers.map((l) =>
          l.id === drag.layerId ? { ...l, x: snapped.x, y: snapped.y } : l
        );
        onLiveChangeDoc({ ...drag.startDoc, layers: nextLayers });
      } else if (drag.kind === 'loupe-crosshair' && startLayer.type === 'rectangle') {
        setGuides([]);
        const nextLayers = drag.startDoc.layers.map((l) =>
          l.id === drag.layerId && l.type === 'rectangle'
            ? {
                ...l,
                loupeOffsetX: Math.round(drag.startOffsetX + dx),
                loupeOffsetY: Math.round(drag.startOffsetY + dy),
              }
            : l
        );
        onLiveChangeDoc({ ...drag.startDoc, layers: nextLayers });
      } else if (drag.kind === 'loupe-pan' && startLayer.type === 'rectangle') {
        setGuides([]);
        const zoom = startLayer.loupeZoom || 1;
        const nextLayers = drag.startDoc.layers.map((l) =>
          l.id === drag.layerId && l.type === 'rectangle'
            ? {
                ...l,
                loupeOffsetX: Math.round(drag.startOffsetX - dx / zoom),
                loupeOffsetY: Math.round(drag.startOffsetY - dy / zoom),
              }
            : l
        );
        onLiveChangeDoc({ ...drag.startDoc, layers: nextLayers });
      } else if (drag.kind === 'image-pan' && startLayer.type === 'rectangle') {
        setGuides([]);
        const nextLayers = drag.startDoc.layers.map((l) =>
          l.id === drag.layerId && l.type === 'rectangle'
            ? {
                ...l,
                customImageOffsetX: Math.round(drag.startOffsetX + dx),
                customImageOffsetY: Math.round(drag.startOffsetY + dy),
              }
            : l
        );
        onLiveChangeDoc({ ...drag.startDoc, layers: nextLayers });
      } else if (drag.kind === 'rotate') {
        setGuides([]);
        const cx = drag.startBox.x + drag.startBox.width / 2;
        const cy = drag.startBox.y + drag.startBox.height / 2;
        const pt = clientToCanvas(e.clientX, e.clientY);
        const angle = (Math.atan2(pt.y - cy, pt.x - cx) * 180) / Math.PI;
        let nextRot = Math.round(
          drag.startRotation + (angle - drag.startCenterAngle)
        );
        if (e.shiftKey) {
          nextRot = Math.round(nextRot / 15) * 15;
        }
        nextRot = ((nextRot % 360) + 360) % 360;
        const nextLayers = drag.startDoc.layers.map((l) =>
          l.id === drag.layerId && (l.type === 'arrow' || l.type === 'icon')
            ? { ...l, rotation: nextRot }
            : l
        );
        onLiveChangeDoc({ ...drag.startDoc, layers: nextLayers });
      } else if (drag.kind === 'resize' && drag.handle) {
        const handle = drag.handle;
        const sb = drag.startBox;
        let nextX = sb.x;
        let nextY = sb.y;
        let nextW = sb.width;
        let nextH = sb.height;
        const activeGuides: SnapGuide[] = [];

        if (startLayer.type === 'main-image') {
          // Locked aspect ratio!
          const ratio =
            startLayer.naturalWidth > 0 && startLayer.naturalHeight > 0
              ? startLayer.naturalWidth / startLayer.naturalHeight
              : sb.width / sb.height;

          const affectsWest = handle.includes('w');
          const affectsEast = handle.includes('e');
          const affectsNorth = handle.includes('n');
          const affectsSouth = handle.includes('s');

          if (affectsEast || affectsWest) {
            const rawEdge = affectsEast ? sb.x + sb.width + dx : sb.x + dx;
            const snapped = snapResizeEdge(
              rawEdge,
              'x',
              drag.startDoc.layers,
              drag.layerId,
              drag.startDoc.canvasWidth,
              drag.startDoc.canvasHeight,
              snapEnabled,
              safetyMargin,
              customGuides
            );
            if (snapped.guide) activeGuides.push(snapped.guide);
            if (affectsEast) {
              nextW = Math.max(24, snapped.value - sb.x);
              nextH = Math.max(24, Math.round(nextW / ratio));
              if (affectsNorth) {
                nextY = sb.y + sb.height - nextH;
              }
            } else {
              const right = sb.x + sb.width;
              nextW = Math.max(24, right - snapped.value);
              nextX = right - nextW;
              nextH = Math.max(24, Math.round(nextW / ratio));
              if (affectsNorth) {
                nextY = sb.y + sb.height - nextH;
              }
            }
          } else {
            const rawEdge = affectsSouth ? sb.y + sb.height + dy : sb.y + dy;
            const snapped = snapResizeEdge(
              rawEdge,
              'y',
              drag.startDoc.layers,
              drag.layerId,
              drag.startDoc.canvasWidth,
              drag.startDoc.canvasHeight,
              snapEnabled,
              safetyMargin,
              customGuides
            );
            if (snapped.guide) activeGuides.push(snapped.guide);
            if (affectsSouth) {
              nextH = Math.max(24, snapped.value - sb.y);
              nextW = Math.max(24, Math.round(nextH * ratio));
            } else {
              const bottom = sb.y + sb.height;
              nextH = Math.max(24, bottom - snapped.value);
              nextY = bottom - nextH;
              nextW = Math.max(24, Math.round(nextH * ratio));
            }
          }

          setGuides(activeGuides);
          const nextLayers = drag.startDoc.layers.map((l) =>
            l.id === drag.layerId && l.type === 'main-image'
              ? {
                  ...l,
                  x: Math.round(nextX),
                  y: Math.round(nextY),
                  width: Math.round(nextW),
                  height: Math.round(nextH),
                }
              : l
          );
          onLiveChangeDoc({ ...drag.startDoc, layers: nextLayers });
        } else if (startLayer.type === 'arrow') {
          const delta =
            handle.includes('e') || handle.includes('s')
              ? Math.max(dx, dy)
              : Math.max(-dx, -dy);
          const nextSize = Math.max(8, Math.min(140, Math.round(sb.width + delta)));
          const anchorRight = sb.x + sb.width;
          const anchorBottom = sb.y + sb.height;
          nextX = handle.includes('w') ? anchorRight - nextSize : sb.x;
          nextY = handle.includes('n') ? anchorBottom - nextSize : sb.y;

          setGuides([]);
          const nextLayers = drag.startDoc.layers.map((l) =>
            l.id === drag.layerId && l.type === 'arrow'
              ? { ...l, x: nextX, y: nextY, size: nextSize }
              : l
          );
          onLiveChangeDoc({ ...drag.startDoc, layers: nextLayers });
        } else if (startLayer.type === 'rectangle' || startLayer.type === 'icon') {
          if (handle.includes('e')) {
            const s = snapResizeEdge(
              sb.x + sb.width + dx,
              'x',
              drag.startDoc.layers,
              drag.layerId,
              drag.startDoc.canvasWidth,
              drag.startDoc.canvasHeight,
              snapEnabled,
              safetyMargin,
              showCustomGuides ? customGuides : []
            );
            if (s.guide) activeGuides.push(s.guide);
            nextW = Math.max(16, s.value - sb.x);
          }
          if (handle.includes('w')) {
            const s = snapResizeEdge(
              sb.x + dx,
              'x',
              drag.startDoc.layers,
              drag.layerId,
              drag.startDoc.canvasWidth,
              drag.startDoc.canvasHeight,
              snapEnabled,
              safetyMargin,
              showCustomGuides ? customGuides : []
            );
            if (s.guide) activeGuides.push(s.guide);
            const right = sb.x + sb.width;
            nextW = Math.max(16, right - s.value);
            nextX = right - nextW;
          }
          if (handle.includes('s')) {
            const s = snapResizeEdge(
              sb.y + sb.height + dy,
              'y',
              drag.startDoc.layers,
              drag.layerId,
              drag.startDoc.canvasWidth,
              drag.startDoc.canvasHeight,
              snapEnabled,
              safetyMargin,
              showCustomGuides ? customGuides : []
            );
            if (s.guide) activeGuides.push(s.guide);
            nextH = Math.max(16, s.value - sb.y);
          }
          if (handle.includes('n')) {
            const s = snapResizeEdge(
              sb.y + dy,
              'y',
              drag.startDoc.layers,
              drag.layerId,
              drag.startDoc.canvasWidth,
              drag.startDoc.canvasHeight,
              snapEnabled,
              safetyMargin,
              showCustomGuides ? customGuides : []
            );
            if (s.guide) activeGuides.push(s.guide);
            const bottom = sb.y + sb.height;
            nextH = Math.max(16, bottom - s.value);
            nextY = bottom - nextH;
          }

          setGuides(activeGuides);
          let finalW = Math.round(nextW);
          let finalH = Math.round(nextH);
          let finalX = Math.round(nextX);
          let finalY = Math.round(nextY);
          if (e.shiftKey && startLayer.type === 'rectangle') {
            const side = Math.max(16, Math.max(finalW, finalH));
            if (handle.includes('w')) finalX = Math.round(sb.x + sb.width - side);
            if (handle.includes('n')) finalY = Math.round(sb.y + sb.height - side);
            finalW = side;
            finalH = side;
          }
          const nextLayers = drag.startDoc.layers.map((l) =>
            l.id === drag.layerId &&
            (l.type === 'rectangle' || l.type === 'icon')
              ? {
                  ...l,
                  x: finalX,
                  y: finalY,
                  width: finalW,
                  height: finalH,
                }
              : l
          );
          onLiveChangeDoc({ ...drag.startDoc, layers: nextLayers });
        }
      }
    };

    const resolveGuidePosition = (
      raw: number,
      orientation: 'horizontal' | 'vertical',
      shiftKey: boolean,
      altKey: boolean
    ) => {
      const currentDoc = latestDocRef.current;
      const maxPos =
        orientation === 'vertical'
          ? currentDoc.canvasWidth
          : currentDoc.canvasHeight;
      if (shiftKey) {
        const stepped = Math.round(raw / 10) * 10;
        return {
          position: Math.max(0, Math.min(maxPos, stepped)),
          snapped: false,
          matchedTargets: [] as GuideSnapTarget[],
        };
      }
      return snapGuidePosition(
        raw,
        orientation,
        currentDoc.layers,
        currentDoc.canvasWidth,
        currentDoc.canvasHeight,
        snapEnabled && !altKey,
        safetyMargin,
        currentDoc.subjectSlot,
        6 / viewZoom
      );
    };

    const onPointerMoveCustomGuide = (e: PointerEvent) => {
      const gd = guideDragRef.current;
      if (!gd) return;
      const delta =
        gd.orientation === 'vertical'
          ? (e.clientX - gd.startClientX) / viewZoom
          : (e.clientY - gd.startClientY) / viewZoom;
      const raw = gd.startPosition + delta;
      const res = resolveGuidePosition(raw, gd.orientation, e.shiftKey, e.altKey);
      onUpdateGuide(gd.guideId, res.position);
      setGuideSnapHighlight(
        res.snapped
          ? {
              orientation: gd.orientation,
              position: res.position,
              targets: res.matchedTargets,
            }
          : null
      );
    };

    const onPointerUp = (e: PointerEvent) => {
      if (rulerDragRef.current) {
        const rd = rulerDragRef.current;
        rulerDragRef.current = null;
        setPendingRulerGuide(null);
        const pt = clientToCanvas(e.clientX, e.clientY);
        const maxPos =
          rd.orientation === 'vertical'
            ? latestDocRef.current.canvasWidth
            : latestDocRef.current.canvasHeight;
        const raw = rd.orientation === 'vertical' ? pt.x : pt.y;
        if (raw >= 0 && raw <= maxPos) {
          const res = resolveGuidePosition(
            raw,
            rd.orientation,
            e.shiftKey,
            e.altKey
          );
          onAddGuide(rd.orientation, res.position);
        }
      }
      setGuideSnapHighlight(null);
      guideDragRef.current = null;
      const drag = dragRef.current;
      if (!drag) return;
      dragRef.current = null;
      setGuides([]);
      if (drag.moved) {
        onCommitDoc(drag.startDoc, latestDocRef.current);
      }
    };

    const handleWindowMove = (e: PointerEvent) => {
      if (rulerDragRef.current) {
        const { orientation } = rulerDragRef.current;
        const pt = clientToCanvas(e.clientX, e.clientY);
        const maxPos =
          orientation === 'vertical'
            ? latestDocRef.current.canvasWidth
            : latestDocRef.current.canvasHeight;
        const raw = orientation === 'vertical' ? pt.x : pt.y;
        const inBounds = raw >= 0 && raw <= maxPos;
        const res = inBounds
          ? resolveGuidePosition(raw, orientation, e.shiftKey, e.altKey)
          : {
              position: Math.max(0, Math.min(maxPos, Math.round(raw))),
              snapped: false,
              matchedTargets: [] as GuideSnapTarget[],
            };
        const next = {
          orientation,
          position: res.position,
          inBounds,
        };
        rulerDragRef.current = next;
        setPendingRulerGuide(next);
        setGuideSnapHighlight(
          inBounds && res.snapped
            ? {
                orientation,
                position: res.position,
                targets: res.matchedTargets,
              }
            : null
        );
        return;
      }
      if (guideDragRef.current) {
        onPointerMoveCustomGuide(e);
        return;
      }
      onPointerMove(e);
    };

    window.addEventListener('pointermove', handleWindowMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', handleWindowMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [clientToCanvas, customGuides, onAddGuide, onCommitDoc, onLiveChangeDoc, onUpdateGuide, safetyMargin, showCustomGuides, snapEnabled, viewZoom]);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsFileDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      onUploadMainImage(file);
    }
  };

  const selectedBox = selectedLayer ? getLayerBox(selectedLayer) : null;
  const outOfMarginLayers = doc.layers.filter((l) =>
    isLayerOutOfSafeMargin(l, doc.canvasWidth, doc.canvasHeight, safetyMargin)
  );

  const handles: { id: ResizeHandle; cursor: string; x: number; y: number }[] =
    selectedBox
      ? [
          { id: 'nw', cursor: 'nwse-resize', x: 0, y: 0 },
          { id: 'n', cursor: 'ns-resize', x: 0.5, y: 0 },
          { id: 'ne', cursor: 'nesw-resize', x: 1, y: 0 },
          { id: 'e', cursor: 'ew-resize', x: 1, y: 0.5 },
          { id: 'se', cursor: 'nwse-resize', x: 1, y: 1 },
          { id: 's', cursor: 'ns-resize', x: 0.5, y: 1 },
          { id: 'sw', cursor: 'nesw-resize', x: 0, y: 1 },
          { id: 'w', cursor: 'ew-resize', x: 0, y: 0.5 },
        ]
      : [];

  const hasMainImage = doc.layers.some((l) => l.type === 'main-image');

  return (
    <main
      className="flex-1 bg-slate-100 relative overflow-auto flex flex-col items-center justify-center p-8 select-none"
      onDragOver={(e) => {
        e.preventDefault();
        setIsFileDragOver(true);
      }}
      onDragLeave={() => setIsFileDragOver(false)}
      onDrop={handleDrop}
      onClick={(e) => {
        if (e.target === e.currentTarget) onSelectLayer(null);
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/webp,image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onUploadMainImage(file);
          e.target.value = '';
        }}
      />

      {/* Artboard with discreet minimalist top & left pixel rulers */}
      <div className="inline-flex flex-col items-start">
        {/* Top Ruler Row */}
        <div className="flex items-end mb-1">
          <div
            className="w-[18px] h-[18px] flex items-center justify-center text-[8px] font-mono-tabular text-slate-400 select-none shrink-0 mr-1"
            aria-hidden="true"
          >
            px
          </div>
          <svg
            width={doc.canvasWidth * viewZoom}
            height={18}
            onPointerDown={(e) => startNewGuideFromRuler(e, 'horizontal')}
            className="block overflow-visible pointer-events-auto cursor-ns-resize select-none shrink-0 rounded-[2px] hover:bg-slate-200/60 transition-colors"
          >
            <title>Glisser vers le bas pour ajouter un repère horizontal</title>
            <line
              x1={0}
              y1={17.5}
              x2={doc.canvasWidth * viewZoom}
              y2={17.5}
              stroke="#CBD5E1"
              strokeWidth={1}
            />
            {selectedBox && selectedLayer?.visible && (
              <rect
                x={selectedBox.x * viewZoom}
                y={15}
                width={Math.max(1, selectedBox.width * viewZoom)}
                height={3}
                fill="#1F3A5F"
                opacity={0.35}
              />
            )}
            {Array.from(
              { length: Math.floor(doc.canvasWidth / 10) + 1 },
              (_, i) => i * 10
            ).map((px) => {
              const x = px * viewZoom;
              const isMajor = px % 100 === 0;
              const isMedium = !isMajor && px % 50 === 0;
              const tickH = isMajor ? 7 : isMedium ? 5 : 3;
              return (
                <g key={`rx-${px}`}>
                  <line
                    x1={x}
                    y1={17.5}
                    x2={x}
                    y2={17.5 - tickH}
                    stroke={isMajor || isMedium ? '#94A3B8' : '#CBD5E1'}
                    strokeWidth={1}
                  />
                  {isMajor && (
                    <text
                      x={x + 2}
                      y={9}
                      fontSize={9}
                      fill="#94A3B8"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {px}
                    </text>
                  )}
                </g>
              );
            })}
            {/* Clickable vertical guide markers on top ruler */}
            {showCustomGuides &&
              customGuides
                .filter((g) => g.orientation === 'vertical')
                .map((g) => {
                  const x = g.position * viewZoom;
                  const isSel = g.id === selectedGuideId;
                  return (
                    <polygon
                      key={`rm-v-${g.id}`}
                      points={`${x - 4},10 ${x + 4},10 ${x},17`}
                      fill={isSel ? '#2563EB' : '#0891B2'}
                      className="pointer-events-auto cursor-ew-resize"
                      onPointerDown={(e) => startGuideDrag(e, g)}
                    />
                  );
                })}
          </svg>
        </div>

        {/* Left Ruler + Artboard Row */}
        <div className="flex items-start">
          <svg
            width={18}
            height={doc.canvasHeight * viewZoom}
            onPointerDown={(e) => startNewGuideFromRuler(e, 'vertical')}
            className="block overflow-visible pointer-events-auto cursor-ew-resize select-none shrink-0 mr-1 rounded-[2px] hover:bg-slate-200/60 transition-colors"
          >
            <title>Glisser vers la droite pour ajouter un repère vertical</title>
            <line
              x1={17.5}
              y1={0}
              x2={17.5}
              y2={doc.canvasHeight * viewZoom}
              stroke="#CBD5E1"
              strokeWidth={1}
            />
            {selectedBox && selectedLayer?.visible && (
              <rect
                x={15}
                y={selectedBox.y * viewZoom}
                width={3}
                height={Math.max(1, selectedBox.height * viewZoom)}
                fill="#1F3A5F"
                opacity={0.35}
              />
            )}
            {Array.from(
              { length: Math.floor(doc.canvasHeight / 10) + 1 },
              (_, i) => i * 10
            ).map((py) => {
              const y = py * viewZoom;
              const isMajor = py % 100 === 0;
              const isMedium = !isMajor && py % 50 === 0;
              const tickW = isMajor ? 7 : isMedium ? 5 : 3;
              return (
                <g key={`ry-${py}`}>
                  <line
                    x1={17.5}
                    y1={y}
                    x2={17.5 - tickW}
                    y2={y}
                    stroke={isMajor || isMedium ? '#94A3B8' : '#CBD5E1'}
                    strokeWidth={1}
                  />
                  {isMajor && (
                    <text
                      x={9}
                      y={y + 2}
                      fontSize={9}
                      fill="#94A3B8"
                      fontFamily="JetBrains Mono, monospace"
                      transform={`rotate(-90 9 ${y + 2})`}
                      textAnchor="end"
                    >
                      {py}
                    </text>
                  )}
                </g>
              );
            })}
            {/* Clickable horizontal guide markers on left ruler */}
            {showCustomGuides &&
              customGuides
                .filter((g) => g.orientation === 'horizontal')
                .map((g) => {
                  const y = g.position * viewZoom;
                  const isSel = g.id === selectedGuideId;
                  return (
                    <polygon
                      key={`rm-h-${g.id}`}
                      points={`10,${y - 4} 10,${y + 4} 17,${y}`}
                      fill={isSel ? '#2563EB' : '#0891B2'}
                      className="pointer-events-auto cursor-ns-resize"
                      onPointerDown={(e) => startGuideDrag(e, g)}
                    />
                  );
                })}
          </svg>

          {/* Artboard container */}
          <div
            ref={stageRef}
            onPointerDown={handleStagePointerDown}
            style={{
              width: doc.canvasWidth * viewZoom,
              height: doc.canvasHeight * viewZoom,
            }}
            className={`relative checkerboard-bg shadow-md border transition-shadow ${
              isFileDragOver
                ? 'border-[#1F3A5F] ring-4 ring-[#1F3A5F]/20'
                : 'border-slate-300'
            }`}
          >
        <canvas
          ref={canvasRef}
          className="block w-full h-full pointer-events-none"
        />

        {/* Empty state CTA overlay when canvas has no layers and no template slot */}
        {doc.layers.length === 0 && !doc.subjectSlot && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-white/75 backdrop-blur-[1px]">
            <div className="max-w-xs space-y-3">
              <p className="text-sm font-semibold text-slate-800">
                Déposez un PNG transparent ici
              </p>
              <p className="text-xs text-slate-500 leading-relaxed">
                Importez la vue de votre téléphone (de face ou du bas), puis ajoutez loupes, flèches et légendes.
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    fileInputRef.current?.click();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-white bg-[#1F3A5F] hover:bg-[#162b47] transition-colors"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>Importer un PNG</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onLoadDemo();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#1F3A5F]" />
                  <span>Exemple</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Interactive Overlay SVG in exact canvas coordinate space */}
        <svg
          viewBox={`0 0 ${doc.canvasWidth} ${doc.canvasHeight}`}
          className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
        >
          {/* Template reserved phone slot placeholder when no main-image is loaded */}
          {!hasMainImage && doc.subjectSlot && (
            <g>
              <rect
                x={doc.subjectSlot.x}
                y={doc.subjectSlot.y}
                width={doc.subjectSlot.width}
                height={doc.subjectSlot.height}
                rx={18}
                ry={18}
                fill="rgba(31, 58, 95, 0.06)"
                stroke="rgba(31, 58, 95, 0.55)"
                strokeWidth={1.5 / viewZoom}
                strokeDasharray={`${5 / viewZoom} ${4 / viewZoom}`}
              />
              <text
                x={doc.subjectSlot.x + doc.subjectSlot.width / 2}
                y={doc.subjectSlot.y + doc.subjectSlot.height / 2 - 6}
                textAnchor="middle"
                fontSize={11}
                fontWeight="600"
                fill="#1F3A5F"
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                Emplacement téléphone
              </text>
              <text
                x={doc.subjectSlot.x + doc.subjectSlot.width / 2}
                y={doc.subjectSlot.y + doc.subjectSlot.height / 2 + 10}
                textAnchor="middle"
                fontSize={9.5}
                fill="#475569"
                fontFamily="JetBrains Mono, monospace"
              >
                {doc.subjectSlot.width} × {doc.subjectSlot.height} px · Déposez un PNG
              </text>
            </g>
          )}

          {/* Safety Margin */}
          {showSafetyMargin && safetyMargin > 0 && (
            <rect
              x={safetyMargin}
              y={safetyMargin}
              width={Math.max(0, doc.canvasWidth - safetyMargin * 2)}
              height={Math.max(0, doc.canvasHeight - safetyMargin * 2)}
              fill="none"
              stroke="rgba(31, 58, 95, 0.45)"
              strokeWidth={1 / viewZoom}
              strokeDasharray={`${4 / viewZoom} ${3 / viewZoom}`}
            />
          )}

          {/* Centering guides inside rectangles */}
          {showRectCenters &&
            doc.layers.map((layer) => {
              if (layer.type !== 'rectangle' || !layer.visible) return null;
              const cx = layer.x + layer.width / 2;
              const cy = layer.y + layer.height / 2;
              const maxR = Math.min(layer.width / 2, layer.height / 2);
              const r = Math.max(0, Math.min(layer.radius, maxR));
              const isSel = layer.id === selectedId;
              const crossArm = 6 / viewZoom;
              const clipId = `rect-center-clip-${layer.id}`;
              return (
                <g key={`rc-${layer.id}`}>
                  <defs>
                    <clipPath id={clipId}>
                      <rect
                        x={layer.x}
                        y={layer.y}
                        width={layer.width}
                        height={layer.height}
                        rx={r}
                        ry={r}
                      />
                    </clipPath>
                  </defs>
                  <g clipPath={`url(#${clipId})`}>
                    {/* Subtle white halo so guides remain visible over dark zoomed phone parts */}
                    <line
                      x1={cx}
                      y1={layer.y}
                      x2={cx}
                      y2={layer.y + layer.height}
                      stroke="rgba(255, 255, 255, 0.65)"
                      strokeWidth={2 / viewZoom}
                      strokeDasharray={`${3 / viewZoom} ${3 / viewZoom}`}
                    />
                    <line
                      x1={layer.x}
                      y1={cy}
                      x2={layer.x + layer.width}
                      y2={cy}
                      stroke="rgba(255, 255, 255, 0.65)"
                      strokeWidth={2 / viewZoom}
                      strokeDasharray={`${3 / viewZoom} ${3 / viewZoom}`}
                    />
                    {/* Crisp blue centering axes */}
                    <line
                      x1={cx}
                      y1={layer.y}
                      x2={cx}
                      y2={layer.y + layer.height}
                      stroke={isSel ? 'rgba(37, 99, 235, 0.8)' : 'rgba(37, 99, 235, 0.45)'}
                      strokeWidth={1 / viewZoom}
                      strokeDasharray={`${3 / viewZoom} ${3 / viewZoom}`}
                    />
                    <line
                      x1={layer.x}
                      y1={cy}
                      x2={layer.x + layer.width}
                      y2={cy}
                      stroke={isSel ? 'rgba(37, 99, 235, 0.8)' : 'rgba(37, 99, 235, 0.45)'}
                      strokeWidth={1 / viewZoom}
                      strokeDasharray={`${3 / viewZoom} ${3 / viewZoom}`}
                    />
                    {/* Center crosshair mark */}
                    <line
                      x1={cx - crossArm}
                      y1={cy}
                      x2={cx + crossArm}
                      y2={cy}
                      stroke="#2563EB"
                      strokeWidth={1.5 / viewZoom}
                    />
                    <line
                      x1={cx}
                      y1={cy - crossArm}
                      x2={cx}
                      y2={cy + crossArm}
                      stroke="#2563EB"
                      strokeWidth={1.5 / viewZoom}
                    />
                  </g>
                </g>
              );
            })}

          {/* Red contours for elements exceeding 10px safety margin */}
          {outOfMarginLayers.map((layer) => {
            const b = getLayerVisualBounds(layer);
            return (
              <rect
                key={`oob-${layer.id}`}
                x={b.x}
                y={b.y}
                width={b.width}
                height={b.height}
                fill="none"
                stroke="#DC2626"
                strokeWidth={1.5 / viewZoom}
              />
            );
          })}

          {/* Custom Precision Guides */}
          {showCustomGuides &&
            customGuides.map((g) => {
            const isSel = g.id === selectedGuideId;
            const isGuideSnapped =
              isSel &&
              guideSnapHighlight !== null &&
              guideSnapHighlight.orientation === g.orientation &&
              guideSnapHighlight.position === g.position;
            const activeColor = isGuideSnapped ? '#059669' : '#2563EB';
            return g.orientation === 'vertical' ? (
              <g key={g.id}>
                <line
                  x1={g.position}
                  y1={0}
                  x2={g.position}
                  y2={doc.canvasHeight}
                  stroke={isSel ? activeColor : '#0891B2'}
                  strokeWidth={(isSel ? 1.75 : 1) / viewZoom}
                  strokeDasharray={
                    isSel ? undefined : `${5 / viewZoom} ${3 / viewZoom}`
                  }
                />
                {isSel && (
                  <g>
                    <rect
                      x={Math.min(
                        doc.canvasWidth - 36 / viewZoom,
                        Math.max(2 / viewZoom, g.position + 3 / viewZoom)
                      )}
                      y={3 / viewZoom}
                      width={34 / viewZoom}
                      height={14 / viewZoom}
                      rx={3 / viewZoom}
                      fill={activeColor}
                    />
                    <text
                      x={
                        Math.min(
                          doc.canvasWidth - 36 / viewZoom,
                          Math.max(2 / viewZoom, g.position + 3 / viewZoom)
                        ) +
                        17 / viewZoom
                      }
                      y={12.5 / viewZoom}
                      textAnchor="middle"
                      fontSize={8.5 / viewZoom}
                      fontWeight="600"
                      fill="#FFFFFF"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      X:{g.position}
                    </text>
                  </g>
                )}
              </g>
            ) : (
              <g key={g.id}>
                <line
                  x1={0}
                  y1={g.position}
                  x2={doc.canvasWidth}
                  y2={g.position}
                  stroke={isSel ? activeColor : '#0891B2'}
                  strokeWidth={(isSel ? 1.75 : 1) / viewZoom}
                  strokeDasharray={
                    isSel ? undefined : `${5 / viewZoom} ${3 / viewZoom}`
                  }
                />
                {isSel && (
                  <g>
                    <rect
                      x={3 / viewZoom}
                      y={Math.min(
                        doc.canvasHeight - 16 / viewZoom,
                        Math.max(2 / viewZoom, g.position + 3 / viewZoom)
                      )}
                      width={34 / viewZoom}
                      height={14 / viewZoom}
                      rx={3 / viewZoom}
                      fill={activeColor}
                    />
                    <text
                      x={20 / viewZoom}
                      y={
                        Math.min(
                          doc.canvasHeight - 16 / viewZoom,
                          Math.max(2 / viewZoom, g.position + 3 / viewZoom)
                        ) +
                        10 / viewZoom
                      }
                      textAnchor="middle"
                      fontSize={8.5 / viewZoom}
                      fontWeight="600"
                      fill="#FFFFFF"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      Y:{g.position}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Live preview of guide currently dragged from top or left ruler */}
          {pendingRulerGuide && pendingRulerGuide.inBounds && (() => {
            const isSnapped =
              guideSnapHighlight !== null &&
              guideSnapHighlight.orientation === pendingRulerGuide.orientation &&
              guideSnapHighlight.position === pendingRulerGuide.position;
            const previewColor = isSnapped ? '#059669' : '#2563EB';
            return pendingRulerGuide.orientation === 'vertical' ? (
              <g>
                <line
                  x1={pendingRulerGuide.position}
                  y1={0}
                  x2={pendingRulerGuide.position}
                  y2={doc.canvasHeight}
                  stroke={previewColor}
                  strokeWidth={1.5 / viewZoom}
                  strokeDasharray={isSnapped ? undefined : `${4 / viewZoom} ${3 / viewZoom}`}
                />
                <rect
                  x={Math.min(
                    doc.canvasWidth - 36 / viewZoom,
                    Math.max(2 / viewZoom, pendingRulerGuide.position + 3 / viewZoom)
                  )}
                  y={3 / viewZoom}
                  width={34 / viewZoom}
                  height={14 / viewZoom}
                  rx={3 / viewZoom}
                  fill={previewColor}
                />
                <text
                  x={
                    Math.min(
                      doc.canvasWidth - 36 / viewZoom,
                      Math.max(2 / viewZoom, pendingRulerGuide.position + 3 / viewZoom)
                    ) +
                    17 / viewZoom
                  }
                  y={12.5 / viewZoom}
                  textAnchor="middle"
                  fontSize={8.5 / viewZoom}
                  fontWeight="600"
                  fill="#FFFFFF"
                  fontFamily="JetBrains Mono, monospace"
                >
                  X:{pendingRulerGuide.position}
                </text>
              </g>
            ) : (
              <g>
                <line
                  x1={0}
                  y1={pendingRulerGuide.position}
                  x2={doc.canvasWidth}
                  y2={pendingRulerGuide.position}
                  stroke={previewColor}
                  strokeWidth={1.5 / viewZoom}
                  strokeDasharray={isSnapped ? undefined : `${4 / viewZoom} ${3 / viewZoom}`}
                />
                <rect
                  x={3 / viewZoom}
                  y={Math.min(
                    doc.canvasHeight - 16 / viewZoom,
                    Math.max(2 / viewZoom, pendingRulerGuide.position + 3 / viewZoom)
                  )}
                  width={34 / viewZoom}
                  height={14 / viewZoom}
                  rx={3 / viewZoom}
                  fill={previewColor}
                />
                <text
                  x={20 / viewZoom}
                  y={
                    Math.min(
                      doc.canvasHeight - 16 / viewZoom,
                      Math.max(2 / viewZoom, pendingRulerGuide.position + 3 / viewZoom)
                    ) +
                    10 / viewZoom
                  }
                  textAnchor="middle"
                  fontSize={8.5 / viewZoom}
                  fontWeight="600"
                  fill="#FFFFFF"
                  fontFamily="JetBrains Mono, monospace"
                >
                  Y:{pendingRulerGuide.position}
                </text>
              </g>
            );
          })()}

          {/* Magnetic snap target highlights while dragging a guide */}
          {guideSnapHighlight &&
            guideSnapHighlight.targets.map((t, idx) => {
              const pos = guideSnapHighlight.position;
              const isVertical = guideSnapHighlight.orientation === 'vertical';
              if (t.kind === 'element' && t.layerId) {
                const targetLayer = doc.layers.find((l) => l.id === t.layerId);
                if (!targetLayer) return null;
                const b = getLayerVisualBounds(targetLayer);
                const r = 3 / viewZoom;
                return (
                  <g key={`gs-el-${t.layerId}-${idx}`}>
                    <rect
                      x={b.x}
                      y={b.y}
                      width={b.width}
                      height={b.height}
                      fill="none"
                      stroke="#059669"
                      strokeOpacity={0.45}
                      strokeWidth={1 / viewZoom}
                      strokeDasharray={`${3 / viewZoom} ${2 / viewZoom}`}
                    />
                    {isVertical ? (
                      <>
                        <line
                          x1={pos}
                          y1={b.y}
                          x2={pos}
                          y2={b.y + b.height}
                          stroke="#059669"
                          strokeWidth={2 / viewZoom}
                        />
                        {t.role === 'half' && (
                          <circle
                            cx={pos}
                            cy={b.y + b.height / 2}
                            r={r}
                            fill="#059669"
                            stroke="#FFFFFF"
                            strokeWidth={1 / viewZoom}
                          />
                        )}
                      </>
                    ) : (
                      <>
                        <line
                          x1={b.x}
                          y1={pos}
                          x2={b.x + b.width}
                          y2={pos}
                          stroke="#059669"
                          strokeWidth={2 / viewZoom}
                        />
                        {t.role === 'half' && (
                          <circle
                            cx={b.x + b.width / 2}
                            cy={pos}
                            r={r}
                            fill="#059669"
                            stroke="#FFFFFF"
                            strokeWidth={1 / viewZoom}
                          />
                        )}
                      </>
                    )}
                  </g>
                );
              }
              if (t.kind === 'center') {
                const cx = isVertical ? pos : doc.canvasWidth / 2;
                const cy = isVertical ? doc.canvasHeight / 2 : pos;
                const d = 4.5 / viewZoom;
                return (
                  <g key={`gs-center-${idx}`}>
                    <polygon
                      points={`${cx},${cy - d} ${cx + d},${cy} ${cx},${cy + d} ${cx - d},${cy}`}
                      fill="#059669"
                      stroke="#FFFFFF"
                      strokeWidth={1 / viewZoom}
                    />
                  </g>
                );
              }
              if (t.kind === 'slot' && doc.subjectSlot) {
                const s = doc.subjectSlot;
                return isVertical ? (
                  <line
                    key={`gs-slot-${idx}`}
                    x1={pos}
                    y1={s.y}
                    x2={pos}
                    y2={s.y + s.height}
                    stroke="#059669"
                    strokeWidth={2 / viewZoom}
                  />
                ) : (
                  <line
                    key={`gs-slot-${idx}`}
                    x1={s.x}
                    y1={pos}
                    x2={s.x + s.width}
                    y2={pos}
                    stroke="#059669"
                    strokeWidth={2 / viewZoom}
                  />
                );
              }
              return null;
            })}

          {/* Snapping Guides */}
          {guides.map((g, i) =>
            g.orientation === 'vertical' ? (
              <line
                key={`vg-${i}`}
                x1={g.position}
                y1={0}
                x2={g.position}
                y2={doc.canvasHeight}
                stroke={g.kind === 'margin' ? '#DC2626' : '#2563EB'}
                strokeWidth={1 / viewZoom}
                strokeDasharray={`${3 / viewZoom} ${2 / viewZoom}`}
              />
            ) : (
              <line
                key={`hg-${i}`}
                x1={0}
                y1={g.position}
                x2={doc.canvasWidth}
                y2={g.position}
                stroke={g.kind === 'margin' ? '#DC2626' : '#2563EB'}
                strokeWidth={1 / viewZoom}
                strokeDasharray={`${3 / viewZoom} ${2 / viewZoom}`}
              />
            )
          )}

          {/* Selected Bounding Box */}
          {selectedLayer && selectedBox && selectedLayer.visible && (
            <g>
              <rect
                x={selectedBox.x}
                y={selectedBox.y}
                width={selectedBox.width}
                height={selectedBox.height}
                fill="none"
                stroke="#2563EB"
                strokeWidth={1.25 / viewZoom}
              />

              {/* Line connecting loupe frame center to target crosshair */}
              {selectedLayer.type === 'rectangle' &&
                selectedLayer.mode === 'loupe' && (
                  <line
                    x1={selectedLayer.x + selectedLayer.width / 2}
                    y1={selectedLayer.y + selectedLayer.height / 2}
                    x2={
                      selectedLayer.x +
                      selectedLayer.width / 2 +
                      selectedLayer.loupeOffsetX
                    }
                    y2={
                      selectedLayer.y +
                      selectedLayer.height / 2 +
                      selectedLayer.loupeOffsetY
                    }
                    stroke="#2563EB"
                    strokeWidth={1 / viewZoom}
                    strokeDasharray={`${3 / viewZoom} ${3 / viewZoom}`}
                    opacity={0.7}
                  />
                )}
            </g>
          )}
        </svg>

        {/* Interactive Handles (HTML positioned so crisp even when zoomed) */}
        {selectedLayer && selectedBox && selectedLayer.visible && (
          <div className="absolute inset-0 pointer-events-none">
            {/* Resize handles (not shown for text, which uses fontSize) */}
            {selectedLayer.type !== 'text' &&
              handles
                .filter((h) =>
                  selectedLayer.type === 'arrow'
                    ? ['nw', 'ne', 'se', 'sw'].includes(h.id)
                    : true
                )
                .map((h) => (
                  <div
                    key={h.id}
                    onPointerDown={(e) =>
                      handleResizePointerDown(e, selectedLayer, h.id)
                    }
                    style={{
                      left: (selectedBox.x + selectedBox.width * h.x) * viewZoom,
                      top: (selectedBox.y + selectedBox.height * h.y) * viewZoom,
                      cursor: h.cursor,
                    }}
                    className="pointer-events-auto absolute w-2.5 h-2.5 -translate-x-1/2 -translate-y-1/2 bg-white border-2 border-blue-600 rounded-[2px] shadow-xs hover:scale-125 transition-transform"
                  />
                ))}

            {/* Rotation handle for arrow & icon */}
            {(selectedLayer.type === 'arrow' ||
              selectedLayer.type === 'icon') && (
              <div
                onPointerDown={(e) => handleRotatePointerDown(e, selectedLayer)}
                title="Faire pivoter (Maj = pas de 15°)"
                style={{
                  left:
                    (selectedBox.x + selectedBox.width / 2) * viewZoom,
                  top: selectedBox.y * viewZoom - 22,
                }}
                className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-white border-2 border-blue-600 shadow-xs flex items-center justify-center cursor-grab active:cursor-grabbing"
              >
                <div className="w-1.5 h-1.5 rounded-full bg-blue-600" />
              </div>
            )}

            {/* Draggable Loupe Target Crosshair */}
            {selectedLayer.type === 'rectangle' &&
              selectedLayer.mode === 'loupe' && (
                <div
                  onPointerDown={(e) =>
                    handleCrosshairPointerDown(e, selectedLayer)
                  }
                  title="Glisser pour déplacer le point visé par la loupe"
                  style={{
                    left:
                      (selectedLayer.x +
                        selectedLayer.width / 2 +
                        selectedLayer.loupeOffsetX) *
                      viewZoom,
                    top:
                      (selectedLayer.y +
                        selectedLayer.height / 2 +
                        selectedLayer.loupeOffsetY) *
                      viewZoom,
                  }}
                  className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-blue-600/15 border border-blue-600 text-blue-700 flex items-center justify-center cursor-move hover:bg-blue-600/25"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                </div>
              )}
          {/* Selected handles / overlays end */}
          </div>
        )}
          </div>
        </div>
      </div>

      {/* Bottom workspace info & view zoom bar */}
      <div className="mt-4 flex items-center gap-4 text-xs text-slate-500">
        <span className="font-mono-tabular">
          {doc.canvasWidth} × {doc.canvasHeight} px
        </span>

        {outOfMarginLayers.length > 0 && (
          <span className="text-red-600 font-medium">
            {outOfMarginLayers.length} élément{outOfMarginLayers.length > 1 ? 's' : ''} hors marge de {safetyMargin} px
          </span>
        )}

        <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg px-1.5 py-1 shadow-2xs">
          <button
            type="button"
            onClick={() => setViewZoom((z) => Math.max(0.75, +(z - 0.25).toFixed(2)))}
            title="Zoom arrière de l'aperçu"
            className="p-1 rounded hover:bg-slate-100 text-slate-600"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono-tabular text-[11px] font-semibold text-slate-700 px-1.5 min-w-[44px] text-center">
            {Math.round(viewZoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setViewZoom((z) => Math.min(2, +(z + 0.25).toFixed(2)))}
            title="Zoom avant de l'aperçu"
            className="p-1 rounded hover:bg-slate-100 text-slate-600"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </main>
  );
};
