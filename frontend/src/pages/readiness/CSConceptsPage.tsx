import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Cpu, Info } from 'lucide-react';
import { WorkspaceHeader } from '../../features/readiness/components/WorkspaceHeader';
import { ConceptWorkspaceShell } from '../../features/readiness/components/ConceptWorkspaceShell';
import { RevisionHandbookBanner } from '../../features/readiness/components/RevisionHandbookBanner';
import { NetworkErrorPanel } from '../../components/shared/NetworkErrorPanel';
import {
  readinessService,
  type ConceptConfidence,
  type ConceptLevel,
  type ConceptWorkspaceResponse,
  type CsSubTrack,
  type RevisionSubjectEntry,
  type RevisionSubjectSlug,
} from '../../services/readinessService';

type SubTrackFilter = 'core-all' | CsSubTrack;
type TierFilter = 'all' | ConceptLevel;

const DS_OPT_IN_STORAGE_KEY = 'devtrack:cs-concepts:include-distributed-systems';

function readInitialOptIn(): boolean {
  try {
    return window.localStorage.getItem(DS_OPT_IN_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

const SUBTRACK_TABS: Array<{ id: SubTrackFilter; label: string }> = [
  { id: 'core-all', label: 'All Core CS' },
  { id: 'oops', label: 'OOPs & LLD' },
  { id: 'os', label: 'OS' },
  { id: 'dbms', label: 'DBMS & SQL' },
  { id: 'networks', label: 'Networks' },
  { id: 'distributed-systems', label: 'Distributed Systems (Optional)' },
  { id: 'behavioral', label: 'Behavioral' },
];

const TIER_FILTERS: Array<{ id: TierFilter; label: string }> = [
  { id: 'all', label: 'All Tiers' },
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' },
  { id: 'case-study', label: 'Case Studies' },
];

const CSConceptsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [includeDistributed, setIncludeDistributed] = useState<boolean>(readInitialOptIn);
  const [subTrackFilter, setSubTrackFilter] = useState<SubTrackFilter>('core-all');
  const [tierFilter, setTierFilter] = useState<TierFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const { data, isLoading, error, refetch } = useQuery<ConceptWorkspaceResponse>({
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

  const activeHandbooks = useMemo<RevisionSubjectEntry[]>(() => {
    const all = revisionQuery.data ?? [];
    if (all.length === 0) return [];
    const trackToSlug: Partial<Record<CsSubTrack, RevisionSubjectSlug>> = {
      oops: 'oops-lld',
      os: 'operating-systems',
      dbms: 'dbms-sql',
      networks: 'computer-networks',
    };
    if (subTrackFilter === 'core-all') {
      const coreSlugs = new Set<RevisionSubjectSlug>([
        'oops-lld',
        'operating-systems',
        'dbms-sql',
        'computer-networks',
      ]);
      return all.filter((s) => coreSlugs.has(s.slug));
    }
    const targetSlug = trackToSlug[subTrackFilter];
    return targetSlug ? all.filter((s) => s.slug === targetSlug) : [];
  }, [revisionQuery.data, subTrackFilter]);

  const updateMutation = useMutation({
    mutationFn: ({
      conceptId,
      patch,
    }: {
      conceptId: string;
      patch: { completed?: boolean; confidence?: ConceptConfidence | null };
    }) => readinessService.updateConceptProgress('cs-concepts', conceptId, patch),
    onSuccess: (updated) => {
      queryClient.setQueryData(['conceptWorkspace', 'cs-concepts'], updated);
      void queryClient.invalidateQueries({ queryKey: ['placementRadar'] });
    },
  });

  const toggleIncludeDistributed = () => {
    setIncludeDistributed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(DS_OPT_IN_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      if (!next && subTrackFilter === 'distributed-systems') {
        setSubTrackFilter('core-all');
      }
      return next;
    });
  };

  const handleSubTrackSelect = (nextTrack: SubTrackFilter) => {
    setSubTrackFilter(nextTrack);
    if (nextTrack === 'distributed-systems' && !includeDistributed) {
      setIncludeDistributed(true);
      try {
        window.localStorage.setItem(DS_OPT_IN_STORAGE_KEY, 'true');
      } catch {
        // Ignore storage errors
      }
    }
  };

  const filteredConcepts = useMemo(() => {
    const concepts = data?.concepts ?? [];
    const q = searchQuery.trim().toLowerCase();
    return concepts.filter((item) => {
      const isBehavioralItem = Boolean(item.isBehavioral || item.subTrack === 'behavioral');
      if (item.isOptional && !includeDistributed && subTrackFilter !== 'distributed-systems') {
        return false;
      }
      if (subTrackFilter === 'core-all') {
        if (isBehavioralItem) return false;
        if (item.isOptional && !includeDistributed) return false;
      } else if (item.subTrack !== subTrackFilter) {
        return false;
      }
      if (tierFilter !== 'all' && item.level !== tierFilter) return false;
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
  }, [data?.concepts, includeDistributed, subTrackFilter, tierFilter, searchQuery]);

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
          error={error instanceof Error ? error.message : 'Unable to load CS Concepts workspace'}
          onRetry={() => void refetch()}
          variant="centered"
        />
      </div>
    );
  }

  const behavioralTotal = data.summary.behavioralTotal ?? 0;
  const behavioralCompleted = data.summary.behavioralCompleted ?? 0;

  return (
    <ConceptWorkspaceShell
      domain="cs-concepts"
      concepts={data.concepts}
      filteredConcepts={filteredConcepts}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search OOPs & LLD, OS, DBMS/SQL, Networks, Distributed Systems, or Behavioral..."
      diagramHeading="Visual Internals Diagram"
      capacityHeading="Complexity, Scale & Practical Notes"
      failureHeading="Common Pitfalls & Failure Modes"
      flowHeading="Core Concept Breakdown"
      benchmarkHeading="Performance & Systems Benchmarks"
      drillHeading="Hands-On Coding / Design Drill"
      modulePdfLabel="Module PDF"
      focusMinutes={20}
      focusButtonLabel="Start 20m Focus"
      interviewButtonLabel="Practice Interview"
      emptyTitle="No matching CS or Behavioral topics found."
      emptyDescription="Clear your search query or reset subject and difficulty filters to browse all modules."
      onResetFilters={() => {
        setSearchQuery('');
        setTierFilter('all');
        setSubTrackFilter('core-all');
      }}
      isUpdating={updateMutation.isPending}
      onUpdateConcept={(conceptId, patch) => updateMutation.mutate({ conceptId, patch })}
      onDownloadTopicPdf={(conceptId) =>
        readinessService.downloadConceptPdf('cs-concepts', conceptId)
      }
      onDownloadModulePdf={(moduleId) =>
        readinessService.downloadConceptModulePdf('cs-concepts', moduleId)
      }
      heroSlot={
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <WorkspaceHeader
            domain="Core CS & Interviews"
            title="CS Concepts"
            coreQuestion="How strong are my OOPs/LLD, OS, DBMS/SQL, Networking & behavioral fundamentals?"
            icon={<Cpu size={22} />}
            accentColor="#0F766E"
          />

          <div className="flex flex-wrap items-center gap-3 self-start lg:self-auto">
            {/* Strict Core CS Progress (OOPs + OS + DBMS + Networks) */}
            <div className="rounded-2xl border border-teal-200 bg-white px-4 py-2.5 shadow-xs min-w-[215px]">
              <div className="flex items-center justify-between gap-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <span>Core CS Readiness</span>
                <span className="text-teal-700 tabular-nums">
                  {data.summary.coreCompleted} / {data.summary.coreTotal} (
                  {data.summary.coreProgressPercent}%)
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-teal-600 transition-all duration-300"
                  style={{ width: `${data.summary.coreProgressPercent}%` }}
                />
              </div>
            </div>

            {/* Behavioral Radar Readiness Card */}
            {behavioralTotal > 0 && (
              <button
                type="button"
                onClick={() => handleSubTrackSelect('behavioral')}
                className="rounded-2xl border border-amber-200 bg-white px-3.5 py-2.5 shadow-xs text-left hover:bg-amber-50/50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
              >
                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                  Behavioral Radar
                </div>
                <div className="text-xs font-bold text-slate-800 mt-0.5 tabular-nums">
                  {behavioralCompleted} / {behavioralTotal} prepped
                </div>
              </button>
            )}

            {/* Optional Bonus Badge */}
            {data.summary.optionalTotal > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-xs">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Distributed Bonus (Optional)
                </div>
                <div className="text-xs font-bold text-slate-700 mt-0.5 tabular-nums">
                  {data.summary.optionalCompleted} / {data.summary.optionalTotal} explored
                </div>
              </div>
            )}

            {/* Explicit Opt-In Switch */}
            <button
              type="button"
              role="switch"
              aria-checked={includeDistributed}
              onClick={toggleIncludeDistributed}
              className={`inline-flex items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                includeDistributed
                  ? 'border-teal-300 bg-teal-50 text-teal-900'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span
                className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                  includeDistributed ? 'border-teal-600 bg-teal-600' : 'border-slate-300 bg-white'
                }`}
              >
                {includeDistributed && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
              </span>
              Include Distributed Systems (Optional · Advanced)
            </button>
          </div>
        </div>
      }
      bannerSlot={
        <div className="space-y-3">
          <div className="rounded-2xl border border-teal-200/80 bg-teal-50/70 px-4 py-3 flex items-start sm:items-center gap-3 text-xs text-teal-950">
            <Info size={16} className="text-teal-700 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <p className="leading-relaxed">
              <strong>Additional deep-dive track</strong> — explore Distributed Systems if interested
              in backend infrastructure or senior systems roles; optional for Core CS readiness (never
              penalizes your Core CS radar score). Behavioral mastery feeds Placement Radar&apos;s
              dedicated Behavioral axis safely.
            </p>
          </div>
          {activeHandbooks.length > 0 && (
            <RevisionHandbookBanner
              subjects={activeHandbooks}
              label="Core CS Revision Handbooks (Watermarked PDFs)"
            />
          )}
        </div>
      }
      filterControls={
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="CS tracks">
            {SUBTRACK_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={subTrackFilter === tab.id}
                onClick={() => handleSubTrackSelect(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  subTrackFilter === tab.id
                    ? tab.id === 'distributed-systems'
                      ? 'bg-teal-700 text-white shadow-xs'
                      : tab.id === 'behavioral'
                        ? 'bg-amber-700 text-white shadow-xs'
                        : 'bg-indigo-600 text-white shadow-xs'
                    : tab.id === 'distributed-systems'
                      ? 'bg-teal-50 border border-teal-200 text-teal-800 hover:bg-teal-100'
                      : tab.id === 'behavioral'
                        ? 'bg-amber-50 border border-amber-200 text-amber-900 hover:bg-amber-100'
                        : 'bg-slate-100/80 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
              Tier:
            </span>
            {TIER_FILTERS.map((tier) => (
              <button
                key={tier.id}
                type="button"
                onClick={() => setTierFilter(tier.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 ${
                  tierFilter === tier.id
                    ? 'bg-slate-800 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {tier.label}
              </button>
            ))}
          </div>
        </div>
      }
    />
  );
};

export default CSConceptsPage;
