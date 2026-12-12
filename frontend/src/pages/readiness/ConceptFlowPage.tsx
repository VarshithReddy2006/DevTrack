import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  PlayCircle,
} from 'lucide-react';
import {
  Link,
  Navigate,
  useInRouterContext,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { NetworkErrorPanel } from '../../components/shared/NetworkErrorPanel';
import { ConceptFlowSpine } from '../../features/readiness/components/ConceptFlowSpine';
import { RevisionNoteViewerModal } from '../../features/readiness/components/RevisionNoteViewerModal';
import {
  filterAndSortSubjectConcepts,
  findCoreSubjectConfig,
  LEVEL_BADGE_CLASSES,
  LEVEL_LABELS,
  safeYouTubeHref,
  sanitizeSvgMarkup,
  triggerBlobDownload,
} from '../../features/readiness/utils/conceptHelpers';
import {
  readinessService,
  type ConceptConfidence,
  type ConceptWorkspaceResponse,
  type RevisionSubjectEntry,
} from '../../services/readinessService';

const RouterStepSync: React.FC<{
  activeStepId: string;
  onSyncFromUrl: (stepId: string) => void;
}> = ({ activeStepId, onSyncFromUrl }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlStep = searchParams.get('step') || '';

  useEffect(() => {
    if (urlStep && urlStep !== activeStepId) {
      onSyncFromUrl(urlStep);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlStep]);

  useEffect(() => {
    if (!activeStepId || activeStepId === urlStep) return;
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('step', activeStepId);
        return next;
      },
      { replace: true }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeStepId]);

  return null;
};

const ConceptFlowPage: React.FC = () => {
  const { subjectSlug } = useParams<{ subjectSlug: string }>();
  const config = findCoreSubjectConfig(subjectSlug);
  const inRouter = useInRouterContext();
  const queryClient = useQueryClient();

  const [selectedStepId, setSelectedStepId] = useState('');
  const [revealedAnswers, setRevealedAnswers] = useState<Record<string, boolean>>({});
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const workspaceQuery = useQuery<ConceptWorkspaceResponse>({
    queryKey: ['conceptWorkspace', config?.domain ?? 'system-design'],
    queryFn: ({ signal }) =>
      readinessService.getConceptWorkspace(config!.domain, { signal }),
    enabled: Boolean(config),
    staleTime: 60_000,
  });

  const revisionQuery = useQuery<RevisionSubjectEntry[]>({
    queryKey: ['revisionNotesCatalog'],
    queryFn: ({ signal }) => readinessService.getRevisionNotesCatalog({ signal }),
    enabled: Boolean(config),
    staleTime: 5 * 60_000,
    retry: false,
  });

  const subjectConcepts = useMemo(() => {
    if (!config || !workspaceQuery.data?.concepts) return [];
    return filterAndSortSubjectConcepts(workspaceQuery.data.concepts, config);
  }, [config, workspaceQuery.data?.concepts]);

  const revisionEntry = useMemo(
    () => (revisionQuery.data ?? []).find((item) => item.slug === config?.slug) ?? null,
    [revisionQuery.data, config?.slug]
  );

  // Pick initial or synced concept cleanly
  const activeIndex = useMemo(() => {
    if (subjectConcepts.length === 0) return -1;
    if (selectedStepId) {
      const idx = subjectConcepts.findIndex((c) => c.id === selectedStepId);
      if (idx >= 0) return idx;
    }
    const firstIncomplete = subjectConcepts.findIndex((c) => !c.completed);
    return firstIncomplete >= 0 ? firstIncomplete : 0;
  }, [subjectConcepts, selectedStepId]);

  const activeConcept = activeIndex >= 0 ? subjectConcepts[activeIndex]! : null;

  useEffect(() => {
    setRevealedAnswers({});
  }, [activeConcept?.id]);

  const selectStep = (conceptId: string) => {
    setSelectedStepId(conceptId);
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
  };

  const updateMutation = useMutation({
    mutationFn: ({
      conceptId,
      patch,
    }: {
      conceptId: string;
      patch: { completed?: boolean; confidence?: ConceptConfidence | null };
    }) => readinessService.updateConceptProgress(config!.domain, conceptId, patch),
    onSuccess: (updated) => {
      queryClient.setQueryData(['conceptWorkspace', config!.domain], updated);
      void queryClient.invalidateQueries({ queryKey: ['placementRadar'] });
    },
  });

  if (!config) {
    return <Navigate to="/readiness/concepts" replace />;
  }

  if (workspaceQuery.isLoading) {
    return (
      <div className="max-w-6xl mx-auto w-full px-4 md:px-8 py-8 space-y-6 animate-pulse">
        <div className="h-14 bg-slate-100 rounded-xl border border-slate-200" />
        <div className="flex gap-8">
          <div className="hidden lg:block w-72 h-96 bg-slate-100 rounded-xl" />
          <div className="flex-1 h-[540px] bg-slate-100 rounded-xl border border-slate-200" />
        </div>
      </div>
    );
  }

  if (workspaceQuery.error || !workspaceQuery.data) {
    return (
      <div className="max-w-5xl mx-auto w-full px-4 md:px-8 py-12">
        <NetworkErrorPanel
          error={
            workspaceQuery.error instanceof Error
              ? workspaceQuery.error.message
              : `Unable to load ${config.title} concepts`
          }
          onRetry={() => void workspaceQuery.refetch()}
          variant="centered"
        />
      </div>
    );
  }

  const completedCount = subjectConcepts.filter((c) => c.completed).length;
  const totalCount = subjectConcepts.length;
  const hasPrev = activeIndex > 0;
  const hasNext = activeIndex >= 0 && activeIndex < totalCount - 1;

  const handleDownloadPdf = async () => {
    if (downloadingPdf) return;
    try {
      setDownloadingPdf(true);
      setPdfError(null);
      const { blob, filename } = await readinessService.fetchRevisionNotePdf(
        config.slug,
        'attachment'
      );
      triggerBlobDownload(blob, filename);
    } catch (err) {
      setPdfError(
        err instanceof Error && err.message
          ? err.message
          : 'Unable to download stamped PDF notes right now.'
      );
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handlePrevious = () => {
    if (!hasPrev) return;
    selectStep(subjectConcepts[activeIndex - 1]!.id);
  };

  const handleCompleteAndContinue = () => {
    if (!activeConcept) return;
    if (!activeConcept.completed) {
      updateMutation.mutate({
        conceptId: activeConcept.id,
        patch: { completed: true, confidence: 'got_it' },
      });
    }
    if (hasNext) {
      selectStep(subjectConcepts[activeIndex + 1]!.id);
    }
  };

  const sanitizedDiagram = activeConcept?.diagramSvg
    ? sanitizeSvgMarkup(activeConcept.diagramSvg)
    : '';
  const allQaRevealed =
    Boolean(activeConcept?.rapidQA.length) &&
    activeConcept!.rapidQA.every((qa) => Boolean(revealedAnswers[qa.id]));

  const toggleRevealAllQa = () => {
    if (!activeConcept) return;
    if (allQaRevealed) {
      setRevealedAnswers({});
      return;
    }
    const next: Record<string, boolean> = {};
    for (const qa of activeConcept.rapidQA) {
      next[qa.id] = true;
    }
    setRevealedAnswers(next);
  };

  return (
    <div className="min-h-screen bg-[#F6F5F1] dark:bg-[#09090B] pb-20">
      {inRouter && activeConcept && (
        <RouterStepSync
          activeStepId={activeConcept.id}
          onSyncFromUrl={(stepId) => {
            if (subjectConcepts.some((c) => c.id === stepId)) {
              setSelectedStepId(stepId);
            }
          }}
        />
      )}

      {/* Studio Daylight Header */}
      <div className="max-w-7xl mx-auto px-4 md:px-7 pt-6 pb-2">
        <header className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[rgba(17,19,21,0.09)] dark:border-white/10">
          <div className="space-y-1 min-w-0">
            <Link
              to="/readiness/concepts"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5A5E66] hover:text-[#0F766E] dark:text-[#A6B0BD] whitespace-nowrap"
            >
              <ArrowLeft size={14} aria-hidden="true" />
              All Subjects
            </Link>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#111315] dark:text-[#F3F5F7] truncate">
                {config.title}
              </h1>
              <span className="rounded-full bg-[#ECFDF5] dark:bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-[#0F766E] dark:text-[#34D399] tabular-nums">
                {completedCount} / {totalCount} mastered
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setPdfModalOpen(true)}
              disabled={!revisionEntry}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[rgba(17,19,21,0.12)] bg-white px-3.5 py-2 text-xs font-semibold text-[#111315] hover:border-[#0F766E]/40 hover:bg-[#FAF9F6] transition-colors cursor-pointer disabled:opacity-50 dark:border-white/15 dark:bg-[#1B222A] dark:text-[#F3F5F7]"
            >
              <FileText size={13} aria-hidden="true" />
              View PDF
            </button>

            <button
              type="button"
              onClick={() => void handleDownloadPdf()}
              disabled={downloadingPdf}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0D625B] transition-colors cursor-pointer disabled:opacity-60"
            >
              {downloadingPdf ? (
                <Loader2 size={13} className="animate-spin" aria-hidden="true" />
              ) : (
                <Download size={13} aria-hidden="true" />
              )}
              {downloadingPdf ? 'Downloading...' : 'Download PDF'}
            </button>
          </div>
        </header>
      </div>

      <div className="max-w-7xl mx-auto px-4 md:px-7 pt-4 space-y-4">
        {pdfError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-900 flex items-center justify-between gap-3"
          >
            <span className="flex items-center gap-2">
              <AlertTriangle size={14} className="text-rose-700 shrink-0" aria-hidden="true" />
              {pdfError}
            </span>
            <button
              type="button"
              onClick={() => setPdfError(null)}
              className="font-bold hover:underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {!activeConcept ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
            No concepts are available for {config.title} yet.
          </div>
        ) : (
          <div className="flex flex-col lg:flex-row gap-8 lg:gap-10 items-start">
            {/* Left Rail: Sequential Flow Spine */}
            <ConceptFlowSpine
              concepts={subjectConcepts}
              activeConceptId={activeConcept.id}
              onSelectConcept={selectStep}
              accentColor={config.accentColor}
              curatedLinks={revisionEntry?.curatedLinks ?? []}
            />

            {/* Main Studio Daylight Flow Canvas */}
            <main className="flex-1 min-w-0 w-full bg-white dark:bg-[#14191F] border border-[rgba(17,19,21,0.09)] dark:border-white/10 rounded-2xl divide-y divide-[rgba(17,19,21,0.07)] dark:divide-white/10 overflow-hidden shadow-[0_12px_32px_-26px_rgba(17,19,21,0.2)]">
              {/* Concept Header */}
              <section className="p-6 sm:p-8 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-slate-500 tabular-nums">
                      Step {activeIndex + 1} of {totalCount}
                    </span>
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider ${LEVEL_BADGE_CLASSES[activeConcept.level]}`}
                    >
                      {LEVEL_LABELS[activeConcept.level]}
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-500 font-medium tabular-nums">
                      <Clock size={12} aria-hidden="true" />
                      ~{activeConcept.estimatedMinutes}m
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={updateMutation.isPending}
                    onClick={() =>
                      updateMutation.mutate({
                        conceptId: activeConcept.id,
                        patch: {
                          completed: !activeConcept.completed,
                          confidence: !activeConcept.completed ? 'got_it' : null,
                        },
                      })
                    }
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                      activeConcept.completed
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                        : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <CheckCircle2 size={14} aria-hidden="true" />
                    {activeConcept.completed ? 'Mastered' : 'Mark Mastered'}
                  </button>
                </div>

                <div className="space-y-1.5">
                  <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                    {activeConcept.title}
                  </h2>
                  <p className="text-sm font-medium text-slate-600">{activeConcept.subtitle}</p>
                </div>

                <p className="text-sm text-slate-700 leading-relaxed max-w-[70ch]">
                  {activeConcept.summary}
                </p>
              </section>

              {/* Core Mental Model + Visual Diagram (side-by-side on wide screens) */}
              {((activeConcept.studyNotes?.coreDeepDive && activeConcept.studyNotes.coreDeepDive.length > 0) ||
                sanitizedDiagram) && (
                <section className="p-6 sm:p-8 grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
                  {activeConcept.studyNotes?.coreDeepDive &&
                    activeConcept.studyNotes.coreDeepDive.length > 0 && (
                      <div className="space-y-3">
                        <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#5A5E66]">
                          Core Mental Model
                        </h3>
                        <ul className="space-y-2.5 text-sm text-[#111315]/85 dark:text-[#D5DCE4] leading-relaxed list-disc pl-5">
                          {activeConcept.studyNotes.coreDeepDive.map((note, idx) => (
                            <li key={idx}>{note}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                  {sanitizedDiagram && (
                    <div className="space-y-3 rounded-xl border border-[rgba(17,19,21,0.08)] bg-[#FAF9F6] p-4 dark:border-white/10 dark:bg-[#1B222A]">
                      <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#5A5E66]">
                        {config.domain === 'system-design'
                          ? 'Visual Architecture Diagram'
                          : 'Visual Internals Diagram'}
                      </h3>
                      <div
                        data-testid="concept-diagram-container"
                        className="overflow-x-auto py-1"
                        dangerouslySetInnerHTML={{ __html: sanitizedDiagram }}
                      />
                    </div>
                  )}
                </section>
              )}

              {/* Architecture / Concept Breakdown Steps */}
              {(activeConcept.architectureFlow.length > 0 ||
                activeConcept.scaleBenchmarks.length > 0) && (
                <section className="p-6 sm:p-8 space-y-6">
                  {activeConcept.architectureFlow.length > 0 && (
                    <div className="space-y-3">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                        {config.domain === 'system-design'
                          ? 'Architecture Flow'
                          : 'Concept Breakdown'}
                      </h3>
                      <ol className="space-y-2.5">
                        {activeConcept.architectureFlow.map((step, idx) => (
                          <li key={idx} className="flex items-start gap-3 text-sm text-slate-700 leading-relaxed">
                            <span className="mt-0.5 text-xs font-extrabold text-teal-700 tabular-nums shrink-0 w-5">
                              {idx + 1}.
                            </span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}

                  {activeConcept.scaleBenchmarks.length > 0 && (
                    <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100">
                      {activeConcept.scaleBenchmarks.map((bench) => (
                        <div key={bench.label} className="space-y-0.5">
                          <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            {bench.label}
                          </dt>
                          <dd className="text-base font-black text-slate-900 tabular-nums">
                            {bench.value}
                          </dd>
                          {bench.note && (
                            <dd className="text-xs text-slate-600 leading-snug">{bench.note}</dd>
                          )}
                        </div>
                      ))}
                    </dl>
                  )}
                </section>
              )}

              {/* Capacity/Internals & Common Pitfalls Side-by-Side Typography */}
              {activeConcept.studyNotes &&
                (activeConcept.studyNotes.capacityAndScale.length > 0 ||
                  activeConcept.studyNotes.failureModes.length > 0 ||
                  activeConcept.tradeOffs.length > 0) && (
                  <section className="p-6 sm:p-8 space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      {activeConcept.studyNotes.capacityAndScale.length > 0 && (
                        <div className="space-y-2.5">
                          <h3 className="text-xs font-extrabold uppercase tracking-wider text-teal-800">
                            {config.domain === 'system-design'
                              ? 'Capacity & Scale Math'
                              : 'Internals & Practical Notes'}
                          </h3>
                          <ul className="space-y-2 text-sm text-slate-700 leading-relaxed list-disc pl-4">
                            {activeConcept.studyNotes.capacityAndScale.map((note, idx) => (
                              <li key={idx}>{note}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {activeConcept.studyNotes.failureModes.length > 0 && (
                        <div className="space-y-2.5">
                          <h3 className="text-xs font-extrabold uppercase tracking-wider text-rose-800">
                            Common Pitfalls &amp; Failure Modes
                          </h3>
                          <ul className="space-y-2 text-sm text-slate-700 leading-relaxed list-disc pl-4">
                            {activeConcept.studyNotes.failureModes.map((note, idx) => (
                              <li key={idx}>{note}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    {activeConcept.tradeOffs.length > 0 && (
                      <div className="pt-4 border-t border-slate-100 overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            <tr>
                              <th className="py-2 pr-4">Option</th>
                              <th className="py-2 pr-4">When to Use</th>
                              <th className="py-2 pr-4">When to Avoid</th>
                              <th className="py-2">Alternative</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {activeConcept.tradeOffs.map((row) => (
                              <tr key={row.topic} className="align-top">
                                <td className="py-2.5 pr-4 font-bold text-slate-900">{row.topic}</td>
                                <td className="py-2.5 pr-4 text-emerald-900">{row.whenToUse}</td>
                                <td className="py-2.5 pr-4 text-rose-900">{row.whenToAvoid}</td>
                                <td className="py-2.5 text-slate-600">{row.alternative || '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                )}

              {/* Topic YouTube Links */}
              {activeConcept.youtubeLinks && activeConcept.youtubeLinks.length > 0 && (
                <section className="p-6 sm:p-8 space-y-3">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <PlayCircle size={14} className="text-rose-700" aria-hidden="true" />
                    Topic Video References
                  </h3>
                  <ul className="divide-y divide-slate-100">
                    {activeConcept.youtubeLinks.map((yt) => (
                      <li key={`${yt.url}-${yt.title}`} className="py-2.5 first:pt-0 last:pb-0">
                        <a
                          href={safeYouTubeHref(yt.url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group flex flex-wrap items-center justify-between gap-2 text-sm hover:text-teal-700"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div className="font-bold text-slate-900 group-hover:text-teal-700">
                              {yt.title}
                            </div>
                            <div className="text-xs text-slate-500">
                              {yt.channel}
                              {yt.focus ? ` · ${yt.focus}` : ''}
                            </div>
                          </div>
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 shrink-0">
                            Watch <ArrowUpRight size={13} aria-hidden="true" />
                          </span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Rapid Q&A Accordions */}
              {activeConcept.rapidQA.length > 0 && (
                <section className="p-6 sm:p-8 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                      Rapid Interview Q&amp;A ({activeConcept.rapidQA.length})
                    </h3>
                    <button
                      type="button"
                      onClick={toggleRevealAllQa}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-700 hover:underline cursor-pointer"
                    >
                      {allQaRevealed ? <EyeOff size={13} /> : <Eye size={13} />}
                      {allQaRevealed ? 'Hide All' : 'Reveal All'}
                    </button>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {activeConcept.rapidQA.map((qa, idx) => {
                      const revealed = Boolean(revealedAnswers[qa.id]);
                      return (
                        <div key={qa.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <p className="text-sm font-bold text-slate-900 flex-1 min-w-0">
                              Q{idx + 1}. {qa.question}
                            </p>
                            <button
                              type="button"
                              onClick={() =>
                                setRevealedAnswers((prev) => ({
                                  ...prev,
                                  [qa.id]: !prev[qa.id],
                                }))
                              }
                              className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 hover:underline shrink-0 cursor-pointer"
                            >
                              {revealed ? 'Hide Answer' : 'Show Answer'}
                            </button>
                          </div>
                          {revealed && (
                            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line pl-4 border-l-2 border-teal-200">
                              {qa.answer}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Bottom Flow Footer */}
              <footer className="px-6 sm:px-8 py-5 bg-slate-50/70 flex flex-wrap items-center justify-between gap-4">
                <button
                  type="button"
                  disabled={!hasPrev}
                  onClick={handlePrevious}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                >
                  <ArrowLeft size={14} aria-hidden="true" />
                  Previous Concept
                </button>

                <span className="text-xs font-semibold text-slate-500 tabular-nums">
                  Step {activeIndex + 1} of {totalCount}
                </span>

                <button
                  type="button"
                  disabled={updateMutation.isPending}
                  onClick={handleCompleteAndContinue}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700 transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                >
                  {hasNext ? 'Complete & Continue' : 'Complete & Finish'}
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              </footer>
            </main>
          </div>
        )}
      </div>

      <RevisionNoteViewerModal
        subject={pdfModalOpen ? revisionEntry : null}
        initialTab="pdf"
        onClose={() => setPdfModalOpen(false)}
      />
    </div>
  );
};

export default ConceptFlowPage;
