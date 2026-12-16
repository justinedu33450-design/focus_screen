import React, { useEffect, useRef, useState } from 'react';
import { Download, Eye, X } from 'lucide-react';
import { EditorDocument } from '../types/editor';
import { preloadDocumentImages, renderDocumentToCanvas } from '../utils/renderer';

type PreviewBackground = 'white' | 'transparent' | 'gray';

interface PreviewModalProps {
  open: boolean;
  onClose: () => void;
  onOpenExport: () => void;
  doc: EditorDocument;
}

export const PreviewModal: React.FC<PreviewModalProps> = ({
  open,
  onClose,
  onOpenExport,
  doc,
}) => {
  const [background, setBackground] = useState<PreviewBackground>('white');
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const canvas = canvasRef.current;
    canvas.width = doc.canvasWidth;
    canvas.height = doc.canvasHeight;

    let cancelled = false;
    preloadDocumentImages(doc).then(() => {
      if (cancelled || !canvasRef.current) return;
      renderDocumentToCanvas(canvasRef.current, doc);
    });

    return () => {
      cancelled = true;
    };
  }, [open, doc]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const bgClass =
    background === 'white'
      ? 'bg-white'
      : background === 'gray'
        ? 'bg-[#CBD5E1]'
        : 'checkerboard-bg';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#1F3A5F]/10 text-[#1F3A5F] flex items-center justify-center shrink-0">
              <Eye className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Prévisualisation à taille réelle (1:1)
              </h2>
              <p className="text-xs text-slate-500 font-mono-tabular">
                {doc.canvasWidth} × {doc.canvasHeight} px · Rendu final sans repères ni marges
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Background switcher */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
              {(
                [
                  { id: 'white', label: 'Blanc', swatch: 'bg-white border-slate-300' },
                  { id: 'transparent', label: 'Transparent', swatch: 'checkerboard-bg border-slate-300' },
                  { id: 'gray', label: 'Gris', swatch: 'bg-[#CBD5E1] border-slate-400' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setBackground(opt.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    background === opt.id
                      ? 'bg-white text-[#1F3A5F] shadow-xs font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span
                    className={`w-3 h-3 rounded-xs border shrink-0 ${opt.swatch}`}
                  />
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer la prévisualisation"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 1:1 Render Stage */}
        <div className="flex-1 overflow-auto studio-scroll bg-slate-100/90 p-6 flex items-center justify-center min-h-[300px]">
          <div
            style={{
              width: doc.canvasWidth,
              height: doc.canvasHeight,
            }}
            className={`${bgClass} shadow-md border border-slate-300/80 shrink-0`}
          >
            <canvas
              ref={canvasRef}
              style={{
                width: doc.canvasWidth,
                height: doc.canvasHeight,
              }}
              className="block"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] text-slate-500">
            Affichage exact 1 px écran = 1 px exporté.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-200/70 transition-colors"
            >
              Fermer
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenExport();
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#1F3A5F] hover:bg-[#162b47] transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Télécharger en PNG</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
