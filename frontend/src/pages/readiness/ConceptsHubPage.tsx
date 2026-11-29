import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, FileText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { NetworkErrorPanel } from '../../components/shared/NetworkErrorPanel';
import {
  CORE_SUBJECTS,
  filterAndSortSubjectConcepts,
} from '../../features/readiness/utils/conceptHelpers';
import {
  readinessService,
  type ConceptWorkspaceResponse,
  type RevisionSubjectEntry,
} from '../../services/readinessService';

const ConceptsHubPage: React.FC = () => {
  const sdQuery = useQuery<ConceptWorkspaceResponse>({
    queryKey: ['conceptWorkspace', 'system-design'],
    queryFn: ({ signal }) => readinessService.getConceptWorkspace('system-design', { signal }),
    staleTime: 60_000,
  });

  const csQuery = useQuery<ConceptWorkspaceResponse>({
    queryKey: ['conceptWorkspace', 'cs-concepts'],
    queryFn: ({ signal }) => readinessService.getConceptWorkspace('cs-concepts', { signal }),
    staleTime: 60_000,
  });

  const revisionQuery = useQuery<RevisionSubjectEntry[]>({
    queryKey: ['revisionNotesCatalog'],
    queryFn: ({ signal }) => readinessService.getRevisionNotesCatalog({ signal }),
    staleTime: 5 * 60_000,
    retry: false,
  });

  const subjectCards = useMemo(() => {
    const sdConcepts = sdQuery.data?.concepts ?? [];
    const csConcepts = csQuery.data?.concepts ?? [];
    const handbooksBySlug = new Map(
      (revisionQuery.data ?? []).map((entry) => [entry.slug, entry])
    );

    return CORE_SUBJECTS.map((config) => {
      const pool = config.domain === 'system-design' ? sdConcepts : csConcepts;
      const scoped = filterAndSortSubjectConcepts(pool, config);
      const total = scoped.length > 0 ? scoped.length : config.defaultTopicCount;
      const completed = scoped.filter((c) => c.completed).length;
      const pageCount = handbooksBySlug.get(config.slug)?.pageCount ?? config.defaultPageCount;

      return {
        ...config,
        completed,
        total,
        pageCount,
        metaLine: `${completed}/${total} mastered · ${pageCount}p PDF`,
      };
    });
  }, [sdQuery.data?.concepts, csQuery.data?.concepts, revisionQuery.data]);

  const overallMastery = useMemo(() => {
    const total = subjectCards.reduce((sum, s) => sum + s.total, 0);
    const completed = subjectCards.reduce((sum, s) => sum + s.completed, 0);
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { completed, total, percent };
  }, [subjectCards]);

  const isLoading = sdQuery.isLoading || csQuery.isLoading;
  const bothFailed = Boolean(sdQuery.error && csQuery.error);

  if (isLoading) {
    return (
      <div className="max-w-6xl mx-auto w-full px-4 md:px-8 py-8 space-y-6 animate-pulse">
        <div className="h-20 bg-slate-100 rounded-xl border border-slate-200" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[...Array(6)].map((_, idx) => (
            <div key={idx} className="h-44 bg-slate-100 rounded-xl border border-slate-200" />
          ))}
        </div>
      </div>
    );
  }

  if (bothFailed) {
    return (
      <div className="max-w-5xl mx-auto w-full px-4 md:px-8 py-12">
        <NetworkErrorPanel
          error={
            sdQuery.error instanceof Error
              ? sdQuery.error.message
              : 'Unable to load System Design & CS Core Concepts'
          }
          onRetry={() => {
            void sdQuery.refetch();
            void csQuery.refetch();
          }}
          variant="centered"
        />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto w-full px-4 md:px-8 py-8 pb-20 space-y-8">
      {/* Editorial Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div className="space-y-2">
          <Link
            to="/readiness"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-700 transition-colors"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            Readiness
          </Link>
          <h1 className="text-2xl md:text-3xl font-black tracking-tight text-slate-900">
            System Design &amp; CS Core Concepts
          </h1>
          <p className="text-sm text-slate-600">
            Sequential study tracks across five interview foundations and downloadable email-watermarked handbooks.
          </p>
        </div>

        <div
          aria-label="Overall concept mastery"
          className="inline-flex items-center gap-3 self-start md:self-auto rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 tabular-nums shrink-0"
        >
          <span>
            <strong className="text-slate-900 font-black">
              {overallMastery.completed} / {overallMastery.total}
            </strong>{' '}
            mastered
          </span>
          <span className="h-3.5 w-px bg-slate-200" aria-hidden="true" />
          <span className="text-indigo-700 font-bold">{overallMastery.percent}%</span>
        </div>
      </header>

      {/* 3x2 Minimal Editorial Subject Grid */}
      <section aria-label="Core subjects">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {subjectCards.map((card) => (
            <Link
              key={card.slug}
              to={`/readiness/concepts/${card.slug}`}
              className="group bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5 transition-colors hover:border-slate-300 hover:bg-slate-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              style={{ borderLeft: `3px solid ${card.stripeColor}` }}
            >
              <div className="space-y-2">
                <h2 className="text-base font-extrabold text-slate-900 group-hover:text-indigo-700 transition-colors">
                  {card.title}
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">{card.tagline}</p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs">
                <span className="font-semibold text-slate-700 tabular-nums">{card.metaLine}</span>
                <ArrowRight
                  size={14}
                  className="text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all shrink-0"
                  aria-hidden="true"
                />
              </div>
            </Link>
          ))}

          {/* 6th Card: Revision Notes & PDFs Vault */}
          <Link
            to="/readiness/concepts/revision-notes"
            className="group bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5 transition-colors hover:border-slate-300 hover:bg-slate-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            style={{ borderLeft: '3px solid #FBBF24' }}
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-extrabold text-slate-900 group-hover:text-indigo-700 transition-colors">
                  Revision Notes &amp; PDFs
                </h2>
                <FileText size={15} className="text-amber-600 shrink-0" aria-hidden="true" />
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                5 Handbooks · View &amp; Download Email-Watermarked PDFs + Video Links
              </p>
            </div>

            <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs">
              <span className="font-semibold text-slate-700">Open PDF Vault</span>
              <ArrowRight
                size={14}
                className="text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all shrink-0"
                aria-hidden="true"
              />
            </div>
          </Link>
        </div>
      </section>
    </div>
  );
};

export default ConceptsHubPage;
