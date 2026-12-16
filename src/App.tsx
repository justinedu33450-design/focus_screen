import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CanvasStage } from './components/CanvasStage';
import { ExportModal } from './components/ExportModal';
import { LayerMoveAction, LeftSidebar } from './components/LeftSidebar';
import { PreviewModal } from './components/PreviewModal';
import { RightInspector } from './components/RightInspector';
import { TemplatesModal } from './components/TemplatesModal';
import { TopBar } from './components/TopBar';
import {
  ArrowLayer,
  CustomGuide,
  DEFAULT_ACCENT_COLOR,
  DEFAULT_TEXT_PRESETS,
  EditorDocument,
  EditorLayer,
  IconLayer,
  LayoutTemplate,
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
import {
  applyTemplateToDocument,
  createTemplateFromDocument,
  exportTemplatesToJson,
  fitImageInSlot,
  loadDefaultTemplateId,
  loadTemplatesFromStorage,
  parseImportedTemplatesJson,
  saveDefaultTemplateId,
  saveTemplatesToStorage,
} from './utils/templates';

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
  canvasHeight: 500,
  layers: [],
  subjectSlot: null,
};

export default function App() {
  const [templates, setTemplates] = useState<LayoutTemplate[]>(() =>
    loadTemplatesFromStorage()
  );
  const [defaultTemplateId, setDefaultTemplateId] = useState<string | null>(() => {
    const savedId = loadDefaultTemplateId();
    if (!savedId) return null;
    const savedList = loadTemplatesFromStorage();
    return savedList.some((t) => t.id === savedId) ? savedId : null;
  });

  const [doc, setDoc] = useState<EditorDocument>(() => {
    const savedList = loadTemplatesFromStorage();
    const defId = loadDefaultTemplateId();
    const defTpl = defId ? savedList.find((t) => t.id === defId) : undefined;
    if (defTpl) {
      return applyTemplateToDocument(defTpl, INITIAL_DOC).nextDoc;
    }
    return INITIAL_DOC;
  });
  const [past, setPast] = useState<EditorDocument[]>([]);
  const [future, setFuture] = useState<EditorDocument[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [customGuides, setCustomGuides] = useState<CustomGuide[]>([]);
  const [selectedGuideId, setSelectedGuideId] = useState<string | null>(null);
  const [showCustomGuides, setShowCustomGuides] = useState<boolean>(true);
  const [safetyMargin, setSafetyMargin] = useState<number>(SAFETY_MARGIN);
  const [showSafetyMargin, setShowSafetyMargin] = useState<boolean>(true);
  const [showRectCenters, setShowRectCenters] = useState<boolean>(true);
  const [snapEnabled, setSnapEnabled] = useState<boolean>(true);
  const [loupeAimMode, setLoupeAimMode] = useState<boolean>(false);
  const [templatesOpen, setTemplatesOpen] = useState<boolean>(false);
  const [previewOpen, setPreviewOpen] = useState<boolean>(false);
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

  useEffect(() => {
    saveTemplatesToStorage(templates);
  }, [templates]);

  useEffect(() => {
    saveDefaultTemplateId(defaultTemplateId);
  }, [defaultTemplateId]);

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
    if (id !== null) {
      setSelectedGuideId(null);
    }
    setLoupeAimMode(false);
  }, []);

  const handleSelectGuide = useCallback((id: string | null) => {
    setSelectedGuideId(id);
    if (id !== null) {
      setSelectedId(null);
      setLoupeAimMode(false);
    }
  }, []);

  const handleAddGuide = useCallback(
    (orientation: 'horizontal' | 'vertical', position: number) => {
      const next: CustomGuide = {
        id: createId('guide'),
        orientation,
        position,
      };
      setCustomGuides((prev) => [...prev, next]);
      setShowCustomGuides(true);
      setSelectedGuideId(next.id);
      setSelectedId(null);
      setLoupeAimMode(false);
    },
    []
  );

  const handleUpdateGuide = useCallback((id: string, position: number) => {
    setCustomGuides((prev) =>
      prev.map((g) => (g.id === id ? { ...g, position } : g))
    );
  }, []);

  const handleDeleteGuide = useCallback((id: string) => {
    setCustomGuides((prev) => prev.filter((g) => g.id !== id));
    setSelectedGuideId((prev) => (prev === id ? null : prev));
  }, []);

  const handleClearAllGuides = useCallback(() => {
    setCustomGuides([]);
    setSelectedGuideId(null);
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
            Math.min(MAX_CANVAS_WIDTH, contentW + safetyMargin * 2)
          )
        : current.canvasWidth;

      const nextHeight = fitH
        ? Math.max(
            MIN_CANVAS_SIZE,
            Math.min(MAX_CANVAS_HEIGHT, contentH + safetyMargin * 2)
          )
        : current.canvasHeight;

      const dx = fitW ? Math.round(safetyMargin - minX) : 0;
      const dy = fitH ? Math.round(safetyMargin - minY) : 0;

      const nextLayers = current.layers.map((l) => ({
        ...l,
        x: l.x + dx,
        y: l.y + dy,
      }));

      commitChange({
        canvasWidth: nextWidth,
        canvasHeight: nextHeight,
        layers: nextLayers,
        subjectSlot: current.subjectSlot
          ? {
              ...current.subjectSlot,
              x: current.subjectSlot.x + dx,
              y: current.subjectSlot.y + dy,
            }
          : current.subjectSlot,
      });
    },
    [commitChange, safetyMargin]
  );

  const handleSafetyMarginChange = useCallback((nextMargin: number) => {
    setSafetyMargin(nextMargin);
    setShowSafetyMargin(true);
  }, []);

  const handleUploadMainImage = useCallback(
    async (file: File) => {
      const rawSrc = await readFileAsDataUrl(file);
      const { src, width: natW, height: natH } = await trimTransparentPixels(rawSrc);
      const dims = { width: natW, height: natH };
      const current = docRef.current;
      const existing = current.layers.find(
        (l): l is MainImageLayer => l.type === 'main-image'
      );

      const placement = current.subjectSlot
        ? fitImageInSlot(dims.width, dims.height, current.subjectSlot)
        : (() => {
            const maxW = Math.max(40, current.canvasWidth - 40);
            const maxH = Math.max(40, current.canvasHeight - 40);
            const scale = Math.min(maxW / dims.width, maxH / dims.height, 1);
            const w = Math.max(40, Math.round(dims.width * scale));
            const h = Math.max(40, Math.round(dims.height * scale));
            return {
              x: Math.round((current.canvasWidth - w) / 2),
              y: Math.round((current.canvasHeight - h) / 2),
              width: w,
              height: h,
            };
          })();

      const displayName = file.name.replace(/\.[^.]+$/, '') || 'Image principale';

      if (existing) {
        const nextLayers = current.layers.map((l) =>
          l.id === existing.id
            ? {
                ...existing,
                src,
                naturalWidth: dims.width,
                naturalHeight: dims.height,
                width: placement.width,
                height: placement.height,
                x: placement.x,
                y: placement.y,
                name: displayName,
              }
            : l
        );
        commitChange({ ...current, layers: nextLayers });
        setSelectedId(existing.id);
      } else {
        const newLayer: MainImageLayer = {
          id: createId('img'),
          type: 'main-image',
          name: displayName,
          visible: true,
          src,
          naturalWidth: dims.width,
          naturalHeight: dims.height,
          x: placement.x,
          y: placement.y,
          width: placement.width,
          height: placement.height,
        };
        const nextLayers = [...current.layers];
        const insertIdx = current.subjectSlot
          ? Math.max(0, Math.min(nextLayers.length, current.subjectSlot.zIndex))
          : 0;
        nextLayers.splice(insertIdx, 0, newLayer);
        commitChange({
          ...current,
          layers: nextLayers,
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
      borderPosition: 'center',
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
    commitChange({ ...demo, subjectSlot: null });
    setSelectedId('layer-loupe-buttons');
    setLoupeAimMode(false);
  }, [commitChange]);

  const handleSaveCurrentAsTemplate = useCallback((name: string) => {
    const tpl = createTemplateFromDocument(docRef.current, name);
    setTemplates((prev) => [tpl, ...prev]);
  }, []);

  const handleApplyTemplate = useCallback(
    (template: LayoutTemplate) => {
      const { nextDoc, selectedId: nextSel } = applyTemplateToDocument(
        template,
        docRef.current
      );
      commitChange(nextDoc);
      setSelectedId(nextSel);
      setLoupeAimMode(false);
    },
    [commitChange]
  );

  const handleDeleteTemplate = useCallback((id: string) => {
    setTemplates((prev) => prev.filter((t) => t.id !== id));
    setDefaultTemplateId((prev) => (prev === id ? null : prev));
  }, []);

  const handleToggleDefaultTemplate = useCallback((id: string) => {
    setDefaultTemplateId((prev) => (prev === id ? null : id));
  }, []);

  const handleExportSingleTemplate = useCallback((template: LayoutTemplate) => {
    const slug =
      template.name
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'gabarit';
    exportTemplatesToJson([template], `gabarit-${slug}.json`);
  }, []);

  const handleExportAllTemplates = useCallback(() => {
    if (templates.length === 0) return;
    exportTemplatesToJson(templates, 'gabarits-atelier-fiches.json');
  }, [templates]);

  const handleImportTemplatesFile = useCallback(async (file: File) => {
    const text = await file.text();
    const imported = parseImportedTemplatesJson(text);
    setTemplates((prev) => [...imported, ...prev]);
    return imported.length;
  }, []);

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

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedGuideId) {
          e.preventDefault();
          handleDeleteGuide(selectedGuideId);
          return;
        }
        if (selectedId) {
          e.preventDefault();
          handleDeleteLayer(selectedId);
          return;
        }
      }

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        const step = e.shiftKey ? 10 : 1;

        if (selectedGuideId) {
          const activeGuide = customGuides.find((g) => g.id === selectedGuideId);
          if (activeGuide) {
            if (
              activeGuide.orientation === 'vertical' &&
              (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
            ) {
              e.preventDefault();
              const dx = e.key === 'ArrowRight' ? step : -step;
              handleUpdateGuide(
                activeGuide.id,
                Math.max(
                  0,
                  Math.min(docRef.current.canvasWidth, activeGuide.position + dx)
                )
              );
              return;
            }
            if (
              activeGuide.orientation === 'horizontal' &&
              (e.key === 'ArrowUp' || e.key === 'ArrowDown')
            ) {
              e.preventDefault();
              const dy = e.key === 'ArrowDown' ? step : -step;
              handleUpdateGuide(
                activeGuide.id,
                Math.max(
                  0,
                  Math.min(docRef.current.canvasHeight, activeGuide.position + dy)
                )
              );
              return;
            }
          }
        }

        if (selectedId) {
          e.preventDefault();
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
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    commitChange,
    customGuides,
    handleDeleteGuide,
    handleDeleteLayer,
    handleDuplicateLayer,
    handleRedo,
    handleUndo,
    handleUpdateGuide,
    selectedGuideId,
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
        safetyMargin={safetyMargin}
        onSafetyMarginChange={handleSafetyMarginChange}
        showSafetyMargin={showSafetyMargin}
        onToggleSafetyMargin={() => setShowSafetyMargin((v) => !v)}
        showRectCenters={showRectCenters}
        onToggleRectCenters={() => setShowRectCenters((v) => !v)}
        snapEnabled={snapEnabled}
        onToggleSnap={() => setSnapEnabled((v) => !v)}
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        hasVisibleLayers={hasVisibleLayers}
        templatesCount={templates.length}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onFitCanvasToContent={handleFitCanvasToContent}
        onLoadDemo={handleLoadDemo}
        onOpenTemplates={() => setTemplatesOpen(true)}
        onOpenPreview={() => setPreviewOpen(true)}
        onOpenExport={() => setExportOpen(true)}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <LeftSidebar
          layers={doc.layers}
          selectedId={selectedId}
          canvasWidth={doc.canvasWidth}
          canvasHeight={doc.canvasHeight}
          safetyMargin={safetyMargin}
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
          safetyMargin={safetyMargin}
          showSafetyMargin={showSafetyMargin}
          showRectCenters={showRectCenters}
          snapEnabled={snapEnabled}
          loupeAimMode={loupeAimMode}
          customGuides={customGuides}
          selectedGuideId={selectedGuideId}
          showCustomGuides={showCustomGuides}
          onSelectGuide={handleSelectGuide}
          onAddGuide={handleAddGuide}
          onUpdateGuide={handleUpdateGuide}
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
          safetyMargin={safetyMargin}
          hasVisibleLayers={hasVisibleLayers}
          textPresets={textPresets}
          loupeAimMode={loupeAimMode}
          customGuides={customGuides}
          selectedGuideId={selectedGuideId}
          showCustomGuides={showCustomGuides}
          onToggleShowCustomGuides={() => setShowCustomGuides((v) => !v)}
          onAddGuide={handleAddGuide}
          onSelectGuide={handleSelectGuide}
          onUpdateGuide={handleUpdateGuide}
          onDeleteGuide={handleDeleteGuide}
          onClearAllGuides={handleClearAllGuides}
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

      <TemplatesModal
        open={templatesOpen}
        onClose={() => setTemplatesOpen(false)}
        doc={doc}
        templates={templates}
        defaultTemplateId={defaultTemplateId}
        onSaveCurrentAsTemplate={handleSaveCurrentAsTemplate}
        onApplyTemplate={handleApplyTemplate}
        onDeleteTemplate={handleDeleteTemplate}
        onToggleDefaultTemplate={handleToggleDefaultTemplate}
        onExportSingleTemplate={handleExportSingleTemplate}
        onExportAllTemplates={handleExportAllTemplates}
        onImportTemplatesFile={handleImportTemplatesFile}
      />

      <PreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        onOpenExport={() => setExportOpen(true)}
        doc={doc}
      />

      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        doc={doc}
      />
    </div>
  );
}
