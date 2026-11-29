import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Layers,
  Loader2,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  readinessService,
  type RevisionSubjectEntry,
} from '../../../services/readinessService';
import {
  deduplicateCuratedLinks,
  safeYouTubeHref,
  triggerBlobDownload,
} from '../utils/conceptHelpers';

export type RevisionModalTab = 'pdf' | 'notes';

export interface RevisionNoteViewerModalProps {
  subject: RevisionSubjectEntry | null;
  initialTab?: RevisionModalTab;
  onClose: () => void;
}

export const RevisionNoteViewerModal: React.FC<RevisionNoteViewerModalProps> = ({
  subject,
  initialTab = 'pdf',
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<RevisionModalTab>(initialTab);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
    setPreviewError(null);
    setDownloadError(null);
  }, [subject?.slug, initialTab]);

  // Fetch inline watermarked PDF blob whenever PDF Preview tab is active
  useEffect(() => {
    if (!subject || activeTab !== 'pdf') {
      return;
    }

    let cancelled = false;
    let createdUrl: string | null = null;

    setPreviewLoading(true);
    setPreviewError(null);

    void readinessService
      .fetchRevisionNotePdf(subject.slug, 'inline')
      .then(({ blob }) => {
        if (cancelled) return;
        createdUrl = URL.createObjectURL(blob);
        setPreviewUrl(createdUrl);
      })
      .catch((err) => {
        if (cancelled) return;
        setPreviewError(
          err instanceof Error && err.message
            ? err.message
            : 'Unable to load PDF preview right now.'
        );
      })
      .finally(() => {
        if (!cancelled) setPreviewLoading(false);
      });

    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
      setPreviewUrl(null);
    };
  }, [subject, activeTab]);

  // Close on Escape key
  useEffect(() => {
    if (!subject) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [subject, onClose]);

  if (!subject) return null;

  const handleDownload = async () => {
    if (downloading) return;
    try {
      setDownloading(true);
      setDownloadError(null);
      const { blob, filename } = await readinessService.fetchRevisionNotePdf(
        subject.slug,
        'attachment'
      );
      triggerBlobDownload(blob, filename);
    } catch (err) {
      setDownloadError(
        err instanceof Error && err.message
          ? err.message
          : 'Failed to download stamped revision handbook.'
      );
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="revision-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div
          className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-start justify-between gap-4"
          style={{
            background: `linear-gradient(135deg, ${subject.gradientFrom}, ${subject.gradientTo})`,
          }}
        >
          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1 rounded-lg bg-white/90 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider border border-white"
                style={{ color: subject.accentHex }}
              >
                <Layers size={11} aria-hidden="true" />
                {subject.moduleCount} Modules · {subject.pageCount} Pages
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-white/80 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
                <Clock size={11} aria-hidden="true" /> ~{subject.estimatedMinutes} min
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                <ShieldCheck size={11} aria-hidden="true" /> Watermarked with your account email
              </span>
            </div>
            <h2
              id="revision-modal-title"
              className="text-lg md:text-xl font-black text-slate-900 tracking-tight"
            >
              {subject.title} — Revision Notes &amp; PDF
            </h2>
            <p className="text-xs text-slate-600 line-clamp-2">{subject.subtitle}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={downloading}
              onClick={() => void handleDownload()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700 transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              {downloading ? (
                <Loader2 size={14} className="animate-spin" aria-hidden="true" />
              ) : (
                <Download size={14} aria-hidden="true" />
              )}
              {downloading ? 'Preparing PDF...' : 'Download PDF'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close revision notes modal"
              className="rounded-xl border border-slate-300/80 bg-white/90 p-2 text-slate-700 hover:bg-white hover:text-slate-900 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div
          className="px-5 py-2.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3"
          role="tablist"
          aria-label="Revision notes views"
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'pdf'}
              onClick={() => setActiveTab('pdf')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'pdf'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <FileText size={13} aria-hidden="true" />
              PDF Preview ({subject.pageCount}p)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'notes'}
              onClick={() => setActiveTab('notes')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'notes'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <BookOpen size={13} aria-hidden="true" />
              Modules &amp; Links
            </button>
          </div>

          <span className="text-[11px] font-semibold text-slate-500">
            {subject.diagramCount} Diagrams · {subject.qaCount} Model Q&amp;As
          </span>
        </div>

        {downloadError && (
          <div
            role="alert"
            className="mx-5 mt-3 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-900 flex items-center justify-between gap-3"
          >
            <span className="flex items-center gap-2">
              <AlertTriangle size={14} className="text-rose-700 shrink-0" aria-hidden="true" />
              {downloadError}
            </span>
            <button
              type="button"
              onClick={() => setDownloadError(null)}
              className="font-bold hover:underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {activeTab === 'notes' ? (
            <>
              {/* Overview & Handbook Summary */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs md:text-sm text-slate-700 leading-relaxed">
                {subject.summary}
              </div>

              {/* Module-by-Module Structured Notes */}
              <div className="space-y-4">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                  <Sparkles size={14} className="text-indigo-600" aria-hidden="true" />
                  Module Breakdown ({subject.modules.length} Modules)
                </h3>

                <div className="space-y-4">
                  {subject.modules.map((mod) => (
                    <section
                      key={mod.moduleOrder}
                      className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3 shadow-2xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="rounded-lg px-2 py-0.5 text-[11px] font-extrabold text-white shrink-0"
                            style={{ backgroundColor: subject.accentHex }}
                          >
                            M{mod.moduleOrder}
                          </span>
                          <h4 className="text-sm font-bold text-slate-900">{mod.title}</h4>
                        </div>
                        <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap">
                          {mod.level} · ~{mod.estimatedMinutes} min
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {mod.keyConcepts.map((topic) => (
                          <span
                            key={topic}
                            className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                          >
                            {topic}
                          </span>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs leading-relaxed">
                        <div className="rounded-lg border border-indigo-200/80 bg-indigo-50/45 p-3">
                          <div className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-900 mb-1">
                            Core Mental Model
                          </div>
                          <p className="text-slate-700">{mod.coreSummary}</p>
                        </div>
                        <div className="rounded-lg border border-teal-200/80 bg-teal-50/45 p-3">
                          <div className="text-[10px] font-extrabold uppercase tracking-wider text-teal-900 mb-1">
                            Formulas &amp; Patterns
                          </div>
                          <p className="text-slate-700">{mod.formulasOrPatterns}</p>
                        </div>
                        <div className="rounded-lg border border-rose-200/80 bg-rose-50/45 p-3">
                          <div className="text-[10px] font-extrabold uppercase tracking-wider text-rose-900 mb-1">
                            Pitfalls &amp; Traps
                          </div>
                          <p className="text-slate-700">{mod.pitfallsAndTraps}</p>
                        </div>
                      </div>

                      {mod.sampleQAs.length > 0 && (
                        <div className="pt-1">
                          <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                            Sample Interview Prompts in Handbook PDF
                          </div>
                          <ul className="space-y-1 text-xs text-slate-700">
                            {mod.sampleQAs.map((q) => (
                              <li key={q} className="flex items-start gap-1.5">
                                <CheckCircle2
                                  size={13}
                                  className="text-emerald-600 shrink-0 mt-0.5"
                                  aria-hidden="true"
                                />
                                <span>{q}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </section>
                  ))}
                </div>
              </div>

              {/* Curated Clickable YouTube References */}
              {(() => {
                const links = deduplicateCuratedLinks(subject.curatedLinks);
                return (
                  <div className="space-y-3">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                      Curated YouTube Deep-Dive References ({links.length})
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {links.map((link) => (
                    <a
                      key={`${link.url}-${link.title}`}
                      href={safeYouTubeHref(link.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group rounded-xl border border-slate-200 bg-white p-3.5 hover:border-indigo-300 hover:bg-indigo-50/30 transition-colors flex flex-col justify-between gap-2"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                              link.kind === 'verified'
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                          >
                            {link.kind === 'verified' ? 'Verified Channel/List' : 'Topic Search'}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-500 truncate">
                            {link.moduleFocus}
                          </span>
                        </div>
                        <div className="text-xs font-bold text-slate-900 group-hover:text-indigo-800 flex items-center gap-1">
                          <span className="flex-1">{link.title}</span>
                          <ArrowUpRight size={13} className="shrink-0" aria-hidden="true" />
                        </div>
                        <p className="text-[11px] text-slate-600 leading-snug">
                          {link.description}
                        </p>
                      </div>
                      <div className="text-[10px] font-semibold text-indigo-700">
                        {link.channelOrSource}
                      </div>
                    </a>
                  ))}
                    </div>
                  </div>
                );
              })()}
            </>
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 px-4 py-2.5 text-xs text-indigo-950 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <ShieldCheck size={15} className="text-indigo-700 shrink-0" aria-hidden="true" />
                  Personalized copy stamped live with your DevTrack account email across every page footer and diagonal watermark.
                </span>
                <button
                  type="button"
                  onClick={() => void handleDownload()}
                  className="text-indigo-700 font-bold hover:underline cursor-pointer"
                >
                  Save PDF copy
                </button>
              </div>

              {previewLoading && (
                <div className="h-[65vh] rounded-xl border border-slate-200 bg-slate-50 flex flex-col items-center justify-center gap-2 text-xs font-semibold text-slate-600">
                  <Loader2 size={24} className="animate-spin text-indigo-600" aria-hidden="true" />
                  <span>Stamping personalized watermark across all {subject.pageCount} pages...</span>
                </div>
              )}

              {previewError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-300 bg-rose-50 p-5 text-center space-y-2"
                >
                  <p className="text-xs font-bold text-rose-900">{previewError}</p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('pdf')}
                    className="rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-800 cursor-pointer"
                  >
                    Try Again
                  </button>
                </div>
              )}

              {!previewLoading && !previewError && previewUrl && (
                <iframe
                  title={`${subject.title} PDF Preview`}
                  src={previewUrl}
                  className="w-full h-[68vh] rounded-xl border border-slate-200 bg-slate-100"
                />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
