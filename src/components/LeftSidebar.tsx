import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ChevronsDown,
  ChevronsUp,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  ImagePlus,
  Layers,
  Navigation,
  Shapes,
  Square,
  Trash2,
  Type,
} from 'lucide-react';
import { EditorLayer } from '../types/editor';
import { isLayerOutOfSafeMargin } from '../utils/bounds';

export type LayerMoveAction =
  | 'up'
  | 'down'
  | 'front'
  | 'back'
  | 'above-subject'
  | 'below-subject';

interface LeftSidebarProps {
  layers: EditorLayer[];
  selectedId: string | null;
  canvasWidth: number;
  canvasHeight: number;
  safetyMargin: number;
  hasMainImage: boolean;
  onSelectLayer: (id: string) => void;
  onUploadMainImage: (file: File) => void;
  onAddRectangle: () => void;
  onAddArrow: () => void;
  onAddIcon: () => void;
  onAddText: (mode: 'preset' | 'free') => void;
  onToggleVisibility: (id: string) => void;
  onMoveLayer: (id: string, action: LayerMoveAction) => void;
  onReorderLayer: (draggedId: string, dropDisplaySlot: number) => void;
  onDuplicateLayer: (id: string) => void;
  onDeleteLayer: (id: string) => void;
}

function LayerKindIcon({ type }: { type: EditorLayer['type'] }) {
  switch (type) {
    case 'main-image':
      return <ImagePlus className="w-3.5 h-3.5 text-[#1F3A5F] shrink-0" />;
    case 'rectangle':
      return <Square className="w-3.5 h-3.5 text-[#1F3A5F] shrink-0" />;
    case 'arrow':
      return <Navigation className="w-3.5 h-3.5 text-[#1F3A5F] shrink-0" />;
    case 'icon':
      return <Shapes className="w-3.5 h-3.5 text-[#1F3A5F] shrink-0" />;
    case 'text':
      return <Type className="w-3.5 h-3.5 text-[#1F3A5F] shrink-0" />;
  }
}

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  layers,
  selectedId,
  canvasWidth,
  canvasHeight,
  safetyMargin,
  hasMainImage,
  onSelectLayer,
  onUploadMainImage,
  onAddRectangle,
  onAddArrow,
  onAddIcon,
  onAddText,
  onToggleVisibility,
  onMoveLayer,
  onReorderLayer,
  onDuplicateLayer,
  onDeleteLayer,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropSlot, setDropSlot] = useState<number | null>(null);

  // Display top-most layer first in the UI (Photoshop convention: top = frontmost)
  const displayLayers = [...layers].reverse();
  const selectedLayer = layers.find((l) => l.id === selectedId) ?? null;
  const selectedIdx = selectedId
    ? layers.findIndex((l) => l.id === selectedId)
    : -1;
  const subjectIdx = layers.findIndex((l) => l.type === 'main-image');
  const selectedDisplayIdx = selectedId
    ? displayLayers.findIndex((l) => l.id === selectedId)
    : -1;

  const isSelectedAboveSubject =
    selectedIdx !== -1 && subjectIdx !== -1 && selectedIdx > subjectIdx;
  const isSelectedBelowSubject =
    selectedIdx !== -1 && subjectIdx !== -1 && selectedIdx < subjectIdx;

  return (
    <aside className="w-[276px] bg-white border-r border-slate-200 flex flex-col shrink-0 overflow-hidden">
      {/* Add Elements Section */}
      <div className="p-3.5 border-b border-slate-200 space-y-2.5">
        <h2 className="text-xs font-semibold text-slate-500 tracking-wide">
          Ajouter un élément
        </h2>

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

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg border border-dashed border-[#1F3A5F]/40 bg-[#1F3A5F]/5 hover:bg-[#1F3A5F]/10 text-[#1F3A5F] text-xs font-semibold transition-colors"
        >
          <ImagePlus className="w-4 h-4 shrink-0" />
          <span className="truncate">
            {hasMainImage ? "Changer l'image PNG" : 'Importer image principale'}
          </span>
        </button>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onAddRectangle}
            className="flex items-center gap-2 px-2.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-700 text-xs font-medium transition-colors"
          >
            <Square className="w-3.5 h-3.5 text-[#1F3A5F] shrink-0" />
            <span className="truncate">Rectangle</span>
          </button>

          <button
            type="button"
            onClick={onAddArrow}
            className="flex items-center gap-2 px-2.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-700 text-xs font-medium transition-colors"
          >
            <Navigation className="w-3.5 h-3.5 text-[#1F3A5F] shrink-0" />
            <span className="truncate">Flèche</span>
          </button>

          <button
            type="button"
            onClick={onAddIcon}
            className="flex items-center gap-2 px-2.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-700 text-xs font-medium transition-colors"
          >
            <Shapes className="w-3.5 h-3.5 text-[#1F3A5F] shrink-0" />
            <span className="truncate">Icône</span>
          </button>

          <button
            type="button"
            onClick={() => onAddText('preset')}
            className="flex items-center gap-2 px-2.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-700 text-xs font-medium transition-colors"
          >
            <Type className="w-3.5 h-3.5 text-[#1F3A5F] shrink-0" />
            <span className="truncate">Texte</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onAddText('preset')}
            className="flex-1 px-2 py-1.5 rounded-md bg-slate-50 hover:bg-slate-100 border border-slate-200 text-[11px] font-medium text-slate-700 transition-colors whitespace-nowrap"
          >
            + Texte prédéfini
          </button>
          <button
            type="button"
            onClick={() => onAddText('free')}
            className="flex-1 px-2 py-1.5 rounded-md bg-slate-50 hover:bg-slate-100 border border-slate-200 text-[11px] font-medium text-slate-700 transition-colors whitespace-nowrap"
          >
            + Texte libre
          </button>
        </div>
      </div>

      {/* Layers Section (Photoshop-style stack) */}
      <div className="flex-1 flex flex-col min-h-0">
        <div className="px-3.5 py-2.5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <Layers className="w-3.5 h-3.5" />
            <span>Calques</span>
          </div>
          <span className="text-[11px] text-slate-400">
            Glisser pour réordonner ·{' '}
            <span className="font-mono-tabular">{layers.length}</span>
          </span>
        </div>

        <div
          className="flex-1 overflow-y-auto studio-scroll p-2 space-y-1"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (draggedId && dropSlot !== null) {
              onReorderLayer(draggedId, dropSlot);
            }
            setDraggedId(null);
            setDropSlot(null);
          }}
        >
          {displayLayers.length === 0 ? (
            <div className="text-center py-10 px-4">
              <p className="text-xs text-slate-500 leading-relaxed">
                Aucun calque pour le moment. Importez un PNG de téléphone ou ajoutez un élément ci-dessus.
              </p>
            </div>
          ) : (
            displayLayers.map((layer, displayIdx) => {
              const isSelected = layer.id === selectedId;
              const isSubject = layer.type === 'main-image';
              const outOfBounds = isLayerOutOfSafeMargin(
                layer,
                canvasWidth,
                canvasHeight,
                safetyMargin
              );
              const showDropAbove = draggedId !== null && dropSlot === displayIdx;
              const showDropBelow =
                draggedId !== null && dropSlot === displayIdx + 1;

              return (
                <div key={layer.id} className="relative">
                  {showDropAbove && (
                    <div className="h-0.5 bg-blue-600 rounded-full mx-1 mb-1" />
                  )}

                  <div
                    draggable
                    onDragStart={(e) => {
                      setDraggedId(layer.id);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', layer.id);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      const rect = e.currentTarget.getBoundingClientRect();
                      const midY = rect.top + rect.height / 2;
                      const nextSlot =
                        e.clientY < midY ? displayIdx : displayIdx + 1;
                      if (dropSlot !== nextSlot) {
                        setDropSlot(nextSlot);
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (draggedId && dropSlot !== null) {
                        onReorderLayer(draggedId, dropSlot);
                      }
                      setDraggedId(null);
                      setDropSlot(null);
                    }}
                    onDragEnd={() => {
                      setDraggedId(null);
                      setDropSlot(null);
                    }}
                    onClick={() => onSelectLayer(layer.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectLayer(layer.id);
                      }
                    }}
                    className={`group rounded-lg border px-2 py-2 transition-colors cursor-pointer select-none ${
                      draggedId === layer.id ? 'opacity-45' : ''
                    } ${
                      isSelected
                        ? 'bg-[#1F3A5F]/10 border-[#1F3A5F]/45'
                        : isSubject
                          ? 'bg-slate-50/90 border-slate-200/80 hover:bg-slate-100/80'
                          : 'bg-white border-transparent hover:bg-slate-50 hover:border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        title="Glisser pour changer l'ordre"
                        className="text-slate-300 group-hover:text-slate-500 cursor-grab active:cursor-grabbing shrink-0"
                      >
                        <GripVertical className="w-3.5 h-3.5" />
                      </span>

                      <LayerKindIcon type={layer.type} />

                      <span
                        className={`flex-1 text-xs font-medium truncate ${
                          !layer.visible
                            ? 'text-slate-400 line-through'
                            : isSelected
                              ? 'text-[#1F3A5F]'
                              : 'text-slate-700'
                        }`}
                      >
                        {layer.name}
                      </span>

                      {isSubject && (
                        <span className="text-[10px] font-semibold text-slate-400 shrink-0">
                          Sujet
                        </span>
                      )}

                      {outOfBounds && (
                        <span
                          title={`Dépasse la marge de sécurité de ${safetyMargin} px`}
                          className="text-red-600 shrink-0"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleVisibility(layer.id);
                        }}
                        title={layer.visible ? 'Masquer' : 'Afficher'}
                        className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors"
                      >
                        {layer.visible ? (
                          <Eye className="w-3.5 h-3.5" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {showDropBelow && (
                    <div className="h-0.5 bg-blue-600 rounded-full mx-1 mt-1" />
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Photoshop-style bottom Layer Order & Actions Bar */}
        <div className="border-t border-slate-200 bg-slate-50 p-2 space-y-1.5 shrink-0">
          {selectedLayer &&
            selectedLayer.type !== 'main-image' &&
            subjectIdx !== -1 && (
              <button
                type="button"
                onClick={() =>
                  onMoveLayer(
                    selectedLayer.id,
                    isSelectedAboveSubject ? 'below-subject' : 'above-subject'
                  )
                }
                className="w-full py-1.5 px-2.5 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-semibold text-[#1F3A5F] transition-colors flex items-center justify-center gap-1.5"
              >
                {isSelectedAboveSubject ? (
                  <>
                    <ArrowDown className="w-3 h-3" />
                    <span>Passer en dessous du sujet</span>
                  </>
                ) : isSelectedBelowSubject ? (
                  <>
                    <ArrowUp className="w-3 h-3" />
                    <span>Passer au-dessus du sujet</span>
                  </>
                ) : null}
              </button>
            )}

          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                disabled={!selectedLayer || selectedDisplayIdx <= 0}
                onClick={() =>
                  selectedLayer && onMoveLayer(selectedLayer.id, 'front')
                }
                title="Premier plan (tout devant)"
                className="p-1.5 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 disabled:opacity-30 disabled:pointer-events-none"
              >
                <ChevronsUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={!selectedLayer || selectedDisplayIdx <= 0}
                onClick={() =>
                  selectedLayer && onMoveLayer(selectedLayer.id, 'up')
                }
                title="Monter d'un cran"
                className="p-1.5 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 disabled:opacity-30 disabled:pointer-events-none"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={
                  !selectedLayer ||
                  selectedDisplayIdx === -1 ||
                  selectedDisplayIdx >= displayLayers.length - 1
                }
                onClick={() =>
                  selectedLayer && onMoveLayer(selectedLayer.id, 'down')
                }
                title="Descendre d'un cran"
                className="p-1.5 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 disabled:opacity-30 disabled:pointer-events-none"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={
                  !selectedLayer ||
                  selectedDisplayIdx === -1 ||
                  selectedDisplayIdx >= displayLayers.length - 1
                }
                onClick={() =>
                  selectedLayer && onMoveLayer(selectedLayer.id, 'back')
                }
                title="Arrière-plan (tout derrière)"
                className="p-1.5 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 disabled:opacity-30 disabled:pointer-events-none"
              >
                <ChevronsDown className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-0.5">
              <button
                type="button"
                disabled={!selectedLayer || selectedLayer.type === 'main-image'}
                onClick={() =>
                  selectedLayer && onDuplicateLayer(selectedLayer.id)
                }
                title="Dupliquer (Ctrl+D)"
                className="p-1.5 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 disabled:opacity-30 disabled:pointer-events-none"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={!selectedLayer}
                onClick={() =>
                  selectedLayer && onDeleteLayer(selectedLayer.id)
                }
                title="Supprimer (Suppr)"
                className="p-1.5 rounded text-slate-600 hover:text-red-600 hover:bg-red-50 disabled:opacity-30 disabled:pointer-events-none"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};
