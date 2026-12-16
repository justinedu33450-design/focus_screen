import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  FileDown,
  FileUp,
  LayoutTemplate as LayoutTemplateIcon,
  Plus,
  Smartphone,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { EditorDocument, LayoutTemplate } from '../types/editor';
import { renderTemplatePreviewCanvas } from '../utils/templates';

interface TemplatesModalProps {
  open: boolean;
  onClose: () => void;
  doc: EditorDocument;
  templates: LayoutTemplate[];
  defaultTemplateId: string | null;
  onSaveCurrentAsTemplate: (name: string) => void;
  onApplyTemplate: (template: LayoutTemplate) => void;
  onDeleteTemplate: (id: string) => void;
  onToggleDefaultTemplate: (id: string) => void;
  onExportSingleTemplate: (template: LayoutTemplate) => void;
  onExportAllTemplates: () => void;
  onImportTemplatesFile: (file: File) => Promise<number>;
}

const TemplateThumbnail: React.FC<{ template: LayoutTemplate }> = ({
  template,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    renderTemplatePreviewCanvas(canvas, template).catch(() => {
      // ignore preview render errors
    });
    return () => {
      cancelled = true;
      void cancelled;
    };
  }, [template]);

  return (
    <div className="h-40 bg-slate-100 border-b border-slate-200 p-3 flex items-center justify-center overflow-hidden">
      <div className="checkerboard-bg border border-slate-300/80 shadow-xs inline-flex items-center justify-center max-h-full max-w-full overflow-hidden">
        <canvas
          ref={canvasRef}
          className="block max-h-[136px] max-w-full w-auto h-auto"
        />
      </div>
    </div>
  );
};

