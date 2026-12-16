import React, { useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bold,
  Crop,
  Crosshair,
  Eye,
  EyeOff,
  ImagePlus,
  Minus,
  Plus,
  RotateCcw,
  Ruler,
  Trash2,
  X,
} from 'lucide-react';
import { BUILTIN_ICONS } from '../data/icons';
import {
  CustomGuide,
  DEFAULT_ACCENT_COLOR,
  EditorLayer,
  FONT_OPTIONS,
  FontId,
  MAX_CANVAS_HEIGHT,
  MAX_CANVAS_WIDTH,
  MIN_CANVAS_SIZE,
  RectangleLayer,
  TextAlign,
} from '../types/editor';
import { isLayerOutOfSafeMargin } from '../utils/bounds';

interface RightInspectorProps {
  layer: EditorLayer | null;
  canvasWidth: number;
  canvasHeight: number;
  safetyMargin: number;
  hasVisibleLayers: boolean;
  textPresets: string[];
  loupeAimMode: boolean;
  customGuides: CustomGuide[];
  selectedGuideId: string | null;
  showCustomGuides: boolean;
  onToggleShowCustomGuides: () => void;
  onAddGuide: (orientation: 'horizontal' | 'vertical', position: number) => void;
  onSelectGuide: (id: string | null) => void;
  onUpdateGuide: (id: string, position: number) => void;
  onDeleteGuide: (id: string) => void;
  onClearAllGuides: () => void;
  onToggleLoupeAimMode: () => void;
  onCanvasSizeChange: (width: number, height: number) => void;
  onFitCanvasToContent: (axis: 'both' | 'width' | 'height') => void;
  onUpdateLayer: (id: string, patch: Partial<EditorLayer>) => void;
  onUploadMainImage: (file: File) => void;
  onUploadRectImage: (layerId: string, file: File) => void;
  onUploadCustomIcon: (layerId: string, file: File) => void;
  onAddTextPreset: (value: string) => void;
  onDeleteTextPreset: (value: string) => void;
}

const COLOR_SWATCHES = [
  DEFAULT_ACCENT_COLOR,
  '#0F172A',
  '#334155',
  '#DC2626',
  '#059669',
  '#FFFFFF',
];

function NumberField({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (val: number) => void;
}) {
  return (
    <label className="block">
      <span className="text-[11px] font-medium text-slate-500 block mb-1">
        {label}
      </span>
      <input
        type="number"
        value={Number.isFinite(value) ? value : 0}
        min={min}
        max={max}
        step={step}
        onChange={(e) => {
          const parsed = parseFloat(e.target.value);
          if (Number.isNaN(parsed)) return;
          let next = parsed;
          if (min !== undefined) next = Math.max(min, next);
          if (max !== undefined) next = Math.min(max, next);
          onChange(next);
        }}
        className="w-full px-2.5 py-1.5 text-xs font-mono-tabular text-slate-900 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-[#1F3A5F]"
      />
    </label>
  );
}

function ColorField({
  label,
  value,
  allowTransparent,
  onChange,
}: {
  label: string;
  value: string;
  allowTransparent?: boolean;
  onChange: (val: string) => void;
}) {
  const isTransparent = value === 'transparent';
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium text-slate-500">{label}</span>
        {allowTransparent && (
          <button
            type="button"
            onClick={() => onChange(isTransparent ? '#FFFFFF' : 'transparent')}
            className={`text-[11px] font-medium px-1.5 py-0.5 rounded border ${
              isTransparent
                ? 'bg-[#1F3A5F]/10 border-[#1F3A5F]/30 text-[#1F3A5F]'
                : 'bg-white border-slate-200 text-slate-600'
            }`}
          >
            Transparent
          </button>
        )}
      </div>
      {!isTransparent && (
        <div className="flex items-center gap-2">
          <input
            type="color"
            value={value.startsWith('#') ? value : '#1F3A5F'}
            onChange={(e) => onChange(e.target.value)}
            className="w-8 h-8 rounded border border-slate-200 cursor-pointer bg-white p-0.5 shrink-0"
          />
          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="flex-1 px-2.5 py-1.5 text-xs font-mono-tabular uppercase bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-[#1F3A5F]"
          />
        </div>
      )}
      <div className="flex items-center gap-1.5 pt-0.5">
        {COLOR_SWATCHES.map((hex) => (
          <button
            key={hex}
            type="button"
            onClick={() => onChange(hex)}
            title={hex}
            style={{ backgroundColor: hex }}
            className={`w-5 h-5 rounded border transition-transform hover:scale-110 ${
              value.toUpperCase() === hex.toUpperCase()
                ? 'border-blue-600 ring-1 ring-blue-600'
                : 'border-slate-300'
            }`}
          />
        ))}
      </div>
    </div>
  );
}

