import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Download,
  FileText,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { NetworkErrorPanel } from '../../components/shared/NetworkErrorPanel';
import { RevisionNoteViewerModal } from '../../features/readiness/components/RevisionNoteViewerModal';
import {
  CORE_SUBJECTS,
  deduplicateCuratedLinks,
  formatCuratedLinkLabel,
  safeYouTubeHref,
  triggerBlobDownload,
} from '../../features/readiness/utils/conceptHelpers';
import {
  readinessService,
  type RevisionSubjectEntry,
  type RevisionSubjectSlug,
} from '../../services/readinessService';

const SUBJECT_ORDER: Record<RevisionSubjectSlug, number> = {
  ...(Object.fromEntries(CORE_SUBJECTS.map((s, idx) => [s.slug, idx])) as Record<
    RevisionSubjectSlug,
    number
  >),
  dsa: CORE_SUBJECTS.length,
};

const RevisionNotesVaultPage: React.FC = () => {
  const [modalSubject, setModalSubject] = useState<RevisionSubjectEntry | null>(null);
  const [downloadingSlug, setDownloadingSlug] = useState<RevisionSubjectSlug | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const catalogQuery = useQuery<RevisionSubjectEntry[]>({
    queryKey: ['revisionNotesCatalog'],
    queryFn: ({ signal }) => readinessService.getRevisionNotesCatalog({ signal }),
    staleTime: 5 * 60_000,
  });

  const subjects = useMemo(() => {
    const list = catalogQuery.data ?? [];
    return [...list].sort(
      (a, b) => (SUBJECT_ORDER[a.slug] ?? 99) - (SUBJECT_ORDER[b.slug] ?? 99)
    );
  }, [catalogQuery.data]);

  const handleDownload = async (subject: RevisionSubjectEntry) => {
    if (downloadingSlug) return;
    try {
      setDownloadingSlug(subject.slug);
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
          : `Unable to download ${subject.title} PDF.`
      );
    } finally {
      setDownloadingSlug(null);
    }
  };

  if (catalogQuery.isLoading) {
    return (
      <div className="max-w-5xl mx-auto w-full px-4 md:px-8 py-8 space-y-5 animate-pulse">
        <div className="h-20 bg-slate-100 rounded-xl border border-slate-200" />
        {[...Array(5)].map((_, idx) => (
          <div key={idx} className="h-36 bg-slate-100 rounded-xl border border-slate-200" />
        ))}
      </div>
    );
  }

  if (catalogQuery.error) {
    return (
      <div className="max-w-5xl mx-auto w-full px-4 md:px-8 py-12">
        <NetworkErrorPanel
          error={
            catalogQuery.error instanceof Error
              ? catalogQuery.error.message
              : 'Unable to load Revision Notes vault'
          }
          onRetry={() => void catalogQuery.refetch()}
          variant="centered"
        />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto w-full px-4 md:px-8 py-8 pb-20 space-y-6">
      {/* Header */}
      <header className="space-y-2 pb-5 border-b border-slate-200">
        <Link
          to="/readiness/concepts"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-700 transition-colors"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          All Subjects
        </Link>
        <h1 className="text-2xl md:text-3xl font-black tracking-tight text-slate-900">
          Revision Notes &amp; PDFs
        </h1>
        <p className="text-sm text-slate-600">
          Six structured engineering handbooks covering System Design, CS Core Foundations, and DSA Patterns with diagrams, rapid Q&amp;As, and curated video links.
        </p>
      </header>

      {/* Subtle Watermark Confirmation Banner */}
      <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 px-4 py-3 text-xs text-slate-800 flex items-center gap-2.5">
        <ShieldCheck size={16} className="text-indigo-700 shrink-0" aria-hidden="true" />
        <span>
          Every View &amp; Download stamps your signed-in DevTrack account email across every page header, diagonal watermark, and running footer.
        </span>
      </div>

      {downloadError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-900 flex items-center justify-between gap-3"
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

      {/* Editorial 5-Handbook List */}
      <section aria-label="Downloadable handbooks" className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
        {subjects.map((subject) => {
          const links = deduplicateCuratedLinks(subject.curatedLinks);
          const isBusy = downloadingSlug === subject.slug;

          return (
            <article
              key={subject.slug}
              aria-label={subject.title}
              className="p-6 space-y-4"
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-lg font-black text-slate-900 tracking-tight">
                      {subject.title}
                    </h2>
                    <span className="text-xs font-semibold text-slate-500 tabular-nums">
                      {subject.moduleCount} Modules · {subject.pageCount} Pages ·{' '}
                      {subject.diagramCount} Diagrams · {subject.qaCount} Q&amp;As
                    </span>
                  </div>

                  <p className="text-sm text-slate-700 leading-relaxed max-w-[78ch]">
                    {subject.summary}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setModalSubject(subject)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    <FileText size={14} aria-hidden="true" />
                    View Notes &amp; PDF
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(downloadingSlug)}
                    onClick={() => void handleDownload(subject)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700 transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    {isBusy ? (
                      <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Download size={14} aria-hidden="true" />
                    )}
                    {isBusy ? 'Preparing PDF...' : 'Download PDF'}
                  </button>
                </div>
              </div>

              {links.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Curated Links:
                  </span>
                  {links.map((link) => (
                    <a
                      key={link.url}
                      href={safeYouTubeHref(link.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-indigo-700 hover:underline"
                    >
                      <span>{formatCuratedLinkLabel(link)}</span>
                      <ArrowUpRight size={12} className="shrink-0" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              )}
            </article>
          );
        })}
      </section>

      <RevisionNoteViewerModal
        subject={modalSubject}
        initialTab="pdf"
        onClose={() => setModalSubject(null)}
      />
    </div>
  );
};

export default RevisionNotesVaultPage;
