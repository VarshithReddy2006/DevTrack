import React, { useMemo, useState } from 'react';
import { Link, useInRouterContext, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  EyeOff,
  FileText,
  Gauge,
  GitBranch,
  Layers,
  Loader2,
  MessageSquare,
  PlayCircle,
  RotateCcw,
  Search,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { WorkspaceHeader } from '../../features/readiness/components/WorkspaceHeader';
import {
  LEVEL_BADGE_CLASSES,
  LEVEL_LABELS,
  safeYouTubeHref,
  sanitizeSvgMarkup,
} from '../../features/readiness/components/ConceptWorkspaceShell';
import { NetworkErrorPanel } from '../../components/shared/NetworkErrorPanel';
import { useFeatureFlags } from '../../features/flags/hooks/useFeatureFlags';
import { INTERVIEW_STUDIO_FLAG, INTERVIEW_STUDIO_PATH } from '../../features/interview/interview';
import {
  readinessService,
  type ConceptConfidence,
  type ConceptItem,
  type ConceptLevel,
  type ConceptWorkspaceResponse,
} from '../../services/readinessService';

type LevelFilter = 'all' | ConceptLevel;

const LEVEL_TABS: Array<{ id: LevelFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' },
  { id: 'case-study', label: 'Case Studies' },
];

interface ModuleSection {
  moduleId: string;
  moduleTitle: string;
  moduleOrder: number;
  items: ConceptItem[];
  totalCount: number;
  completedCount: number;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const SystemDesignPage: React.FC = () => {
  const queryClient = useQueryClient();
  const inRouter = useInRouterContext();
  const { isEnabled } = useFeatureFlags();
  const [searchParams, setSearchParams] = useSearchParams();

  const [levelFilter, setLevelFilter] = useState<LevelFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [revealedAnswers, setRevealedAnswers] = useState<Record<string, boolean>>({});
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const selectedTopicId = searchParams.get('topic') || '';

  const { data, isLoading, error, refetch } = useQuery<ConceptWorkspaceResponse>({
    queryKey: ['conceptWorkspace', 'system-design'],
    queryFn: ({ signal }) => readinessService.getConceptWorkspace('system-design', { signal }),
    staleTime: 60_000,
  });

  const updateMutation = useMutation({
    mutationFn: ({
      conceptId,
      patch,
    }: {
      conceptId: string;
      patch: { completed?: boolean; confidence?: ConceptConfidence | null };
    }) => readinessService.updateConceptProgress('system-design', conceptId, patch),
    onSuccess: (updated) => {
      queryClient.setQueryData(['conceptWorkspace', 'system-design'], updated);
      void queryClient.invalidateQueries({ queryKey: ['placementRadar'] });
    },
  });

  const orderedConcepts = useMemo(() => {
    const list = data?.concepts ?? [];
    return [...list].sort(
      (a, b) =>
        (a.moduleOrder ?? 99) - (b.moduleOrder ?? 99) ||
        (a.subtopicOrder ?? 0) - (b.subtopicOrder ?? 0)
    );
  }, [data?.concepts]);

  const filteredConcepts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orderedConcepts.filter((item) => {
      if (levelFilter !== 'all' && item.level !== levelFilter) return false;
      if (q) {
        return (
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.summary.toLowerCase().includes(q) ||
          (item.moduleTitle ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [orderedConcepts, levelFilter, searchQuery]);

  const moduleSections = useMemo<ModuleSection[]>(() => {
    const totalsByModule = new Map<string, { total: number; completed: number }>();
    for (const c of orderedConcepts) {
      const mId = c.moduleId || 'general';
      const curr = totalsByModule.get(mId) ?? { total: 0, completed: 0 };
      curr.total += 1;
      if (c.completed) curr.completed += 1;
      totalsByModule.set(mId, curr);
    }

    const grouped = new Map<string, ModuleSection>();
    for (const item of filteredConcepts) {
      const mId = item.moduleId || 'general';
      const existing = grouped.get(mId);
      if (existing) {
        existing.items.push(item);
      } else {
        const totals = totalsByModule.get(mId) ?? { total: 1, completed: 0 };
        grouped.set(mId, {
          moduleId: mId,
          moduleTitle: item.moduleTitle || 'Core Architecture',
          moduleOrder: item.moduleOrder ?? 1,
          items: [item],
          totalCount: totals.total,
          completedCount: totals.completed,
        });
      }
    }

    return Array.from(grouped.values()).sort((a, b) => a.moduleOrder - b.moduleOrder);
  }, [orderedConcepts, filteredConcepts]);

  const activeIndex = useMemo(
    () => orderedConcepts.findIndex((c) => c.id === selectedTopicId),
    [orderedConcepts, selectedTopicId]
  );
  const activeConcept: ConceptItem | null =
    activeIndex >= 0 ? orderedConcepts[activeIndex] ?? null : null;
  const prevConcept: ConceptItem | null =
    activeIndex > 0 ? orderedConcepts[activeIndex - 1] ?? null : null;
  const nextConcept: ConceptItem | null =
    activeIndex >= 0 && activeIndex < orderedConcepts.length - 1
      ? orderedConcepts[activeIndex + 1] ?? null
      : null;

  const openTopic = (topicId: string) => {
    setDownloadError(null);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('topic', topicId);
      return next;
    });
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const closeTopic = () => {
    setDownloadError(null);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('topic');
      return next;
    });
  };

  const resetFilters = () => {
    setSearchQuery('');
    setLevelFilter('all');
  };

  const handleDownloadTopicPdf = async (conceptId: string) => {
    if (downloadingId) return;
    try {
      setDownloadingId(conceptId);
      setDownloadError(null);
      const { blob, filename } = await readinessService.downloadSystemDesignPdf(conceptId);
      triggerBlobDownload(blob, filename);
    } catch (err) {
      setDownloadError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not generate the System Design PDF notes right now. Please try again.'
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDownloadModulePdf = async (modId: string) => {
    if (downloadingId) return;
    try {
      setDownloadingId(`module:${modId}`);
      setDownloadError(null);
      const { blob, filename } = await readinessService.downloadSystemDesignModulePdf(modId);
      triggerBlobDownload(blob, filename);
    } catch (err) {
      setDownloadError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not generate the Module PDF pack right now. Please try again.'
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const sanitizedDiagram = useMemo(
    () => (activeConcept?.diagramSvg ? sanitizeSvgMarkup(activeConcept.diagramSvg) : ''),
    [activeConcept?.diagramSvg]
  );

  const allQaRevealed = Boolean(
    activeConcept &&
      activeConcept.rapidQA.length > 0 &&
      activeConcept.rapidQA.every((qa) => revealedAnswers[qa.id])
  );

  const toggleRevealAllQa = () => {
    if (!activeConcept) return;
    const nextValue = !allQaRevealed;
    setRevealedAnswers((prev) => {
      const copy = { ...prev };
      for (const qa of activeConcept.rapidQA) {
        copy[qa.id] = nextValue;
      }
      return copy;
    });
  };

  const renderActionLink = (to: string, className: string, children: React.ReactNode) =>
    inRouter ? (
      <Link to={to} className={className}>
        {children}
      </Link>
    ) : (
      <a href={to} className={className}>
        {children}
      </a>
    );

  if (isLoading) {
    return (
      <div className="max-w-[1280px] mx-auto w-full pb-16 px-4 md:px-8 pt-6 space-y-6 animate-pulse">
        <div className="h-28 bg-slate-100 rounded-2xl" />
        <div className="h-64 bg-slate-100 rounded-2xl" />
        <div className="h-64 bg-slate-100 rounded-2xl" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-[1280px] mx-auto w-full px-4 md:px-8 py-12">
        <NetworkErrorPanel
          error={error instanceof Error ? error.message : 'Unable to load System Design workspace'}
          onRetry={() => void refetch()}
          variant="centered"
        />
      </div>
    );
  }

  const downloadAlert = downloadError ? (
    <div
      role="alert"
      className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-900 flex items-center justify-between gap-4"
    >
      <div className="flex items-center gap-2 min-w-0">
        <AlertTriangle size={15} className="text-rose-700 shrink-0" aria-hidden="true" />
        <span>{downloadError}</span>
      </div>
      <button
        type="button"
        onClick={() => setDownloadError(null)}
        className="text-rose-800 font-bold hover:underline shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 rounded"
      >
        Dismiss
      </button>
    </div>
  ) : null;

  // ═════════════════════════════════════════════════════════════════════════
  // VIEW 2: FULL-WIDTH TOPIC READER (Zero Left Sidebars)
  // ═════════════════════════════════════════════════════════════════════════
  if (activeConcept) {
    const topicBusy = downloadingId === activeConcept.id;
    const stepNumber =
      activeConcept.moduleOrder && activeConcept.subtopicOrder
        ? `${activeConcept.moduleOrder}.${activeConcept.subtopicOrder}`
        : `${activeIndex + 1}`;

    return (
      <div className="min-h-screen bg-slate-50/50 overflow-x-hidden">
        {/* Sticky Top Navigation Bar */}
        <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur">
          <div className="max-w-[1280px] mx-auto w-full px-4 md:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={closeTopic}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <ArrowLeft size={14} aria-hidden="true" />
                All Modules
              </button>
              <span className="text-xs font-semibold text-slate-600 truncate">
                {activeConcept.moduleOrder ? `Module ${activeConcept.moduleOrder}` : 'Module'} · {stepNumber}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!prevConcept}
                onClick={() => prevConcept && openTopic(prevConcept.id)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <ArrowLeft size={13} aria-hidden="true" />
                Prev
              </button>
              <button
                type="button"
                disabled={!nextConcept}
                onClick={() => nextConcept && openTopic(nextConcept.id)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                Next
                <ArrowRight size={13} aria-hidden="true" />
              </button>

              <button
                type="button"
                disabled={Boolean(downloadingId)}
                onClick={() => void handleDownloadTopicPdf(activeConcept.id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-1.5 text-xs font-bold text-indigo-800 hover:bg-indigo-100 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                {topicBusy ? (
                  <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Download size={14} aria-hidden="true" />
                )}
                {topicBusy ? 'Generating PDF...' : 'Download PDF Notes'}
              </button>

              <button
                type="button"
                disabled={updateMutation.isPending}
                onClick={() =>
                  updateMutation.mutate({
                    conceptId: activeConcept.id,
                    patch: { completed: !activeConcept.completed },
                  })
                }
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  activeConcept.completed
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                    : 'border-indigo-600 bg-indigo-600 text-white hover:bg-indigo-700'
                }`}
              >
                <CheckCircle2 size={14} aria-hidden="true" />
                {activeConcept.completed ? 'Mastered' : 'Mark Complete'}
              </button>
            </div>
          </div>
        </header>

        <main className="max-w-[1280px] mx-auto w-full px-4 md:px-8 py-6 pb-20 space-y-6">
          {downloadAlert}

          {/* Wide Hero Header */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-6 md:p-8 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {activeConcept.moduleTitle && (
                <span className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-800">
                  {activeConcept.moduleTitle}
                </span>
              )}
              <span
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${LEVEL_BADGE_CLASSES[activeConcept.level]}`}
              >
                {LEVEL_LABELS[activeConcept.level]}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 tabular-nums">
                <Clock size={13} aria-hidden="true" /> ~{activeConcept.estimatedMinutes} min study
              </span>
            </div>

            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight leading-snug">
              {stepNumber} · {activeConcept.title}
            </h1>
            <p className="text-sm font-medium text-slate-600">{activeConcept.subtitle}</p>
            <p className="max-w-[75ch] text-sm md:text-base text-slate-700 leading-relaxed pt-1">
              {activeConcept.summary}
            </p>
          </section>

          {/* 1. Visual Architecture Diagram */}
          {sanitizedDiagram && (
            <section
              aria-label="Architecture diagram"
              className="rounded-2xl border border-slate-200/90 bg-white p-6 md:p-8 shadow-xs space-y-4"
            >
              <div className="flex items-center gap-2">
                <Layers size={16} className="text-indigo-600 shrink-0" aria-hidden="true" />
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
                  Visual Architecture Diagram
                </h2>
              </div>
              <div
                data-testid="concept-diagram-container"
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 overflow-x-auto"
                dangerouslySetInnerHTML={{ __html: sanitizedDiagram }}
              />
            </section>
          )}

          {/* 2. Complete Study Notes (3 Columns) */}
          {activeConcept.studyNotes && (
            <section className="rounded-2xl border border-slate-200/90 bg-white p-6 md:p-8 shadow-xs space-y-4">
              <div className="flex items-center gap-2">
                <BookOpen size={16} className="text-indigo-600 shrink-0" aria-hidden="true" />
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
                  Complete Study Notes
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/45 p-5 space-y-2.5">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-indigo-900">
                    Core Deep Dive
                  </h3>
                  <ul className="space-y-2 text-xs text-slate-700 leading-relaxed list-disc pl-4">
                    {activeConcept.studyNotes.coreDeepDive.map((note, idx) => (
                      <li key={idx}>{note}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-teal-200 bg-teal-50/45 p-5 space-y-2.5">
                  <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-teal-900">
                    <TrendingUp size={13} aria-hidden="true" /> Capacity &amp; Scale Math
                  </h3>
                  <ul className="space-y-2 text-xs text-slate-700 leading-relaxed list-disc pl-4">
                    {activeConcept.studyNotes.capacityAndScale.map((note, idx) => (
                      <li key={idx}>{note}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-rose-200 bg-rose-50/45 p-5 space-y-2.5">
                  <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-rose-900">
                    <AlertTriangle size={13} aria-hidden="true" /> Failure Modes
                  </h3>
                  <ul className="space-y-2 text-xs text-slate-700 leading-relaxed list-disc pl-4">
                    {activeConcept.studyNotes.failureModes.map((note, idx) => (
                      <li key={idx}>{note}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          )}

          {/* 3. Architecture Flow + Scale Benchmarks */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-7 rounded-2xl border border-slate-200/90 bg-white p-6 md:p-8 shadow-xs space-y-4">
              <div className="flex items-center gap-2">
                <GitBranch size={16} className="text-indigo-600 shrink-0" aria-hidden="true" />
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
                  Architecture Flow Mental Model
                </h2>
              </div>
              <ol className="space-y-2.5">
                {activeConcept.architectureFlow.map((step, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs text-slate-800 leading-relaxed"
                  >
                    <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </section>

            <section className="lg:col-span-5 rounded-2xl border border-slate-200/90 bg-white p-6 md:p-8 shadow-xs space-y-4">
              <div className="flex items-center gap-2">
                <Gauge size={16} className="text-amber-700 shrink-0" aria-hidden="true" />
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
                  Scale Benchmarks
                </h2>
              </div>
              <div className="grid grid-cols-1 gap-3">
                {activeConcept.scaleBenchmarks.map((b) => (
                  <div
                    key={b.label}
                    className="rounded-xl border border-amber-200/90 bg-amber-50/45 p-4"
                  >
                    <div className="text-[11px] font-bold uppercase tracking-wider text-amber-900">
                      {b.label}
                    </div>
                    <div className="text-lg font-black text-slate-900 mt-0.5 tabular-nums">
                      {b.value}
                    </div>
                    {b.note && (
                      <p className="text-xs text-slate-700 mt-1 leading-snug">{b.note}</p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* 4. Trade-Off Comparison Matrix */}
          {activeConcept.tradeOffs.length > 0 && (
            <section className="rounded-2xl border border-slate-200/90 bg-white p-6 md:p-8 shadow-xs space-y-4">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
                Trade-Off Comparison Matrix
              </h2>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-700 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">Pattern / Option</th>
                      <th className="px-4 py-3">When to Use</th>
                      <th className="px-4 py-3">When to Avoid</th>
                      <th className="px-4 py-3">Alternative</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {activeConcept.tradeOffs.map((row) => (
                      <tr key={row.topic} className="align-top">
                        <td className="px-4 py-3.5 font-bold text-slate-900">{row.topic}</td>
                        <td className="px-4 py-3.5 text-emerald-950 bg-emerald-50/40">
                          {row.whenToUse}
                        </td>
                        <td className="px-4 py-3.5 text-rose-950 bg-rose-50/40">
                          {row.whenToAvoid}
                        </td>
                        <td className="px-4 py-3.5 text-slate-700">
                          {row.alternative || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* 5. Curated YouTube Watch Cards */}
          {activeConcept.youtubeLinks && activeConcept.youtubeLinks.length > 0 && (
            <section className="rounded-2xl border border-slate-200/90 bg-white p-6 md:p-8 shadow-xs space-y-4">
              <div className="flex items-center gap-2">
                <PlayCircle size={16} className="text-rose-700 shrink-0" aria-hidden="true" />
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
                  Curated YouTube Deep-Dive Talks
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activeConcept.youtubeLinks.map((yt) => (
                  <div
                    key={`${yt.channel}-${yt.title}`}
                    className="rounded-xl border border-rose-200 bg-rose-50/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <span className="inline-flex items-center rounded-md bg-rose-700 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                        {yt.channel}
                      </span>
                      <div className="text-sm font-bold text-slate-900 leading-snug">
                        {yt.title}
                      </div>
                      {yt.focus && (
                        <div className="text-xs text-slate-700">{yt.focus}</div>
                      )}
                    </div>
                    <a
                      href={safeYouTubeHref(yt.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Watch Video: ${yt.title}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                    >
                      Watch Video
                      <ArrowUpRight size={14} aria-hidden="true" />
                    </a>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 6. Interview Questions & Model Answers */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-6 md:p-8 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-indigo-600 shrink-0" aria-hidden="true" />
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
                  Interview Questions &amp; Model Answers ({activeConcept.rapidQA.length})
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {activeConcept.rapidQA.length > 0 && (
                  <button
                    type="button"
                    onClick={toggleRevealAllQa}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-800 hover:bg-indigo-100 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    {allQaRevealed ? <EyeOff size={13} /> : <Eye size={13} />}
                    {allQaRevealed ? 'Hide All Answers' : 'Reveal All Answers'}
                  </button>
                )}

                <span className="text-xs font-semibold text-slate-600 ml-1">
                  Topic Recall:
                </span>
                <button
                  type="button"
                  disabled={updateMutation.isPending}
                  onClick={() =>
                    updateMutation.mutate({
                      conceptId: activeConcept.id,
                      patch: { confidence: 'got_it', completed: true },
                    })
                  }
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    activeConcept.confidence === 'got_it'
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <CheckCircle2 size={13} /> Got It
                </button>
                <button
                  type="button"
                  disabled={updateMutation.isPending}
                  onClick={() =>
                    updateMutation.mutate({
                      conceptId: activeConcept.id,
                      patch: { confidence: 'revise_again' },
                    })
                  }
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    activeConcept.confidence === 'revise_again'
                      ? 'border-amber-300 bg-amber-50 text-amber-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <RotateCcw size={13} /> Revise Again
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {activeConcept.rapidQA.map((qa, i) => {
                const revealed = Boolean(revealedAnswers[qa.id]);
                return (
                  <div
                    key={qa.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <p className="text-sm font-bold text-slate-900 flex-1 min-w-0">
                        Q{i + 1}. {qa.question}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setRevealedAnswers((prev) => ({
                            ...prev,
                            [qa.id]: !prev[qa.id],
                          }))
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-800 hover:bg-indigo-100 transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                      >
                        {revealed ? <EyeOff size={13} /> : <Eye size={13} />}
                        {revealed ? 'Hide Answer' : 'Reveal Answer'}
                      </button>
                    </div>
                    {revealed && (
                      <div className="rounded-lg border border-slate-200 bg-white p-4 text-xs md:text-sm text-slate-800 leading-relaxed">
                        {qa.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* 7. Whiteboard Practice Bar */}
          <section className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <div className="text-xs font-extrabold uppercase tracking-wider text-indigo-800">
                Design Whiteboard Exercise
              </div>
              <p className="text-sm font-medium text-slate-800 leading-relaxed max-w-[75ch]">
                {activeConcept.practicePrompt}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {renderActionLink(
                `/focus?mission=${encodeURIComponent(activeConcept.title)}&duration=25&mode=core`,
                'inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
                <>
                  <Clock size={14} aria-hidden="true" />
                  Start 25m Focus
                </>
              )}
              {isEnabled(INTERVIEW_STUDIO_FLAG) &&
                renderActionLink(
                  INTERVIEW_STUDIO_PATH,
                  'inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
                  <>
                    <MessageSquare size={14} aria-hidden="true" className="text-indigo-600" />
                    Mock Interview
                  </>
                )}
            </div>
          </section>
        </main>
      </div>
    );
  }

  // ═════════════════════════════════════════════════════════════════════════
  // VIEW 1: CURRICULUM OVERVIEW HUB (7-Module Full-Width Bento Roadmap)
  // ═════════════════════════════════════════════════════════════════════════
  return (
    <div className="min-h-screen bg-slate-50/50 overflow-x-hidden">
      <div className="max-w-[1280px] mx-auto w-full pb-20 px-4 md:px-8 pt-6 space-y-6">
        {/* Compact Hero Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <WorkspaceHeader
            domain="System Design"
            title="System Design Concepts"
            coreQuestion="How do I design scalable, fault-tolerant architectures from first principles?"
            icon={<Layers size={22} />}
            accentColor="#4F46E5"
          />

          <div className="rounded-2xl border border-indigo-200 bg-white px-5 py-3 shadow-xs self-start md:self-auto shrink-0 min-w-[230px]">
            <div className="flex items-center justify-between gap-3 text-[11px] font-bold uppercase tracking-wider text-slate-600">
              <span>Curriculum Mastery</span>
              <span className="text-indigo-700 tabular-nums">
                {data.summary.progressPercent}%
              </span>
            </div>
            <div className="text-sm font-black text-slate-900 mt-0.5 tabular-nums">
              {data.summary.completedConcepts} / {data.summary.totalConcepts} mastered
            </div>
            <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                style={{ width: `${data.summary.progressPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Search & Level Filter Bar */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search modules, protocols, caching, sharding, or case studies..."
                aria-label="Search modules, protocols, caching, sharding, or case studies..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-4 py-2 text-xs font-medium text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div
              className="flex flex-wrap items-center gap-1.5"
              role="tablist"
              aria-label="Difficulty levels"
            >
              {LEVEL_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={levelFilter === tab.id}
                  onClick={() => setLevelFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    levelFilter === tab.id
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:text-slate-900 hover:bg-slate-200/70'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {downloadAlert}

        {/* Empty State or 7-Module Bento Roadmap */}
        {moduleSections.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-3">
            <p className="text-base font-bold text-slate-800">
              No matching System Design topics found.
            </p>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              Clear your search query or reset the difficulty filter to browse all modules.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {moduleSections.map((mod) => {
              const modBusy = downloadingId === `module:${mod.moduleId}`;
              const pct =
                mod.totalCount > 0 ? Math.round((mod.completedCount / mod.totalCount) * 100) : 0;

              return (
                <section
                  key={mod.moduleId}
                  aria-label={mod.moduleTitle}
                  className="rounded-2xl border border-slate-200/90 bg-white p-6 md:p-7 shadow-xs space-y-5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center rounded-lg bg-slate-900 px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                          M{mod.moduleOrder}
                        </span>
                        <h2 className="text-base md:text-lg font-extrabold text-slate-900 tracking-tight">
                          {mod.moduleTitle}
                        </h2>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-semibold text-slate-600 tabular-nums">
                          {mod.completedCount} / {mod.totalCount} mastered ({pct}%)
                        </span>
                        <div className="w-28 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {mod.moduleId !== 'general' && (
                      <button
                        type="button"
                        disabled={Boolean(downloadingId)}
                        onClick={() => void handleDownloadModulePdf(mod.moduleId)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-800 hover:bg-indigo-100 transition-colors whitespace-nowrap self-start sm:self-auto cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                      >
                        {modBusy ? (
                          <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                        ) : (
                          <FileText size={14} aria-hidden="true" />
                        )}
                        {modBusy ? 'Generating PDF...' : 'Module PDF'}
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {mod.items.map((item, idx) => {
                      const code =
                        item.moduleOrder && item.subtopicOrder
                          ? `${item.moduleOrder}.${item.subtopicOrder}`
                          : `${mod.moduleOrder}.${idx + 1}`;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => openTopic(item.id)}
                          className="group text-left rounded-xl border border-slate-200 bg-slate-50/40 p-5 hover:border-indigo-300 hover:bg-indigo-50/35 transition-all flex flex-col justify-between gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                        >
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                <span className="rounded-md bg-slate-200/80 px-2 py-0.5 text-[11px] font-extrabold text-slate-800 tabular-nums">
                                  {code}
                                </span>
                                <span
                                  className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${LEVEL_BADGE_CLASSES[item.level]}`}
                                >
                                  {LEVEL_LABELS[item.level]}
                                </span>
                              </div>
                              {item.completed && (
                                <CheckCircle2
                                  size={16}
                                  className="text-emerald-600 shrink-0"
                                  aria-label="Mastered"
                                />
                              )}
                            </div>

                            <h3 className="text-sm font-bold text-slate-900 group-hover:text-indigo-800 leading-snug">
                              {item.title}
                            </h3>

                            <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                              {item.summary}
                            </p>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 text-[11px] font-semibold text-slate-600">
                            <span className="tabular-nums">
                              ~{item.estimatedMinutes}m · {item.rapidQA.length} Q&amp;As
                            </span>
                            <span className="inline-flex items-center gap-1 text-indigo-700 group-hover:translate-x-0.5 transition-transform">
                              Open Topic
                              <ArrowRight size={12} aria-hidden="true" />
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default SystemDesignPage;