function GuidesPanel({
  canvasWidth,
  canvasHeight,
  customGuides,
  selectedGuideId,
  showCustomGuides,
  onToggleShowCustomGuides,
  onAddGuide,
  onSelectGuide,
  onUpdateGuide,
  onDeleteGuide,
  onClearAllGuides,
}: {
  canvasWidth: number;
  canvasHeight: number;
  customGuides: CustomGuide[];
  selectedGuideId: string | null;
  showCustomGuides: boolean;
  onToggleShowCustomGuides: () => void;
  onAddGuide: (orientation: 'horizontal' | 'vertical', position: number) => void;
  onSelectGuide: (id: string | null) => void;
  onUpdateGuide: (id: string, position: number) => void;
  onDeleteGuide: (id: string) => void;
  onClearAllGuides: () => void;
}) {
  const [orientation, setOrientation] = useState<'horizontal' | 'vertical'>(
    'horizontal'
  );
  const [positionInput, setPositionInput] = useState<string>(() =>
    String(Math.round(canvasHeight / 2))
  );

  const maxLimit = orientation === 'horizontal' ? canvasHeight : canvasWidth;

  const handleOrientationChange = (next: 'horizontal' | 'vertical') => {
    setOrientation(next);
    const nextMid =
      next === 'horizontal'
        ? Math.round(canvasHeight / 2)
        : Math.round(canvasWidth / 2);
    setPositionInput(String(nextMid));
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(positionInput.trim(), 10);
    if (Number.isNaN(parsed)) return;
    const clamped = Math.max(0, Math.min(maxLimit, Math.round(parsed)));
    onAddGuide(orientation, clamped);
  };

  return (
    <div className="p-3.5 border-b border-slate-200 bg-slate-50/70 space-y-2.5 shrink-0">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Ruler className="w-3.5 h-3.5 text-[#1F3A5F]" />
          <h2 className="text-xs font-bold text-slate-800 tracking-wide">
            Repères
          </h2>
          {customGuides.length > 0 && (
            <span className="font-mono-tabular text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
              {customGuides.length}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleShowCustomGuides}
            title={
              showCustomGuides
                ? 'Masquer tous les repères'
                : 'Afficher tous les repères'
            }
            aria-label={
              showCustomGuides
                ? 'Masquer tous les repères'
                : 'Afficher tous les repères'
            }
            className={`p-1.5 rounded-md border transition-colors ${
              showCustomGuides
                ? 'bg-white border-slate-200 text-[#1F3A5F] hover:bg-slate-100'
                : 'bg-slate-200/80 border-slate-300 text-slate-500 hover:bg-slate-200'
            }`}
          >
            {showCustomGuides ? (
              <Eye className="w-3.5 h-3.5" />
            ) : (
              <EyeOff className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            disabled={customGuides.length === 0}
            onClick={onClearAllGuides}
            title="Effacer tous les repères"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-slate-600 bg-white border border-slate-200 hover:text-red-600 hover:border-red-200 hover:bg-red-50 disabled:opacity-35 disabled:pointer-events-none transition-colors"
          >
            <Trash2 className="w-3 h-3" />
            <span>Tout effacer</span>
          </button>
        </div>
      </div>

      {/* Add guide form */}
      <form onSubmit={handleCreate} className="space-y-2">
        <div className="grid grid-cols-2 gap-1 p-0.5 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => handleOrientationChange('horizontal')}
            className={`inline-flex items-center justify-center gap-1.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
              orientation === 'horizontal'
                ? 'bg-white text-[#1F3A5F] shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Minus className="w-3 h-3" />
            <span>Horizontal</span>
          </button>
          <button
            type="button"
            onClick={() => handleOrientationChange('vertical')}
            className={`inline-flex items-center justify-center gap-1.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
              orientation === 'vertical'
                ? 'bg-white text-[#1F3A5F] shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span className="inline-block w-px h-3 bg-current" />
            <span>Vertical</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] font-mono-tabular font-semibold text-slate-400">
              {orientation === 'horizontal' ? 'Y' : 'X'}
            </span>
            <input
              type="number"
              min={0}
              max={maxLimit}
              step={1}
              value={positionInput}
              onChange={(e) => setPositionInput(e.target.value)}
              aria-label={
                orientation === 'horizontal'
                  ? 'Position Y du repère en px'
                  : 'Position X du repère en px'
              }
              className="w-full pl-6 pr-7 py-1.5 text-xs font-mono-tabular text-slate-900 bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#1F3A5F]"
            />
            <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">
              px
            </span>
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold text-white bg-[#1F3A5F] hover:bg-[#162b47] transition-colors shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Placer</span>
          </button>
        </div>
      </form>

      {/* Active guides list */}
      {customGuides.length > 0 && (
        <div className="space-y-1.5 pt-0.5">
          <div
            className={`max-h-28 overflow-y-auto studio-scroll space-y-1 pr-0.5 transition-opacity ${
              showCustomGuides ? '' : 'opacity-60'
            }`}
          >
            {customGuides.map((guide) => {
              const isSelected = guide.id === selectedGuideId;
              const guideMax =
                guide.orientation === 'horizontal' ? canvasHeight : canvasWidth;

              return (
                <div
                  key={guide.id}
                  onClick={() => onSelectGuide(guide.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectGuide(guide.id);
                    }
                  }}
                  className={`flex items-center justify-between gap-2 px-2 py-1 rounded-md border text-xs cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#1F3A5F]/10 border-[#1F3A5F]/45 text-[#1F3A5F]'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`inline-flex items-center justify-center w-4 h-4 rounded text-[10px] font-bold shrink-0 ${
                        isSelected
                          ? 'bg-[#1F3A5F] text-white'
                          : 'bg-sky-50 text-sky-700 border border-sky-200'
                      }`}
                    >
                      {guide.orientation === 'horizontal' ? 'H' : 'V'}
                    </span>
                    <span className="text-[11px] font-medium text-slate-500">
                      {guide.orientation === 'horizontal' ? 'Y =' : 'X ='}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={guideMax}
                      value={guide.position}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectGuide(guide.id);
                      }}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        if (Number.isNaN(val)) return;
                        onUpdateGuide(
                          guide.id,
                          Math.max(0, Math.min(guideMax, Math.round(val)))
                        );
                      }}
                      aria-label={`Position du repère ${
                        guide.orientation === 'horizontal' ? 'horizontal' : 'vertical'
                      }`}
                      className="w-14 px-1.5 py-0.5 text-xs font-mono-tabular text-slate-900 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-[#1F3A5F]"
                    />
                    <span className="text-[10px] text-slate-400">px</span>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteGuide(guide.id);
                    }}
                    title="Supprimer ce repère"
                    aria-label="Supprimer ce repère"
                    className="p-0.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>

          {selectedGuideId && (
            <p className="text-[10px] text-[#1F3A5F] font-medium">
              Repère sélectionné · Touche Suppr pour supprimer · Flèches pour ajuster
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export const RightInspector: React.FC<RightInspectorProps> = ({
  layer,
  canvasWidth,
  canvasHeight,
  safetyMargin,
  hasVisibleLayers,
  textPresets,
  loupeAimMode,
  customGuides,
  selectedGuideId,
  showCustomGuides,
  onToggleShowCustomGuides,
  onAddGuide,
  onSelectGuide,
  onUpdateGuide,
  onDeleteGuide,
  onClearAllGuides,
  onToggleLoupeAimMode,
  onCanvasSizeChange,
  onFitCanvasToContent,
  onUpdateLayer,
  onUploadMainImage,
  onUploadRectImage,
  onUploadCustomIcon,
  onAddTextPreset,
  onDeleteTextPreset,
}) => {
  const mainImgInputRef = useRef<HTMLInputElement>(null);
  const rectImgInputRef = useRef<HTMLInputElement>(null);
  const customIconInputRef = useRef<HTMLInputElement>(null);
  const [newPresetInput, setNewPresetInput] = useState('');

  const guidesPanel = (
    <GuidesPanel
      canvasWidth={canvasWidth}
      canvasHeight={canvasHeight}
      customGuides={customGuides}
      selectedGuideId={selectedGuideId}
      showCustomGuides={showCustomGuides}
      onToggleShowCustomGuides={onToggleShowCustomGuides}
      onAddGuide={onAddGuide}
      onSelectGuide={onSelectGuide}
      onUpdateGuide={onUpdateGuide}
      onDeleteGuide={onDeleteGuide}
      onClearAllGuides={onClearAllGuides}
    />
  );

  if (!layer) {
    return (
      <aside className="w-[320px] bg-white border-l border-slate-200 flex flex-col shrink-0 overflow-hidden">
        {guidesPanel}

        <div className="flex-1 overflow-y-auto studio-scroll p-4 flex flex-col justify-between">
          <div className="space-y-5">
            <div>
              <h2 className="text-xs font-semibold text-slate-500 tracking-wide">
                Propriétés du canevas
              </h2>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                Sélectionnez un élément sur le canevas ou ajustez automatiquement le format autour du visuel.
              </p>
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-3">
              <h3 className="text-xs font-semibold text-slate-700">
                Dimensions (max 600 × 500 px)
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                <NumberField
                  label="Largeur (px)"
                  value={canvasWidth}
                  min={MIN_CANVAS_SIZE}
                  max={MAX_CANVAS_WIDTH}
                  onChange={(w) =>
                    onCanvasSizeChange(Math.round(w), canvasHeight)
                  }
                />
                <NumberField
                  label="Hauteur (px)"
                  value={canvasHeight}
                  min={MIN_CANVAS_SIZE}
                  max={MAX_CANVAS_HEIGHT}
                  onChange={(h) =>
                    onCanvasSizeChange(canvasWidth, Math.round(h))
                  }
                />
              </div>

              <div className="space-y-1.5 pt-1">
                <button
                  type="button"
                  disabled={!hasVisibleLayers}
                  onClick={() => onFitCanvasToContent('both')}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-white bg-[#1F3A5F] hover:bg-[#162b47] disabled:opacity-35 disabled:pointer-events-none transition-colors"
                >
                  <Crop className="w-3.5 h-3.5" />
                  <span>Ajuster au visuel (marge {safetyMargin} px)</span>
                </button>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    disabled={!hasVisibleLayers}
                    onClick={() => onFitCanvasToContent('width')}
                    className="px-2.5 py-1.5 rounded-md text-[11px] font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 disabled:opacity-35 disabled:pointer-events-none transition-colors"
                  >
                    Ajuster largeur
                  </button>
                  <button
                    type="button"
                    disabled={!hasVisibleLayers}
                    onClick={() => onFitCanvasToContent('height')}
                    className="px-2.5 py-1.5 rounded-md text-[11px] font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 disabled:opacity-35 disabled:pointer-events-none transition-colors"
                  >
                    Ajuster hauteur
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-2">
              <h3 className="text-xs font-semibold text-slate-700">
                Raccourcis clavier
              </h3>
              <ul className="space-y-1.5 text-xs text-slate-600">
                <li className="flex justify-between">
                  <span>Déplacer de 1 px</span>
                  <span className="font-mono-tabular text-slate-800">Flèches</span>
                </li>
                <li className="flex justify-between">
                  <span>Déplacer de 10 px</span>
                  <span className="font-mono-tabular text-slate-800">Maj + Flèches</span>
                </li>
                <li className="flex justify-between">
                  <span>Annuler / Refaire</span>
                  <span className="font-mono-tabular text-slate-800">Ctrl+Z / Ctrl+Y</span>
                </li>
                <li className="flex justify-between">
                  <span>Dupliquer</span>
                  <span className="font-mono-tabular text-slate-800">Ctrl+D</span>
                </li>
                <li className="flex justify-between">
                  <span>Supprimer</span>
                  <span className="font-mono-tabular text-slate-800">Suppr</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-slate-100 text-[11px] text-slate-500">
            Zone utile avec marge de sécurité :{' '}
            <span className="font-mono-tabular font-semibold text-slate-700">
              {Math.max(0, canvasWidth - safetyMargin * 2)} ×{' '}
              {Math.max(0, canvasHeight - safetyMargin * 2)} px
            </span>
          </div>
        </div>
      </aside>
    );
  }

  const outOfBounds = isLayerOutOfSafeMargin(
    layer,
    canvasWidth,
    canvasHeight,
    safetyMargin
  );

  return (
    <aside className="w-[320px] bg-white border-l border-slate-200 flex flex-col shrink-0 overflow-hidden">
      {guidesPanel}

      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-200 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <input
            type="text"
            value={layer.name}
            onChange={(e) => onUpdateLayer(layer.id, { name: e.target.value })}
            aria-label="Nom du calque"
            className="flex-1 text-xs font-semibold text-slate-900 bg-transparent border-b border-transparent hover:border-slate-200 focus:border-[#1F3A5F] focus:outline-none py-0.5"
          />
        </div>

        {outOfBounds && (
          <div className="text-[11px] text-red-700 bg-red-50 border border-red-200 rounded-md px-2.5 py-1.5">
            Cet élément dépasse la marge de sécurité de {safetyMargin} px.
          </div>
        )}
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-5">
        {/* MAIN IMAGE INSPECTOR */}
        {layer.type === 'main-image' && (
          <>
            <div className="space-y-2">
              <input
                ref={mainImgInputRef}
                type="file"
                accept="image/png,image/webp,image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadMainImage(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => mainImgInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
              >
                <ImagePlus className="w-3.5 h-3.5 text-[#1F3A5F]" />
                <span>Remplacer l'image PNG</span>
              </button>
              <p className="text-[11px] text-slate-500 font-mono-tabular">
                Source : {layer.naturalWidth} × {layer.naturalHeight} px · Proportions verrouillées
              </p>
            </div>

            <div className="space-y-3 pt-3 border-t border-slate-100">
              <h3 className="text-xs font-semibold text-slate-700">
                Position & Dimensions
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                <NumberField
                  label="X (px)"
                  value={layer.x}
                  onChange={(x) => onUpdateLayer(layer.id, { x: Math.round(x) })}
                />
                <NumberField
                  label="Y (px)"
                  value={layer.y}
                  onChange={(y) => onUpdateLayer(layer.id, { y: Math.round(y) })}
                />
                <NumberField
                  label="Largeur (px)"
                  value={layer.width}
                  min={20}
                  onChange={(w) => {
                    const ratio =
                      layer.naturalWidth > 0 && layer.naturalHeight > 0
                        ? layer.naturalWidth / layer.naturalHeight
                        : layer.width / layer.height;
                    onUpdateLayer(layer.id, {
                      width: Math.round(w),
                      height: Math.max(20, Math.round(w / ratio)),
                    });
                  }}
                />
                <NumberField
                  label="Hauteur (px)"
                  value={layer.height}
                  min={20}
                  onChange={(h) => {
                    const ratio =
                      layer.naturalWidth > 0 && layer.naturalHeight > 0
                        ? layer.naturalWidth / layer.naturalHeight
                        : layer.width / layer.height;
                    onUpdateLayer(layer.id, {
                      height: Math.round(h),
                      width: Math.max(20, Math.round(h * ratio)),
                    });
                  }}
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  const maxH = canvasHeight - 40;
                  const maxW = canvasWidth - 40;
                  const scale = Math.min(
                    maxW / layer.naturalWidth,
                    maxH / layer.naturalHeight,
                    1
                  );
                  const w = Math.round(layer.naturalWidth * scale);
                  const h = Math.round(layer.naturalHeight * scale);
                  onUpdateLayer(layer.id, {
                    width: w,
                    height: h,
                    x: Math.round((canvasWidth - w) / 2),
                    y: Math.round((canvasHeight - h) / 2),
                  });
                }}
                className="w-full py-1.5 text-xs font-medium text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors"
              >
                Centrer et ajuster au canevas
              </button>
            </div>
          </>
        )}

        {/* RECTANGLE (LOUPE / IMAGE) INSPECTOR */}
        {layer.type === 'rectangle' && (
          <>
            {/* Mode Switch */}
            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-700 block">
                Contenu du rectangle
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateLayer(layer.id, { mode: 'loupe' } as Partial<RectangleLayer>)
                  }
                  className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
                    layer.mode === 'loupe'
                      ? 'bg-white text-[#1F3A5F] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Loupe
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateLayer(layer.id, { mode: 'image' } as Partial<RectangleLayer>)
                  }
                  className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
                    layer.mode === 'image'
                      ? 'bg-white text-[#1F3A5F] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Image
                </button>
              </div>
            </div>

            {/* Loupe controls */}
            {layer.mode === 'loupe' && (
              <div className="space-y-3 pt-3 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    Réglages de la loupe
                  </span>
                  <span className="text-xs font-mono-tabular font-semibold text-[#1F3A5F]">
                    ×{layer.loupeZoom.toFixed(1)}
                  </span>
                </div>

                <input
                  type="range"
                  min={1}
                  max={6}
                  step={0.1}
                  value={layer.loupeZoom}
                  onChange={(e) =>
                    onUpdateLayer(layer.id, {
                      loupeZoom: parseFloat(e.target.value),
                    })
                  }
                  className="w-full accent-[#1F3A5F]"
                />

                <div className="grid grid-cols-2 gap-2.5">
                  <NumberField
                    label="Point visé X (px)"
                    value={layer.loupeOffsetX}
                    onChange={(v) =>
                      onUpdateLayer(layer.id, { loupeOffsetX: Math.round(v) })
                    }
                  />
                  <NumberField
                    label="Point visé Y (px)"
                    value={layer.loupeOffsetY}
                    onChange={(v) =>
                      onUpdateLayer(layer.id, { loupeOffsetY: Math.round(v) })
                    }
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onToggleLoupeAimMode}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                      loupeAimMode
                        ? 'bg-[#1F3A5F] border-[#1F3A5F] text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    <span>
                      {loupeAimMode ? 'Visée active' : 'Déplacer la visée'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateLayer(layer.id, {
                        loupeOffsetX: 0,
                        loupeOffsetY: 0,
                      })
                    }
                    title="Recentrer sur le cadre"
                    className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 leading-snug">
                  Astuce : déplacez directement la cible bleue sur le téléphone ou maintenez Alt + glisser dans le cadre.
                </p>
              </div>
            )}

            {/* Custom Image controls */}
            {layer.mode === 'image' && (
              <div className="space-y-3 pt-3 border-t border-slate-100">
                <input
                  ref={rectImgInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onUploadRectImage(layer.id, file);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => rectImgInputRef.current?.click()}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-dashed border-[#1F3A5F]/40 bg-[#1F3A5F]/5 hover:bg-[#1F3A5F]/10 text-[#1F3A5F] text-xs font-semibold transition-colors"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>
                    {layer.customImageSrc
                      ? "Changer l'image (PNG/JPG)"
                      : 'Importer une image (PNG/JPG)'}
                  </span>
                </button>

                {layer.customImageSrc && (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-600">
                        Zoom recadrage
                      </span>
                      <span className="text-xs font-mono-tabular font-semibold text-[#1F3A5F]">
                        ×{layer.customImageZoom.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={5}
                      step={0.05}
                      value={layer.customImageZoom}
                      onChange={(e) =>
                        onUpdateLayer(layer.id, {
                          customImageZoom: parseFloat(e.target.value),
                        })
                      }
                      className="w-full accent-[#1F3A5F]"
                    />
                    <div className="grid grid-cols-2 gap-2.5">
                      <NumberField
                        label="Décalage X (px)"
                        value={layer.customImageOffsetX}
                        onChange={(v) =>
                          onUpdateLayer(layer.id, {
                            customImageOffsetX: Math.round(v),
                          })
                        }
                      />
                      <NumberField
                        label="Décalage Y (px)"
                        value={layer.customImageOffsetY}
                        onChange={(v) =>
                          onUpdateLayer(layer.id, {
                            customImageOffsetY: Math.round(v),
                          })
                        }
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateLayer(layer.id, {
                          customImageZoom: 1,
                          customImageOffsetX: 0,
                          customImageOffsetY: 0,
                        })
                      }
                      className="w-full py-1.5 text-xs font-medium text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md"
                    >
                      Réinitialiser le recadrage
                    </button>
                  </>
                )}
              </div>
            )}

            {/* Geometry */}
            <div className="space-y-3 pt-3 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-700">
                  Position & Dimensions
                </h3>
                {(layer.width !== 140 || layer.height !== 140) && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateLayer(layer.id, { width: 140, height: 140 })
                    }
                    className="text-[11px] font-medium text-[#1F3A5F] hover:underline"
                  >
                    Carré 140 × 140
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <NumberField
                  label="X (px)"
                  value={layer.x}
                  onChange={(x) => onUpdateLayer(layer.id, { x: Math.round(x) })}
                />
                <NumberField
                  label="Y (px)"
                  value={layer.y}
                  onChange={(y) => onUpdateLayer(layer.id, { y: Math.round(y) })}
                />
                <NumberField
                  label="Largeur (px)"
                  value={layer.width}
                  min={16}
                  onChange={(w) =>
                    onUpdateLayer(layer.id, { width: Math.round(w) })
                  }
                />
                <NumberField
                  label="Hauteur (px)"
                  value={layer.height}
                  min={16}
                  onChange={(h) =>
                    onUpdateLayer(layer.id, { height: Math.round(h) })
                  }
                />
              </div>
              <NumberField
                label="Rayon des coins (px)"
                value={layer.radius}
                min={0}
                max={100}
                onChange={(r) =>
                  onUpdateLayer(layer.id, { radius: Math.round(r) })
                }
              />
            </div>

            {/* Styling */}
            <div className="space-y-3 pt-3 border-t border-slate-100">
              <h3 className="text-xs font-semibold text-slate-700">Style</h3>
              <ColorField
                label="Couleur de bordure"
                value={layer.borderColor}
                onChange={(c) => onUpdateLayer(layer.id, { borderColor: c })}
              />
              <NumberField
                label="Épaisseur bordure (px)"
                value={layer.borderWidth}
                min={0}
                max={16}
                onChange={(bw) =>
                  onUpdateLayer(layer.id, { borderWidth: Math.round(bw) })
                }
              />
              <div className="space-y-1.5">
                <span className="text-[11px] font-medium text-slate-500 block">
                  Position de la bordure
                </span>
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                  {(
                    [
                      { id: 'inside', label: 'Interne' },
                      { id: 'center', label: 'Centrée' },
                      { id: 'outside', label: 'Extérieure' },
                    ] as const
                  ).map((opt) => {
                    const active = (layer.borderPosition ?? 'center') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          onUpdateLayer(layer.id, { borderPosition: opt.id })
                        }
                        className={`py-1.5 text-[11px] font-semibold rounded-md transition-colors ${
                          active
                            ? 'bg-white text-[#1F3A5F] shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <ColorField
                label="Couleur de fond"
                value={layer.backgroundColor}
                allowTransparent
                onChange={(c) => onUpdateLayer(layer.id, { backgroundColor: c })}
              />
              <label className="flex items-center justify-between pt-1 cursor-pointer">
                <span className="text-xs font-medium text-slate-700">
                  Ombre légère
                </span>
                <input
                  type="checkbox"
                  checked={layer.shadow}
                  onChange={(e) =>
                    onUpdateLayer(layer.id, { shadow: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#1F3A5F] rounded"
                />
              </label>
            </div>
          </>
        )}

        {/* ARROW INSPECTOR */}
        {layer.type === 'arrow' && (
          <>
            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-700 block">
                Orientation rapide
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { label: 'Haut', deg: 270, Icon: ArrowUp },
                  { label: 'Bas', deg: 90, Icon: ArrowDown },
                  { label: 'Gauche', deg: 180, Icon: ArrowLeft },
                  { label: 'Droite', deg: 0, Icon: ArrowRight },
                ].map(({ label, deg, Icon }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => onUpdateLayer(layer.id, { rotation: deg })}
                    className={`flex flex-col items-center gap-1 py-2 rounded-lg border text-[11px] font-medium transition-colors ${
                      layer.rotation === deg
                        ? 'bg-[#1F3A5F] border-[#1F3A5F] text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600">
                  Rotation (°)
                </span>
                <span className="text-xs font-mono-tabular font-semibold text-[#1F3A5F]">
                  {layer.rotation}°
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={359}
                value={layer.rotation}
                onChange={(e) =>
                  onUpdateLayer(layer.id, {
                    rotation: parseInt(e.target.value, 10),
                  })
                }
                className="w-full accent-[#1F3A5F]"
              />
              <NumberField
                label="Angle exact (°)"
                value={layer.rotation}
                min={0}
                max={360}
                onChange={(r) =>
                  onUpdateLayer(layer.id, {
                    rotation: ((Math.round(r) % 360) + 360) % 360,
                  })
                }
              />
            </div>

            <div className="space-y-3 pt-3 border-t border-slate-100">
              <NumberField
                label="Taille (px)"
                value={layer.size}
                min={8}
                max={140}
                onChange={(s) =>
                  onUpdateLayer(layer.id, { size: Math.round(s) })
                }
              />
              <ColorField
                label="Couleur"
                value={layer.color}
                onChange={(c) => onUpdateLayer(layer.id, { color: c })}
              />
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-100">
              <h3 className="text-xs font-semibold text-slate-700">Position</h3>
              <div className="grid grid-cols-2 gap-2.5">
                <NumberField
                  label="X (px)"
                  value={layer.x}
                  onChange={(x) => onUpdateLayer(layer.id, { x: Math.round(x) })}
                />
                <NumberField
                  label="Y (px)"
                  value={layer.y}
                  onChange={(y) => onUpdateLayer(layer.id, { y: Math.round(y) })}
                />
              </div>
            </div>
          </>
        )}

        {/* ICON INSPECTOR */}
        {layer.type === 'icon' && (
          <>
            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-700 block">
                Bibliothèque d'icônes
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {BUILTIN_ICONS.map((ic) => {
                  const active =
                    layer.source === 'builtin' && layer.builtinId === ic.id;
                  return (
                    <button
                      key={ic.id}
                      type="button"
                      title={ic.label}
                      onClick={() =>
                        onUpdateLayer(layer.id, {
                          source: 'builtin',
                          builtinId: ic.id,
                          name: `Icône ${ic.label}`,
                        })
                      }
                      className={`p-2 rounded-lg border flex items-center justify-center transition-colors ${
                        active
                          ? 'bg-[#1F3A5F]/10 border-[#1F3A5F] text-[#1F3A5F]'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <svg
                        viewBox="0 0 100 100"
                        className="w-6 h-6"
                        dangerouslySetInnerHTML={{ __html: ic.svgContent }}
                      />
                    </button>
                  );
                })}
              </div>

              <input
                ref={customIconInputRef}
                type="file"
                accept="image/png,image/svg+xml,image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadCustomIcon(layer.id, file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => customIconInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-dashed border-slate-300 hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors"
              >
                <ImagePlus className="w-3.5 h-3.5 text-[#1F3A5F]" />
                <span>Importer une icône perso (PNG/SVG)</span>
              </button>
            </div>

            {layer.source === 'builtin' && (
              <div className="pt-3 border-t border-slate-100">
                <ColorField
                  label="Couleur de l'icône"
                  value={layer.color}
                  onChange={(c) => onUpdateLayer(layer.id, { color: c })}
                />
              </div>
            )}

            <div className="space-y-3 pt-3 border-t border-slate-100">
              <h3 className="text-xs font-semibold text-slate-700">
                Position, Taille & Rotation
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                <NumberField
                  label="X (px)"
                  value={layer.x}
                  onChange={(x) => onUpdateLayer(layer.id, { x: Math.round(x) })}
                />
                <NumberField
                  label="Y (px)"
                  value={layer.y}
                  onChange={(y) => onUpdateLayer(layer.id, { y: Math.round(y) })}
                />
                <NumberField
                  label="Largeur (px)"
                  value={layer.width}
                  min={10}
                  onChange={(w) =>
                    onUpdateLayer(layer.id, { width: Math.round(w) })
                  }
                />
                <NumberField
                  label="Hauteur (px)"
                  value={layer.height}
                  min={10}
                  onChange={(h) =>
                    onUpdateLayer(layer.id, { height: Math.round(h) })
                  }
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] font-medium text-slate-500">
                    Rotation (°)
                  </span>
                  <span className="text-xs font-mono-tabular font-semibold text-[#1F3A5F]">
                    {layer.rotation}°
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={359}
                  value={layer.rotation}
                  onChange={(e) =>
                    onUpdateLayer(layer.id, {
                      rotation: parseInt(e.target.value, 10),
                    })
                  }
                  className="w-full accent-[#1F3A5F]"
                />
              </div>
            </div>
          </>
        )}

        {/* TEXT INSPECTOR */}
        {layer.type === 'text' && (
          <>
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => onUpdateLayer(layer.id, { mode: 'preset' })}
                  className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
                    layer.mode === 'preset'
                      ? 'bg-white text-[#1F3A5F] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Prédéfini
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateLayer(layer.id, { mode: 'free' })}
                  className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
                    layer.mode === 'free'
                      ? 'bg-white text-[#1F3A5F] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Texte libre
                </button>
              </div>

              {layer.mode === 'preset' && (
                <div className="space-y-2">
                  <label className="block">
                    <span className="text-[11px] font-medium text-slate-500 block mb-1">
                      Libellés prédéfinis
                    </span>
                    <div className="flex items-center gap-1.5">
                      <select
                        value={
                          textPresets.includes(layer.text) ? layer.text : ''
                        }
                        onChange={(e) => {
                          if (!e.target.value) return;
                          onUpdateLayer(layer.id, {
                            text: e.target.value,
                            name: e.target.value,
                          });
                        }}
                        className="flex-1 px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-[#1F3A5F]"
                      >
                        <option value="" disabled>
                          Choisir un libellé...
                        </option>
                        {textPresets.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                      {textPresets.includes(layer.text) && (
                        <button
                          type="button"
                          onClick={() => onDeleteTextPreset(layer.text)}
                          title="Retirer de la liste"
                          className="p-1.5 rounded-md border border-slate-200 text-slate-500 hover:text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </label>

                  {/* Add custom entry to preset list */}
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      placeholder="Ajouter à la liste..."
                      value={newPresetInput}
                      onChange={(e) => setNewPresetInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && newPresetInput.trim()) {
                          onAddTextPreset(newPresetInput.trim());
                          onUpdateLayer(layer.id, {
                            text: newPresetInput.trim(),
                            name: newPresetInput.trim(),
                          });
                          setNewPresetInput('');
                        }
                      }}
                      className="flex-1 px-2.5 py-1 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#1F3A5F]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newPresetInput.trim()) return;
                        onAddTextPreset(newPresetInput.trim());
                        onUpdateLayer(layer.id, {
                          text: newPresetInput.trim(),
                          name: newPresetInput.trim(),
                        });
                        setNewPresetInput('');
                      }}
                      title="Ajouter à la liste"
                      className="p-1.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              <label className="block">
                <span className="text-[11px] font-medium text-slate-500 block mb-1">
                  Texte affiché (Entrée pour retour à la ligne)
                </span>
                <textarea
                  rows={2}
                  value={layer.text}
                  onChange={(e) =>
                    onUpdateLayer(layer.id, {
                      text: e.target.value,
                      name: e.target.value.split('\n')[0] || 'Texte',
                    })
                  }
                  className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-[#1F3A5F]"
                />
              </label>
            </div>

            <div className="space-y-3 pt-3 border-t border-slate-100">
              <h3 className="text-xs font-semibold text-slate-700">
                Typographie
              </h3>

              <label className="block">
                <span className="text-[11px] font-medium text-slate-500 block mb-1">
                  Police sans-serif
                </span>
                <select
                  value={layer.fontFamily}
                  onChange={(e) =>
                    onUpdateLayer(layer.id, {
                      fontFamily: e.target.value as FontId,
                    })
                  }
                  className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-[#1F3A5F]"
                >
                  {FONT_OPTIONS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-2.5 items-end">
                <NumberField
                  label="Taille (px)"
                  value={layer.fontSize}
                  min={8}
                  max={72}
                  onChange={(fs) =>
                    onUpdateLayer(layer.id, { fontSize: Math.round(fs) })
                  }
                />

                <button
                  type="button"
                  onClick={() => onUpdateLayer(layer.id, { bold: !layer.bold })}
                  className={`h-[30px] inline-flex items-center justify-center gap-1.5 rounded-md border text-xs font-semibold transition-colors ${
                    layer.bold
                      ? 'bg-[#1F3A5F] border-[#1F3A5F] text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Bold className="w-3.5 h-3.5" />
                  <span>Gras</span>
                </button>
              </div>

              <div>
                <span className="text-[11px] font-medium text-slate-500 block mb-1">
                  Alignement
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'left', label: 'Gauche', Icon: AlignLeft },
                      { id: 'center', label: 'Centré', Icon: AlignCenter },
                      { id: 'right', label: 'Droite', Icon: AlignRight },
                    ] as { id: TextAlign; label: string; Icon: typeof AlignLeft }[]
                  ).map(({ id, label, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onUpdateLayer(layer.id, { align: id })}
                      className={`py-1.5 rounded-md border flex items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                        layer.align === id
                          ? 'bg-[#1F3A5F]/10 border-[#1F3A5F] text-[#1F3A5F]'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <ColorField
                label="Couleur du texte"
                value={layer.color}
                onChange={(c) => onUpdateLayer(layer.id, { color: c })}
              />
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-100">
              <h3 className="text-xs font-semibold text-slate-700">Position</h3>
              <div className="grid grid-cols-2 gap-2.5">
                <NumberField
                  label="X (px)"
                  value={layer.x}
                  onChange={(x) => onUpdateLayer(layer.id, { x: Math.round(x) })}
                />
                <NumberField
                  label="Y (px)"
                  value={layer.y}
                  onChange={(y) => onUpdateLayer(layer.id, { y: Math.round(y) })}
                />
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
