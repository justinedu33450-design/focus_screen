import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CanvasStage } from './components/CanvasStage';
import { ExportModal } from './components/ExportModal';
import { LayerMoveAction, LeftSidebar } from './components/LeftSidebar';
import { RightInspector } from './components/RightInspector';
import { TopBar } from './components/TopBar';
import {
  ArrowLayer,
  DEFAULT_ACCENT_COLOR,
  DEFAULT_TEXT_PRESETS,
  EditorDocument,
  EditorLayer,
  IconLayer,
  MAX_CANVAS_HEIGHT,
  MAX_CANVAS_WIDTH,
  MAX_HISTORY_STEPS,
  MIN_CANVAS_SIZE,
  MainImageLayer,
  RectangleLayer,
  SAFETY_MARGIN,
  TextLayer,
} from './types/editor';
import { getLayerVisualBounds } from './utils/bounds';
import { createDemoDocument } from './utils/demoPreset';
import { trimTransparentPixels } from './utils/imageTrim';

const PRESETS_STORAGE_KEY = 'atelier_fiches_text_presets_v1';

function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Lecture du fichier impossible'));
    reader.readAsDataURL(file);
  });
}

function measureImageDataUrl(
  src: string
): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth || 200,
        height: img.naturalHeight || 200,
      });
    };
    img.onerror = () => resolve({ width: 200, height: 200 });
    img.src = src;
  });
}

const INITIAL_DOC: EditorDocument = {
  canvasWidth: 360,
  canvasHeight: 490,
  layers: [],
};

