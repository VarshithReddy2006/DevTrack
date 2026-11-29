import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Layers } from 'lucide-react';
import { WorkspaceHeader } from '../../features/readiness/components/WorkspaceHeader';
import { ConceptWorkspaceShell } from '../../features/readiness/components/ConceptWorkspaceShell';
import { RevisionHandbookBanner } from '../../features/readiness/components/RevisionHandbookBanner';
import { NetworkErrorPanel } from '../../components/shared/NetworkErrorPanel';
import {
  readinessService,
  type ConceptConfidence,
  type ConceptLevel,
  type ConceptWorkspaceResponse,
  type RevisionSubjectEntry,
} from '../../services/readinessService';

type LevelFilter = 'all' | ConceptLevel;

const LEVEL_TABS: Array<{ id: LevelFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' },
  { id: 'case-study', label: 'Case Studies' },
];

const SystemDesignPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const { data, isLoading, error, refetch } = useQuery<ConceptWorkspaceResponse>({
    queryKey: ['conceptWorkspace', 'system-design'],
    queryFn: ({ signal }) => readinessService.getConceptWorkspace('system-design', { signal }),
    staleTime: 60_000,
  });

  const revisionQuery = useQuery<RevisionSubjectEntry[]>({
    queryKey: ['revisionNotesCatalog'],
    queryFn: ({ signal }) => readinessService.getRevisionNotesCatalog({ signal }),
    staleTime: 5 * 60_000,
    retry: false,
  });

  const sdHandbook = useMemo(
    () => (revisionQuery.data ?? []).filter((s) => s.slug === 'system-design'),
    [revisionQuery.data]
  );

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

  const filteredConcepts = useMemo(() => {
    const concepts = data?.concepts ?? [];
    const q = searchQuery.trim().toLowerCase();
    return concepts.filter((item) => {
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
  }, [data?.concepts, levelFilter, searchQuery]);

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

  return (
    <ConceptWorkspaceShell
      domain="system-design"
      concepts={data.concepts}
      filteredConcepts={filteredConcepts}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      searchPlaceholder="Search modules, protocols, caching, sharding, or case studies..."
      diagramHeading="Visual Architecture Diagram"
      capacityHeading="Capacity & Scale Math"
      failureHeading="Failure Modes"
      flowHeading="Architecture Flow Mental Model"
      benchmarkHeading="Scale Benchmarks"
      drillHeading="Design Whiteboard Exercise"
      modulePdfLabel="Module PDF"
      focusMinutes={25}
      focusButtonLabel="Start 25m Focus"
      interviewButtonLabel="Mock Interview"
      emptyTitle="No matching System Design topics found."
      emptyDescription="Clear your search query or reset the difficulty filter to browse all modules."
      onResetFilters={() => {
        setSearchQuery('');
        setLevelFilter('all');
      }}
      isUpdating={updateMutation.isPending}
      onUpdateConcept={(conceptId, patch) => updateMutation.mutate({ conceptId, patch })}
      onDownloadTopicPdf={(conceptId) => readinessService.downloadSystemDesignPdf(conceptId)}
      onDownloadModulePdf={(moduleId) => readinessService.downloadSystemDesignModulePdf(moduleId)}
      bannerSlot={
        sdHandbook.length > 0 ? <RevisionHandbookBanner subjects={sdHandbook} /> : undefined
      }
      heroSlot={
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
      }
      filterControls={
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
      }
    />
  );
};

export default SystemDesignPage;
