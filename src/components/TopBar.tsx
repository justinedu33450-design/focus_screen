import React from 'react';
import {
  Crop,
  Crosshair,
  Download,
  Eye,
  EyeOff,
  LayoutTemplate,
  Magnet,
  Redo2,
  Sparkles,
  Undo2,
} from 'lucide-react';
import {
  MAX_CANVAS_HEIGHT,
  MAX_CANVAS_WIDTH,
  MIN_CANVAS_SIZE,
} from '../types/editor';
import { MarginDropdown } from './MarginDropdown';

interface TopBarProps {
  canvasWidth: number;
  canvasHeight: number;
  onCanvasSizeChange: (width: number, height: number) => void;
  safetyMargin: number;
  onSafetyMarginChange: (margin: number) => void;
  showSafetyMargin: boolean;
  onToggleSafetyMargin: () => void;
  showRectCenters: boolean;
  onToggleRectCenters: () => void;
  snapEnabled: boolean;
  onToggleSnap: () => void;
  canUndo: boolean;
  canRedo: boolean;
  hasVisibleLayers: boolean;
  templatesCount: number;
  onUndo: () => void;
  onRedo: () => void;
  onFitCanvasToContent: (axis: 'both' | 'width' | 'height') => void;
  onLoadDemo: () => void;
  onOpenTemplates: () => void;
  onOpenPreview: () => void;
  onOpenExport: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  canvasWidth,
  canvasHeight,
  onCanvasSizeChange,
  safetyMargin,
  onSafetyMarginChange,
  showSafetyMargin,
  onToggleSafetyMargin,
  showRectCenters,
  onToggleRectCenters,
  snapEnabled,
  onToggleSnap,
  canUndo,
  canRedo,
  hasVisibleLayers,
  templatesCount,
  onUndo,
  onRedo,
  onFitCanvasToContent,
  onLoadDemo,
  onOpenTemplates,
  onOpenPreview,
  onOpenExport,
}) => {
  const handleWidthInput = (raw: string) => {
    const num = parseInt(raw, 10);
    if (Number.isNaN(num)) return;
    const clamped = Math.max(MIN_CANVAS_SIZE, Math.min(MAX_CANVAS_WIDTH, num));
    onCanvasSizeChange(clamped, canvasHeight);
  };

  const handleHeightInput = (raw: string) => {
    const num = parseInt(raw, 10);
    if (Number.isNaN(num)) return;
    const clamped = Math.max(MIN_CANVAS_SIZE, Math.min(MAX_CANVAS_HEIGHT, num));
    onCanvasSizeChange(canvasWidth, clamped);
  };

  return (
    <header className="h-14 bg-white border-b border-slate-200 px-4 flex items-center justify-between gap-4 shrink-0 z-20">
      {/* Brand */}
      <div className="flex items-center gap-3 shrink-0">
        <span className="text-base font-bold tracking-tight text-[#1F3A5F] whitespace-nowrap">
          Atelier Fiches Mobiles
        </span>
      </div>

      {/* Studio toolbar controls */}
      <div className="flex items-center gap-3 overflow-x-auto py-1">
        {/* Undo / Redo */}
        <div className="flex items-center gap-1 border-r border-slate-200 pr-3 shrink-0">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Annuler (Ctrl+Z)"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>Annuler</span>
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Refaire (Ctrl+Y)"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0"
          >
            <Redo2 className="w-3.5 h-3.5" />
            <span>Refaire</span>
          </button>
        </div>

        {/* Canvas dimensions */}
        <div className="flex items-center gap-2 border-r border-slate-200 pr-3 shrink-0">
          <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
            Canevas
          </span>
          <label className="flex items-center gap-1 text-xs text-slate-500">
            <span>L</span>
            <input
              type="number"
              min={MIN_CANVAS_SIZE}
              max={MAX_CANVAS_WIDTH}
              value={canvasWidth}
              onChange={(e) => handleWidthInput(e.target.value)}
              aria-label="Largeur du canevas"
              className="w-16 px-2 py-1 text-xs font-mono-tabular text-slate-900 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-[#1F3A5F]"
            />
          </label>
          <span className="text-xs text-slate-400">×</span>
          <label className="flex items-center gap-1 text-xs text-slate-500">
            <span>H</span>
            <input
              type="number"
              min={MIN_CANVAS_SIZE}
              max={MAX_CANVAS_HEIGHT}
              value={canvasHeight}
              onChange={(e) => handleHeightInput(e.target.value)}
              aria-label="Hauteur du canevas"
              className="w-16 px-2 py-1 text-xs font-mono-tabular text-slate-900 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-[#1F3A5F]"
            />
          </label>
          <span className="text-[11px] text-slate-400 font-mono-tabular whitespace-nowrap">
            max 600×500
          </span>
          <button
            type="button"
            disabled={!hasVisibleLayers}
            onClick={() => onFitCanvasToContent('both')}
            title={`Coller le format aux limites du visuel avec une marge de ${safetyMargin} px`}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-[#1F3A5F] bg-[#1F3A5F]/8 hover:bg-[#1F3A5F]/15 border border-[#1F3A5F]/20 disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0"
          >
            <Crop className="w-3 h-3" />
            <span>Ajuster au visuel</span>
          </button>
        </div>

        {/* Toggles: Safety margin & Snap */}
        <div className="flex items-center gap-1.5 border-r border-slate-200 pr-3 shrink-0">
          <div className="inline-flex items-center gap-1 shrink-0">
            <MarginDropdown
              value={safetyMargin}
              onChange={onSafetyMarginChange}
            />
            <button
              type="button"
              onClick={onToggleSafetyMargin}
              title={
                showSafetyMargin
                  ? 'Masquer le repère de marge sur le canevas'
                  : 'Afficher le repère de marge sur le canevas'
              }
              aria-label={
                showSafetyMargin
                  ? 'Masquer le repère de marge'
                  : 'Afficher le repère de marge'
              }
              className={`p-1.5 rounded-[7px] border transition-colors shrink-0 ${
                showSafetyMargin
                  ? 'bg-[#ECEEF1] border-[#CBD2DC] text-slate-700 hover:bg-[#E4E7EC]'
                  : 'bg-white border-slate-200 text-slate-400 hover:bg-slate-50 hover:text-slate-600'
              }`}
            >
              {showSafetyMargin ? (
                <Eye className="w-3.5 h-3.5" />
              ) : (
                <EyeOff className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleRectCenters}
            title="Afficher les repères de centrage dans les rectangles"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
              showRectCenters
                ? 'bg-[#1F3A5F]/10 border-[#1F3A5F]/30 text-[#1F3A5F]'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span>Centrage rectangles</span>
          </button>

          <button
            type="button"
            onClick={onToggleSnap}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
              snapEnabled
                ? 'bg-[#1F3A5F]/10 border-[#1F3A5F]/30 text-[#1F3A5F]'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Magnet className="w-3.5 h-3.5" />
            <span>Aimantation</span>
          </button>
        </div>

        {/* Templates & Demo buttons */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenTemplates}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-[#1F3A5F] bg-[#1F3A5F]/8 border border-[#1F3A5F]/20 hover:bg-[#1F3A5F]/15 transition-colors whitespace-nowrap shrink-0"
          >
            <LayoutTemplate className="w-3.5 h-3.5" />
            <span>Modèles</span>
            {templatesCount > 0 && (
              <span className="font-mono-tabular text-[10px] font-semibold px-1.5 py-0.2 rounded bg-white text-[#1F3A5F] border border-[#1F3A5F]/20">
                {templatesCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onLoadDemo}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#1F3A5F]" />
            <span>Charger l'exemple</span>
          </button>
        </div>
      </div>

      {/* Primary CTAs */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenPreview}
          title="Afficher le rendu final à taille réelle (1:1)"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 hover:border-slate-300 transition-colors whitespace-nowrap shrink-0"
        >
          <Eye className="w-4 h-4 text-[#1F3A5F]" />
          <span>Prévisualiser</span>
        </button>

        <button
          type="button"
          onClick={onOpenExport}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#1F3A5F] hover:bg-[#162b47] transition-colors whitespace-nowrap shrink-0 shadow-xs"
        >
          <Download className="w-4 h-4" />
          <span>Télécharger en PNG</span>
        </button>
      </div>
    </header>
  );
};
