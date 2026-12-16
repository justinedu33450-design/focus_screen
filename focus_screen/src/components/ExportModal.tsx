import React, { useEffect, useRef, useState } from 'react';
import { Download, Link2, Link2Off, X } from 'lucide-react';
import {
  EditorDocument,
  MAX_CANVAS_HEIGHT,
  MAX_CANVAS_WIDTH,
  MIN_CANVAS_SIZE,
} from '../types/editor';
import { preloadDocumentImages, renderDocumentToCanvas } from '../utils/renderer';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  doc: EditorDocument;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  onClose,
  doc,
}) => {
  const [outWidth, setOutWidth] = useState(doc.canvasWidth);
  const [outHeight, setOutHeight] = useState(doc.canvasHeight);
  const [lockRatio, setLockRatio] = useState(true);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (open) {
      setOutWidth(doc.canvasWidth);
      setOutHeight(doc.canvasHeight);
    }
  }, [open, doc.canvasWidth, doc.canvasHeight]);

  useEffect(() => {
    if (!open || !previewCanvasRef.current) return;
    const canvas = previewCanvasRef.current;
    canvas.width = outWidth;
    canvas.height = outHeight;

    let cancelled = false;
    preloadDocumentImages(doc).then(() => {
      if (cancelled || !previewCanvasRef.current) return;
      renderDocumentToCanvas(previewCanvasRef.current, doc, {
        scaleX: outWidth / doc.canvasWidth,
        scaleY: outHeight / doc.canvasHeight,
      });
    });

    return () => {
      cancelled = true;
    };
  }, [open, doc, outWidth, outHeight]);

  if (!open) return null;

  const ratio = doc.canvasWidth / doc.canvasHeight;

  const handleWidthChange = (raw: string) => {
    const num = parseInt(raw, 10);
    if (Number.isNaN(num)) return;
    const w = Math.max(MIN_CANVAS_SIZE, Math.min(MAX_CANVAS_WIDTH, num));
    if (lockRatio) {
      let h = Math.round(w / ratio);
      if (h > MAX_CANVAS_HEIGHT) {
        h = MAX_CANVAS_HEIGHT;
      }
      setOutWidth(w);
      setOutHeight(Math.max(MIN_CANVAS_SIZE, h));
    } else {
      setOutWidth(w);
    }
  };

  const handleHeightChange = (raw: string) => {
    const num = parseInt(raw, 10);
    if (Number.isNaN(num)) return;
    const h = Math.max(MIN_CANVAS_SIZE, Math.min(MAX_CANVAS_HEIGHT, num));
    if (lockRatio) {
      let w = Math.round(h * ratio);
      if (w > MAX_CANVAS_WIDTH) {
        w = MAX_CANVAS_WIDTH;
      }
      setOutHeight(h);
      setOutWidth(Math.max(MIN_CANVAS_SIZE, w));
    } else {
      setOutHeight(h);
    }
  };

  const handleDownload = async () => {
    await preloadDocumentImages(doc);
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = outWidth;
    exportCanvas.height = outHeight;

    renderDocumentToCanvas(exportCanvas, doc, {
      scaleX: outWidth / doc.canvasWidth,
      scaleY: outHeight / doc.canvasHeight,
    });

    exportCanvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fiche-technique-${outWidth}x${outHeight}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onClose();
    }, 'image/png');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Télécharger en PNG transparent
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Les repères, marges de sécurité et contours rouges sont exclus de l'export.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Preview thumbnail */}
          <div className="bg-slate-100 border border-slate-200 rounded-lg p-4 flex items-center justify-center min-h-[220px]">
            <div className="checkerboard-bg shadow-sm border border-slate-300/70 inline-block max-w-full overflow-hidden">
              <canvas
                ref={previewCanvasRef}
                className="block max-h-[200px] max-w-full w-auto h-auto"
              />
            </div>
          </div>

          {/* Size controls */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                Dimensions de sortie (max 600 × 490 px)
              </span>
              <button
                type="button"
                onClick={() => setLockRatio((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded text-[11px] font-medium border transition-colors ${
                  lockRatio
                    ? 'bg-[#1F3A5F]/10 border-[#1F3A5F]/30 text-[#1F3A5F]'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                {lockRatio ? (
                  <Link2 className="w-3 h-3" />
                ) : (
                  <Link2Off className="w-3 h-3" />
                )}
                <span>Proportions verrouillées</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-[11px] text-slate-500 block mb-1">
                  Largeur (px)
                </span>
                <input
                  type="number"
                  min={MIN_CANVAS_SIZE}
                  max={MAX_CANVAS_WIDTH}
                  value={outWidth}
                  onChange={(e) => handleWidthChange(e.target.value)}
                  className="w-full px-3 py-1.5 text-sm font-mono-tabular bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#1F3A5F]"
                />
              </label>

              <label className="block">
                <span className="text-[11px] text-slate-500 block mb-1">
                  Hauteur (px)
                </span>
                <input
                  type="number"
                  min={MIN_CANVAS_SIZE}
                  max={MAX_CANVAS_HEIGHT}
                  value={outHeight}
                  onChange={(e) => handleHeightChange(e.target.value)}
                  className="w-full px-3 py-1.5 text-sm font-mono-tabular bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#1F3A5F]"
                />
              </label>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setOutWidth(doc.canvasWidth);
                  setOutHeight(doc.canvasHeight);
                }}
                className="px-2.5 py-1 text-[11px] font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors"
              >
                Taille du canevas ({doc.canvasWidth} × {doc.canvasHeight})
              </button>
              <button
                type="button"
                onClick={() => {
                  setLockRatio(false);
                  setOutWidth(MAX_CANVAS_WIDTH);
                  setOutHeight(MAX_CANVAS_HEIGHT);
                }}
                className="px-2.5 py-1 text-[11px] font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors"
              >
                Maximum (600 × 490)
              </button>
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-200/70 transition-colors"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#1F3A5F] hover:bg-[#162b47] transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Télécharger le PNG</span>
          </button>
        </div>
      </div>
    </div>
  );
};