export const TemplatesModal: React.FC<TemplatesModalProps> = ({
  open,
  onClose,
  doc,
  templates,
  defaultTemplateId,
  onSaveCurrentAsTemplate,
  onApplyTemplate,
  onDeleteTemplate,
  onToggleDefaultTemplate,
  onExportSingleTemplate,
  onExportAllTemplates,
  onImportTemplatesFile,
}) => {
  const [templateName, setTemplateName] = useState('');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setFeedback(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const hasPhoneLayer = doc.layers.some((l) => l.type === 'main-image');
  const hasSlot = hasPhoneLayer || Boolean(doc.subjectSlot);
  const annotationCount = doc.layers.filter(
    (l) => l.type !== 'main-image'
  ).length;
  const canSaveCurrent = doc.layers.length > 0 || Boolean(doc.subjectSlot);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSaveCurrent) return;
    const finalName =
      templateName.trim() || `Gabarit ${templates.length + 1}`;
    onSaveCurrentAsTemplate(finalName);
    setTemplateName('');
    setFeedback({
      type: 'success',
      text: `Modèle « ${finalName} » enregistré (structure et emplacement téléphone).`,
    });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const count = await onImportTemplatesFile(file);
      setFeedback({
        type: 'success',
        text: `${count} gabarit${count > 1 ? 's' : ''} importé${count > 1 ? 's' : ''} avec succès.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : "Impossible d'importer ce fichier JSON.",
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#1F3A5F]/10 text-[#1F3A5F] flex items-center justify-center shrink-0">
              <LayoutTemplateIcon className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Bibliothèque de gabarits
              </h2>
              <p className="text-xs text-slate-500">
                Enregistrez et réappliquez vos mises en page sans écraser la photo du téléphone.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={importInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleImportFile}
            />
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors"
            >
              <FileUp className="w-3.5 h-3.5 text-[#1F3A5F]" />
              <span>Importer (.json)</span>
            </button>
            <button
              type="button"
              disabled={templates.length === 0}
              onClick={onExportAllTemplates}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none transition-colors"
            >
              <FileDown className="w-3.5 h-3.5 text-[#1F3A5F]" />
              <span>Exporter tout (.json)</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 ml-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Save current layout bar */}
        <form
          onSubmit={handleSave}
          className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 shrink-0 space-y-2"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              placeholder="Nom du nouveau gabarit (ex. Réinitialisation boutons latéraux)..."
              className="flex-1 min-w-[220px] px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1F3A5F]"
            />
            <button
              type="submit"
              disabled={!canSaveCurrent}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#1F3A5F] hover:bg-[#162b47] disabled:opacity-40 disabled:pointer-events-none transition-colors shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Enregistrer la mise en page actuelle</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>
              Structure capturée :{' '}
              <strong className="text-slate-700 font-mono-tabular">
                {doc.canvasWidth} × {doc.canvasHeight} px
              </strong>{' '}
              ·{' '}
              <strong className="text-slate-700">
                {hasSlot
                  ? 'Emplacement téléphone inclus (sans image)'
                  : 'Aucun emplacement téléphone'}
              </strong>{' '}
              ·{' '}
              <strong className="text-slate-700">
                {annotationCount} annotation{annotationCount > 1 ? 's' : ''}
              </strong>
            </span>
          </div>

          {feedback && (
            <div
              className={`text-xs px-3 py-2 rounded-lg border flex items-center justify-between ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              <span>{feedback.text}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="text-current opacity-60 hover:opacity-100 ml-2"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </form>

        {/* Templates Grid */}
        <div className="flex-1 overflow-y-auto studio-scroll p-5">
          {templates.length === 0 ? (
            <div className="py-14 px-6 text-center max-w-md mx-auto space-y-3">
              <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <LayoutTemplateIcon className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-slate-800">
                Aucun gabarit enregistré
              </p>
              <p className="text-xs text-slate-500 leading-relaxed">
                Disposez vos loupes, flèches, icônes et légendes sur le canevas puis enregistrez votre mise en page ci-dessus, ou importez un fichier <span className="font-mono-tabular">.json</span>.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {templates.map((tpl) => {
                const isDefault = tpl.id === defaultTemplateId;
                const tplHasSlot = tpl.layers.some(
                  (l) => l.type === 'subject-slot'
                );
                const tplAnnotations = tpl.layers.filter(
                  (l) => l.type !== 'subject-slot'
                ).length;

                return (
                  <div
                    key={tpl.id}
                    className={`rounded-xl border overflow-hidden flex flex-col bg-white transition-shadow hover:shadow-sm ${
                      isDefault
                        ? 'border-[#1F3A5F] ring-1 ring-[#1F3A5F]/20'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="relative">
                      <TemplateThumbnail template={tpl} />
                      {isDefault && (
                        <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#1F3A5F] text-white text-[10px] font-semibold shadow-xs">
                          <Star className="w-3 h-3 fill-current" />
                          <span>Par défaut</span>
                        </span>
                      )}
                    </div>

                    <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <h3 className="text-xs font-bold text-slate-900 truncate">
                          {tpl.name}
                        </h3>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-500">
                          <span className="font-mono-tabular">
                            {tpl.canvasWidth} × {tpl.canvasHeight} px
                          </span>
                          <span>·</span>
                          <span>
                            {tplAnnotations} élément{tplAnnotations > 1 ? 's' : ''}
                          </span>
                          {tplHasSlot && (
                            <>
                              <span>·</span>
                              <span className="inline-flex items-center gap-0.5 text-[#1F3A5F]">
                                <Smartphone className="w-3 h-3" />
                                <span>Sujet</span>
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => {
                            onApplyTemplate(tpl);
                            onClose();
                          }}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#1F3A5F] hover:bg-[#162b47] transition-colors"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Appliquer</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onToggleDefaultTemplate(tpl.id)}
                          title={
                            isDefault
                              ? 'Retirer comme gabarit par défaut au démarrage'
                              : 'Charger automatiquement à l’ouverture'
                          }
                          className={`p-1.5 rounded-lg border transition-colors ${
                            isDefault
                              ? 'bg-amber-50 border-amber-300 text-amber-600'
                              : 'bg-white border-slate-200 text-slate-500 hover:text-amber-600 hover:bg-slate-50'
                          }`}
                        >
                          <Star
                            className={`w-3.5 h-3.5 ${
                              isDefault ? 'fill-current' : ''
                            }`}
                          />
                        </button>

                        <button
                          type="button"
                          onClick={() => onExportSingleTemplate(tpl)}
                          title="Exporter ce gabarit en .json"
                          className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-[#1F3A5F] hover:bg-slate-50 transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteTemplate(tpl.id)}
                          title="Supprimer ce gabarit"
                          className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