export default function App() {
  const [doc, setDoc] = useState<EditorDocument>(INITIAL_DOC);
  const [past, setPast] = useState<EditorDocument[]>([]);
  const [future, setFuture] = useState<EditorDocument[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showSafetyMargin, setShowSafetyMargin] = useState<boolean>(true);
  const [showRectCenters, setShowRectCenters] = useState<boolean>(true);
  const [snapEnabled, setSnapEnabled] = useState<boolean>(true);
  const [loupeAimMode, setLoupeAimMode] = useState<boolean>(false);
  const [exportOpen, setExportOpen] = useState<boolean>(false);

  const [textPresets, setTextPresets] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(PRESETS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_TEXT_PRESETS;
  });

  useEffect(() => {
    try {
      localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(textPresets));
    } catch {
      // ignore storage errors
    }
  }, [textPresets]);

  // Ref for latest doc to avoid stale closures in keyboard handlers
  const docRef = useRef(doc);
  docRef.current = doc;

  const commitChange = useCallback(
    (nextDoc: EditorDocument, explicitPrev?: EditorDocument) => {
      const prev = explicitPrev ?? docRef.current;
      setPast((p) => [...p.slice(-(MAX_HISTORY_STEPS - 1)), prev]);
      setFuture([]);
      setDoc(nextDoc);
    },
    []
  );

  const handleUndo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const previous = prevPast[prevPast.length - 1];
      setFuture((f) => [docRef.current, ...f.slice(0, MAX_HISTORY_STEPS - 1)]);
      setDoc(previous);
      return prevPast.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const next = prevFuture[0];
      setPast((p) => [...p.slice(-(MAX_HISTORY_STEPS - 1)), docRef.current]);
      setDoc(next);
      return prevFuture.slice(1);
    });
  }, []);

  const handleSelectLayer = useCallback((id: string | null) => {
    setSelectedId(id);
    setLoupeAimMode(false);
  }, []);

  const handleUpdateLayer = useCallback(
    (id: string, patch: Partial<EditorLayer>) => {
      const current = docRef.current;
      const nextLayers = current.layers.map((l) =>
        l.id === id ? ({ ...l, ...patch } as EditorLayer) : l
      );
      commitChange({ ...current, layers: nextLayers });
    },
    [commitChange]
  );

  const handleCanvasSizeChange = useCallback(
    (width: number, height: number) => {
      const current = docRef.current;
      if (current.canvasWidth === width && current.canvasHeight === height) {
        return;
      }
      commitChange({ ...current, canvasWidth: width, canvasHeight: height });
    },
    [commitChange]
  );

  const handleFitCanvasToContent = useCallback(
    (axis: 'both' | 'width' | 'height') => {
      const current = docRef.current;
      const visibleLayers = current.layers.filter((l) => l.visible);
      if (visibleLayers.length === 0) return;

      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      for (const layer of visibleLayers) {
        const b = getLayerVisualBounds(layer);
        if (b.x < minX) minX = b.x;
        if (b.y < minY) minY = b.y;
        if (b.x + b.width > maxX) maxX = b.x + b.width;
        if (b.y + b.height > maxY) maxY = b.y + b.height;
      }

      if (!Number.isFinite(minX) || !Number.isFinite(minY)) return;

      const contentW = Math.ceil(maxX - minX);
      const contentH = Math.ceil(maxY - minY);

      const fitW = axis === 'both' || axis === 'width';
      const fitH = axis === 'both' || axis === 'height';

      const nextWidth = fitW
        ? Math.max(
            MIN_CANVAS_SIZE,
            Math.min(MAX_CANVAS_WIDTH, contentW + SAFETY_MARGIN * 2)
          )
        : current.canvasWidth;

      const nextHeight = fitH
        ? Math.max(
            MIN_CANVAS_SIZE,
            Math.min(MAX_CANVAS_HEIGHT, contentH + SAFETY_MARGIN * 2)
          )
        : current.canvasHeight;

      const dx = fitW ? Math.round(SAFETY_MARGIN - minX) : 0;
      const dy = fitH ? Math.round(SAFETY_MARGIN - minY) : 0;

      const nextLayers = current.layers.map((l) => ({
        ...l,
        x: l.x + dx,
        y: l.y + dy,
      }));

      commitChange({
        canvasWidth: nextWidth,
        canvasHeight: nextHeight,
        layers: nextLayers,
      });
    },
    [commitChange]
  );

  const handleUploadMainImage = useCallback(
    async (file: File) => {
      const rawSrc = await readFileAsDataUrl(file);
      const { src, width: natW, height: natH } = await trimTransparentPixels(rawSrc);
      const dims = { width: natW, height: natH };
      const current = docRef.current;
      const existing = current.layers.find(
        (l): l is MainImageLayer => l.type === 'main-image'
      );

      if (existing) {
        // Keep current position/height ratio or fit cleanly if replacing
        const maxW = current.canvasWidth - 40;
        const maxH = current.canvasHeight - 40;
        const scale = Math.min(maxW / dims.width, maxH / dims.height, 1);
        const w = Math.max(40, Math.round(dims.width * scale));
        const h = Math.max(40, Math.round(dims.height * scale));
        const nextLayers = current.layers.map((l) =>
          l.id === existing.id
            ? {
                ...existing,
                src,
                naturalWidth: dims.width,
                naturalHeight: dims.height,
                width: w,
                height: h,
                x: Math.round((current.canvasWidth - w) / 2),
                y: Math.round((current.canvasHeight - h) / 2),
                name: file.name.replace(/\.[^.]+$/, '') || 'Image principale',
              }
            : l
        );
        commitChange({ ...current, layers: nextLayers });
        setSelectedId(existing.id);
      } else {
        const maxW = current.canvasWidth - 40;
        const maxH = current.canvasHeight - 40;
        const scale = Math.min(maxW / dims.width, maxH / dims.height, 1);
        const w = Math.max(40, Math.round(dims.width * scale));
        const h = Math.max(40, Math.round(dims.height * scale));
        const newLayer: MainImageLayer = {
          id: createId('img'),
          type: 'main-image',
          name: file.name.replace(/\.[^.]+$/, '') || 'Image principale',
          visible: true,
          src,
          naturalWidth: dims.width,
          naturalHeight: dims.height,
          x: Math.round((current.canvasWidth - w) / 2),
          y: Math.round((current.canvasHeight - h) / 2),
          width: w,
          height: h,
        };
        commitChange({
          ...current,
          layers: [newLayer, ...current.layers],
        });
        setSelectedId(newLayer.id);
      }
    },
    [commitChange]
  );

  const handleUploadRectImage = useCallback(
    async (layerId: string, file: File) => {
      const src = await readFileAsDataUrl(file);
      const dims = await measureImageDataUrl(src);
      const current = docRef.current;
      const nextLayers = current.layers.map((l) =>
        l.id === layerId && l.type === 'rectangle'
          ? {
              ...l,
              mode: 'image' as const,
              customImageSrc: src,
              customImageNaturalWidth: dims.width,
              customImageNaturalHeight: dims.height,
              customImageZoom: 1,
              customImageOffsetX: 0,
              customImageOffsetY: 0,
            }
          : l
      );
      commitChange({ ...current, layers: nextLayers });
    },
    [commitChange]
  );

  const handleUploadCustomIcon = useCallback(
    async (layerId: string, file: File) => {
      const rawSrc = await readFileAsDataUrl(file);
      const src =
        file.type === 'image/svg+xml'
          ? rawSrc
          : (await trimTransparentPixels(rawSrc)).src;
      const current = docRef.current;
      const nextLayers = current.layers.map((l) =>
        l.id === layerId && l.type === 'icon'
          ? {
              ...l,
              source: 'custom' as const,
              customSrc: src,
              name: file.name.replace(/\.[^.]+$/, '') || 'Icône perso',
            }
          : l
      );
      commitChange({ ...current, layers: nextLayers });
    },
    [commitChange]
  );

  const handleAddRectangle = useCallback(() => {
    const current = docRef.current;
    const count =
      current.layers.filter((l) => l.type === 'rectangle').length + 1;
    const w = Math.min(140, current.canvasWidth - 20);
    const h = Math.min(140, current.canvasHeight - 20);
    const size = Math.max(40, Math.min(w, h));
    const newRect: RectangleLayer = {
      id: createId('rect'),
      type: 'rectangle',
      name: `Rectangle ${count}`,
      visible: true,
      x: Math.round((current.canvasWidth - size) / 2),
      y: 24,
      width: size,
      height: size,
      radius: 16,
      borderColor: DEFAULT_ACCENT_COLOR,
      borderWidth: 2,
      backgroundColor: '#FFFFFF',
      shadow: true,
      mode: 'loupe',
      loupeZoom: 2.0,
      loupeOffsetX: 0,
      loupeOffsetY: 0,
      customImageSrc: null,
      customImageNaturalWidth: 0,
      customImageNaturalHeight: 0,
      customImageZoom: 1,
      customImageOffsetX: 0,
      customImageOffsetY: 0,
    };
    commitChange({ ...current, layers: [...current.layers, newRect] });
    setSelectedId(newRect.id);
    setLoupeAimMode(false);
  }, [commitChange]);

  const handleAddArrow = useCallback(() => {
    const current = docRef.current;
    const count = current.layers.filter((l) => l.type === 'arrow').length + 1;
    const newArrow: ArrowLayer = {
      id: createId('arrow'),
      type: 'arrow',
      name: `Flèche ${count}`,
      visible: true,
      x: Math.round(current.canvasWidth / 2 - 8),
      y: Math.round(current.canvasHeight / 2 - 8),
      size: 16,
      rotation: 180,
      color: DEFAULT_ACCENT_COLOR,
    };
    commitChange({ ...current, layers: [...current.layers, newArrow] });
    setSelectedId(newArrow.id);
  }, [commitChange]);

  const handleAddIcon = useCallback(() => {
    const current = docRef.current;
    const count = current.layers.filter((l) => l.type === 'icon').length + 1;
    const newIcon: IconLayer = {
      id: createId('icon'),
      type: 'icon',
      name: `Icône ${count}`,
      visible: true,
      x: Math.round(current.canvasWidth / 2 - 18),
      y: 24,
      width: 36,
      height: 36,
      rotation: 0,
      source: 'builtin',
      builtinId: 'chrono',
      customSrc: null,
      color: DEFAULT_ACCENT_COLOR,
    };
    commitChange({ ...current, layers: [...current.layers, newIcon] });
    setSelectedId(newIcon.id);
  }, [commitChange]);

  const handleAddText = useCallback(
    (mode: 'preset' | 'free') => {
      const current = docRef.current;
      const defaultContent =
        mode === 'preset' ? textPresets[0] ?? 'Volume haut' : 'Légende';
      const newText: TextLayer = {
        id: createId('text'),
        type: 'text',
        name: defaultContent,
        visible: true,
        x: Math.round(current.canvasWidth / 2 - 40),
        y: Math.round(current.canvasHeight / 2 - 10),
        text: defaultContent,
        mode,
        fontFamily: 'Plus Jakarta Sans',
        fontSize: 14,
        bold: true,
        color: DEFAULT_ACCENT_COLOR,
        align: 'left',
      };
      commitChange({ ...current, layers: [...current.layers, newText] });
      setSelectedId(newText.id);
    },
    [commitChange, textPresets]
  );

  const handleToggleVisibility = useCallback(
    (id: string) => {
      const current = docRef.current;
      const nextLayers = current.layers.map((l) =>
        l.id === id ? { ...l, visible: !l.visible } : l
      );
      commitChange({ ...current, layers: nextLayers });
    },
    [commitChange]
  );

  const handleMoveLayer = useCallback(
    (id: string, action: LayerMoveAction) => {
      const current = docRef.current;
      const idx = current.layers.findIndex((l) => l.id === id);
      if (idx === -1) return;

      const copy = [...current.layers];
      const [item] = copy.splice(idx, 1);

      if (action === 'up') {
        const targetIdx = Math.min(copy.length, idx + 1);
        copy.splice(targetIdx, 0, item);
      } else if (action === 'down') {
        const targetIdx = Math.max(0, idx - 1);
        copy.splice(targetIdx, 0, item);
      } else if (action === 'front') {
        copy.push(item);
      } else if (action === 'back') {
        copy.unshift(item);
      } else if (action === 'above-subject') {
        const subjIdx = copy.findIndex((l) => l.type === 'main-image');
        if (subjIdx === -1) return;
        copy.splice(subjIdx + 1, 0, item);
      } else if (action === 'below-subject') {
        const subjIdx = copy.findIndex((l) => l.type === 'main-image');
        if (subjIdx === -1) return;
        copy.splice(subjIdx, 0, item);
      }

      commitChange({ ...current, layers: copy });
    },
    [commitChange]
  );

  const handleReorderLayer = useCallback(
    (draggedId: string, dropDisplaySlot: number) => {
      const current = docRef.current;
      const displayLayers = [...current.layers].reverse();
      const fromDisplayIdx = displayLayers.findIndex((l) => l.id === draggedId);
      if (fromDisplayIdx === -1) return;

      const nextDisplay = [...displayLayers];
      const [moved] = nextDisplay.splice(fromDisplayIdx, 1);
      const targetSlot =
        fromDisplayIdx < dropDisplaySlot ? dropDisplaySlot - 1 : dropDisplaySlot;
      const clampedSlot = Math.max(0, Math.min(nextDisplay.length, targetSlot));
      nextDisplay.splice(clampedSlot, 0, moved);

      commitChange({ ...current, layers: [...nextDisplay].reverse() });
    },
    [commitChange]
  );

  const handleDuplicateLayer = useCallback(
    (id: string) => {
      const current = docRef.current;
      const idx = current.layers.findIndex((l) => l.id === id);
      if (idx === -1) return;
      const source = current.layers[idx];
      if (source.type === 'main-image') return;

      const copy: EditorLayer = {
        ...source,
        id: createId(source.type),
        name: `${source.name} (copie)`,
        x: source.x + 12,
        y: source.y + 12,
      };
      const nextLayers = [...current.layers];
      nextLayers.splice(idx + 1, 0, copy);
      commitChange({ ...current, layers: nextLayers });
      setSelectedId(copy.id);
    },
    [commitChange]
  );

  const handleDeleteLayer = useCallback(
    (id: string) => {
      const current = docRef.current;
      const nextLayers = current.layers.filter((l) => l.id !== id);
      commitChange({ ...current, layers: nextLayers });
      if (selectedId === id) {
        setSelectedId(null);
      }
    },
    [commitChange, selectedId]
  );

  const handleLoadDemo = useCallback(() => {
    const demo = createDemoDocument();
    commitChange(demo);
    setSelectedId('layer-loupe-buttons');
    setLoupeAimMode(false);
  }, [commitChange]);

  // Global keyboard shortcuts (Undo, Redo, Duplicate, Delete, Arrow nudge)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingTextField =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      const mod = e.ctrlKey || e.metaKey;

      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (isEditingTextField) return;
        e.preventDefault();
        handleUndo();
        return;
      }

      if (
        (mod && e.key.toLowerCase() === 'y') ||
        (mod && e.shiftKey && e.key.toLowerCase() === 'z')
      ) {
        if (isEditingTextField) return;
        e.preventDefault();
        handleRedo();
        return;
      }

      if (isEditingTextField) return;

      if (mod && e.key.toLowerCase() === 'd' && selectedId) {
        e.preventDefault();
        handleDuplicateLayer(selectedId);
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        e.preventDefault();
        handleDeleteLayer(selectedId);
        return;
      }

      if (
        selectedId &&
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx =
          e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0;
        const dy =
          e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0;
        const current = docRef.current;
        const nextLayers = current.layers.map((l) =>
          l.id === selectedId ? { ...l, x: l.x + dx, y: l.y + dy } : l
        );
        commitChange({ ...current, layers: nextLayers });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    commitChange,
    handleDeleteLayer,
    handleDuplicateLayer,
    handleRedo,
    handleUndo,
    selectedId,
  ]);

  const selectedLayer = doc.layers.find((l) => l.id === selectedId) ?? null;
  const hasMainImage = doc.layers.some((l) => l.type === 'main-image');
  const hasVisibleLayers = doc.layers.some((l) => l.visible);

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-slate-100 text-slate-900">
      <TopBar
        canvasWidth={doc.canvasWidth}
        canvasHeight={doc.canvasHeight}
        onCanvasSizeChange={handleCanvasSizeChange}
        showSafetyMargin={showSafetyMargin}
        onToggleSafetyMargin={() => setShowSafetyMargin((v) => !v)}
        showRectCenters={showRectCenters}
        onToggleRectCenters={() => setShowRectCenters((v) => !v)}
        snapEnabled={snapEnabled}
        onToggleSnap={() => setSnapEnabled((v) => !v)}
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        hasVisibleLayers={hasVisibleLayers}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onFitCanvasToContent={handleFitCanvasToContent}
        onLoadDemo={handleLoadDemo}
        onOpenExport={() => setExportOpen(true)}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <LeftSidebar
          layers={doc.layers}
          selectedId={selectedId}
          canvasWidth={doc.canvasWidth}
          canvasHeight={doc.canvasHeight}
          hasMainImage={hasMainImage}
          onSelectLayer={handleSelectLayer}
          onUploadMainImage={handleUploadMainImage}
          onAddRectangle={handleAddRectangle}
          onAddArrow={handleAddArrow}
          onAddIcon={handleAddIcon}
          onAddText={handleAddText}
          onToggleVisibility={handleToggleVisibility}
          onMoveLayer={handleMoveLayer}
          onReorderLayer={handleReorderLayer}
          onDuplicateLayer={handleDuplicateLayer}
          onDeleteLayer={handleDeleteLayer}
        />

        <CanvasStage
          doc={doc}
          selectedId={selectedId}
          showSafetyMargin={showSafetyMargin}
          showRectCenters={showRectCenters}
          snapEnabled={snapEnabled}
          loupeAimMode={loupeAimMode}
          onSelectLayer={handleSelectLayer}
          onLiveChangeDoc={setDoc}
          onCommitDoc={(prevDoc, nextDoc) => commitChange(nextDoc, prevDoc)}
          onUploadMainImage={handleUploadMainImage}
          onLoadDemo={handleLoadDemo}
        />

        <RightInspector
          layer={selectedLayer}
          canvasWidth={doc.canvasWidth}
          canvasHeight={doc.canvasHeight}
          hasVisibleLayers={hasVisibleLayers}
          textPresets={textPresets}
          loupeAimMode={loupeAimMode}
          onToggleLoupeAimMode={() => setLoupeAimMode((v) => !v)}
          onCanvasSizeChange={handleCanvasSizeChange}
          onFitCanvasToContent={handleFitCanvasToContent}
          onUpdateLayer={handleUpdateLayer}
          onUploadMainImage={handleUploadMainImage}
          onUploadRectImage={handleUploadRectImage}
          onUploadCustomIcon={handleUploadCustomIcon}
          onAddTextPreset={(val) =>
            setTextPresets((prev) =>
              prev.includes(val) ? prev : [...prev, val]
            )
          }
          onDeleteTextPreset={(val) =>
            setTextPresets((prev) => prev.filter((p) => p !== val))
          }
        />
      </div>

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        doc={doc}
      />
    </div>
  );
}
