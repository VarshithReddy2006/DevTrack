import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Clock,
  Download,
  FileText,
  Layers,
  Loader2,
} from 'lucide-react';
import {
  readinessService,
  type RevisionSubjectEntry,
} from '../../../services/readinessService';
import { safeYouTubeHref, triggerBlobDownload } from './ConceptWorkspaceShell';
import type { RevisionModalTab } from './RevisionNoteViewerModal';

export interface RevisionSubjectCardProps {
  subject: RevisionSubjectEntry;
  onOpenModal: (subject: RevisionSubjectEntry, initialTab?: RevisionModalTab) => void;
}

export const RevisionSubjectCard: React.FC<RevisionSubjectCardProps> = ({
  subject,
  onOpenModal,
}) => {
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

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
          : 'Failed to download watermarked PDF notes.'
      );
    } finally {
      setDownloading(false);
    }
  };

  return (
    <article
      aria-label={subject.title}
      className="group relative rounded-2xl border border-slate-200/80 overflow-hidden flex flex-col justify-between transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg"
      style={{
        background: `linear-gradient(135deg, ${subject.gradientFrom}, ${subject.gradientTo})`,
      }}
    >
      <div className="p-5 sm:p-6 space-y-4 flex-1 flex flex-col">
        {/* Card Header & Stats */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className="inline-flex items-center gap-1 rounded-lg bg-white/90 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider border border-white shadow-2xs"
              style={{ color: subject.accentHex }}
            >
              {subject.level}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 tabular-nums">
              <Clock size={12} aria-hidden="true" /> ~{subject.estimatedMinutes} min
            </span>
          </div>

          <div>
            <h3 className="text-lg font-black text-slate-900 tracking-tight leading-snug">
              {subject.title}
            </h3>
            <p className="text-xs font-medium text-slate-600 mt-0.5">{subject.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-slate-700 tabular-nums">
            <span className="inline-flex items-center gap-1 rounded-md bg-white/80 px-2 py-0.5">
              <Layers size={11} aria-hidden="true" style={{ color: subject.accentHex }} />
              {subject.moduleCount} Modules
            </span>
            <span className="rounded-md bg-white/80 px-2 py-0.5">{subject.pageCount} Pages</span>
            <span className="rounded-md bg-white/80 px-2 py-0.5">
              {subject.diagramCount} Diagrams
            </span>
            <span className="rounded-md bg-white/80 px-2 py-0.5">{subject.qaCount} Q&amp;As</span>
          </div>
        </div>

        {/* Concise Notes Summary */}
        <p className="text-xs text-slate-700 leading-relaxed line-clamp-3">{subject.summary}</p>

        {/* Module Outline Preview */}
        <div className="rounded-xl bg-white/85 border border-white/90 p-3 space-y-1.5">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
            Module Outline
          </div>
          <ul className="space-y-1 text-[11px] font-semibold text-slate-700">
            {subject.modules.slice(0, 4).map((m) => (
              <li key={m.moduleOrder} className="truncate">
                <span className="font-extrabold" style={{ color: subject.accentHex }}>
                  M{m.moduleOrder}.
                </span>{' '}
                {m.title.replace(/^Module \d+:\s*/i, '')}
              </li>
            ))}
            {subject.modules.length > 4 && (
              <li className="text-[10px] font-bold text-slate-500">
                + {subject.modules.length - 4} more modules inside View Notes
              </li>
            )}
          </ul>
        </div>

        {/* Curated YouTube Links Preview */}
        <div className="space-y-1.5 mt-auto">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
            Curated Lectures &amp; Playlists
          </div>
          <div className="flex flex-wrap gap-1.5">
            {subject.curatedLinks.slice(0, 3).map((yt) => (
              <a
                key={`${yt.url}-${yt.title}`}
                href={safeYouTubeHref(yt.url)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-white/90 border border-slate-200/80 px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:border-indigo-300 hover:text-indigo-700 transition-colors max-w-full"
              >
                <span className="truncate max-w-[190px]">{yt.channelOrSource}</span>
                <ArrowUpRight size={11} className="shrink-0" aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>
      </div>

      {/* Card Footer Actions */}
      <div className="px-5 py-3.5 bg-white/80 border-t border-white/90 space-y-2">
        {downloadError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-900 flex items-center justify-between gap-2"
          >
            <span className="flex items-center gap-1.5 truncate">
              <AlertTriangle size={12} className="text-rose-700 shrink-0" aria-hidden="true" />
              {downloadError}
            </span>
            <button
              type="button"
              onClick={() => setDownloadError(null)}
              className="font-bold hover:underline shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenModal(subject, 'notes')}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-white border border-slate-300 px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <BookOpen size={14} aria-hidden="true" style={{ color: subject.accentHex }} />
            View Notes
          </button>

          <button
            type="button"
            onClick={() => onOpenModal(subject, 'pdf')}
            aria-label={`Preview ${subject.title} PDF`}
            className="inline-flex items-center justify-center gap-1 rounded-xl bg-white border border-slate-300 px-2.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            title="Preview PDF in browser"
          >
            <FileText size={14} aria-hidden="true" />
          </button>

          <button
            type="button"
            disabled={downloading}
            onClick={() => void handleDownload()}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-700 transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            {downloading ? (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <Download size={14} aria-hidden="true" />
            )}
            {downloading ? 'Preparing...' : 'Download PDF'}
          </button>
        </div>
      </div>
    </article>
  );
};
