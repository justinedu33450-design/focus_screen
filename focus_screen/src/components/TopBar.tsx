import React from 'react';
import {
  Crop,
  Crosshair,
  Download,
  Magnet,
  Redo2,
  Scan,
  Sparkles,
  Undo2,
} from 'lucide-react';
import {
  MAX_CANVAS_HEIGHT,
  MAX_CANVAS_WIDTH,
  MIN_CANVAS_SIZE,
} from '../types/editor';

interface TopBarProps {
  canvasWidth: number;
  canvasHeight: number;
  onCanvasSizeChange: (width: number, height: number) => void;
  showSafetyMargin: boolean;
  onToggleSafetyMargin: () => void;
  showRectCenters: boolean;
  onToggleRectCenters: () => void;
  snapEnabled: boolean;
  onToggleSnap: () => void;
  canUndo: boolean;
  canRedo: boolean;
  hasVisibleLayers: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onFitCanvasToContent: (axis: 'both' | 'width' | 'height') => void;
  onLoadDemo: () => void;
  onOpenExport: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  canvasWidth,
  canvasHeight,
  onCanvasSizeChange,
  showSafetyMargin,
  onToggleSafetyMargin,
  showRectCenters,
  onToggleRectCenters,
  snapEnabled,
  onToggleSnap,
  canUndo,
  canRedo,
  hasVisibleLayers,
  onUndo,
  onRedo,
  onFitCanvasToContent,
  onLoadDemo,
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
            max 600×490
          </span>
          <button
            type="button"
            disabled={!hasVisibleLayers}
            onClick={() => onFitCanvasToContent('both')}
            title="Coller le format aux limites du visuel avec une marge de 10 px"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-[#1F3A5F] bg-[#1F3A5F]/8 hover:bg-[#1F3A5F]/15 border border-[#1F3A5F]/20 disabled:opacity-35 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0"
          >
            <Crop className="w-3 h-3" />
            <span>Ajuster au visuel</span>
          </button>
        </div>

        {/* Toggles: Safety margin & Snap */}
        <div className="flex items-center gap-1.5 border-r border-slate-200 pr-3 shrink-0">
          <button
            type="button"
            onClick={onToggleSafetyMargin}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
              showSafetyMargin
                ? 'bg-[#1F3A5F]/10 border-[#1F3A5F]/30 text-[#1F3A5F]'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Scan className="w-3.5 h-3.5" />
            <span>Marge 10 px</span>
          </button>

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

        {/* Demo button */}
        <button
          type="button"
          onClick={onLoadDemo}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#1F3A5F]" />
          <span>Charger l'exemple</span>
        </button>
      </div>

      {/* Primary CTA */}
      <div className="shrink-0">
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
