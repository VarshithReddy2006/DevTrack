import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FileText, Layers, Loader2 } from 'lucide-react';
import { WorkspaceHeader } from '../../features/readiness/components/WorkspaceHeader';
import { ConceptWorkspaceShell } from '../../features/readiness/components/ConceptWorkspaceShell';
import { NetworkErrorPanel } from '../../components/shared/NetworkErrorPanel';
import {
  readinessService,
  type ConceptConfidence,
  type ConceptLevel,
  type ConceptWorkspaceResponse,
} from '../../services/readinessService';

type LevelFilter = 'all' | ConceptLevel;

const LEVEL_TABS: Array<{ id: LevelFilter; label: string }> = [
  { id: 'all', label: 'All Levels' },
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' },
  { id: 'case-study', label: 'Case Studies' },
];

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
  const [moduleFilter, setModuleFilter] = useState<string>('all');
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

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

  const modules = useMemo(() => {
    const concepts = data?.concepts ?? [];
    const map = new Map<string, { id: string; title: string; order: number; count: number }>();
    for (const c of concepts) {
      if (!c.moduleId || !c.moduleTitle) continue;
      const existing = map.get(c.moduleId);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(c.moduleId, {
          id: c.moduleId,
          title: c.moduleTitle,
          order: c.moduleOrder ?? 99,
          count: 1,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.order - b.order);
  }, [data?.concepts]);

  const filteredConcepts = useMemo(() => {
    const concepts = data?.concepts ?? [];
    return concepts.filter((item) => {
      if (moduleFilter !== 'all' && item.moduleId !== moduleFilter) return false;
      if (levelFilter !== 'all' && item.level !== levelFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        return (
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.summary.toLowerCase().includes(q) ||
          (item.moduleTitle ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [data?.concepts, moduleFilter, levelFilter, searchQuery]);

  const handleDownloadTopicPdf = async (conceptId: string) => {
    if (downloadingId) return;
    try {
      setDownloadingId(conceptId);
      setDownloadError(null);
      const { blob, filename } = await readinessService.downloadSystemDesignPdf(conceptId);
      triggerBlobDownload(blob, filename);
    } catch (err) {
      console.error('Failed to download system design PDF', err);
      setDownloadError('Could not generate the System Design PDF notes right now. Please try again.');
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
      console.error('Failed to download system design module PDF', err);
      setDownloadError('Could not generate the Module PDF pack right now. Please try again.');
    } finally {
      setDownloadingId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-[1400px] mx-auto w-full pb-16 px-4 md:px-6 space-y-6 animate-pulse">
        <div className="h-24 bg-slate-100 rounded-2xl" />
        <div className="h-96 bg-slate-100 rounded-2xl" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-[1400px] mx-auto w-full px-4 md:px-6 py-10">
        <NetworkErrorPanel
          error={error instanceof Error ? error.message : 'Unable to load System Design workspace'}
          onRetry={() => void refetch()}
          variant="centered"
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/40 overflow-x-hidden">
      <div className="max-w-[1400px] mx-auto w-full pb-20 px-4 md:px-8 space-y-6">
        <div className="pt-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <WorkspaceHeader
            domain="System Design"
            title="System Design Concepts"
            coreQuestion="How do I design scalable, fault-tolerant architectures from first principles?"
            icon={<Layers size={22} />}
            accentColor="#4F46E5"
          />

          <div className="inline-flex items-center gap-3 rounded-2xl border border-indigo-200 bg-white px-4 py-2.5 shadow-xs self-start md:self-auto shrink-0">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Architecture Mastery
              </div>
              <div className="text-sm font-black text-slate-900 tabular-nums">
                {data.summary.completedConcepts} / {data.summary.totalConcepts} concepts mastered ({data.summary.progressPercent}%)
              </div>
            </div>
          </div>
        </div>

        {downloadError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800 flex items-center justify-between gap-3"
          >
            <span>{downloadError}</span>
            <button
              type="button"
              onClick={() => setDownloadError(null)}
              className="text-rose-700 font-bold hover:underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        <ConceptWorkspaceShell
          concepts={data.concepts}
          filteredConcepts={filteredConcepts}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search modules, protocols, caching, sharding, or case studies..."
          flowHeading="Architecture Flow Mental Model"
          matrixHeading="Trade-Off Matrix"
          benchmarkHeading="Scale Benchmarks"
          focusMinutes={25}
          focusButtonLabel="Start 25m Focus"
          interviewButtonLabel="Mock Interview"
          isUpdating={updateMutation.isPending}
          groupByModule={modules.length > 0}
          headerActions={(concept) => {
            const busy = downloadingId === concept.id;
            return (
              <button
                type="button"
                disabled={Boolean(downloadingId)}
                onClick={() => void handleDownloadTopicPdf(concept.id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                {busy ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Download size={14} />
                )}
                {busy ? 'Generating PDF...' : 'Download PDF Notes'}
              </button>
            );
          }}
          onUpdateConcept={(conceptId, patch) =>
            updateMutation.mutate({ conceptId, patch })
          }
          filterControls={
            <div className="space-y-3">
              {modules.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div
                    className="flex flex-wrap items-center gap-1.5"
                    role="tablist"
                    aria-label="Curriculum modules"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={moduleFilter === 'all'}
                      onClick={() => setModuleFilter('all')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        moduleFilter === 'all'
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
                      }`}
                    >
                      All Modules ({data.concepts.length})
                    </button>
                    {modules.map((mod) => (
                      <button
                        key={mod.id}
                        type="button"
                        role="tab"
                        aria-selected={moduleFilter === mod.id}
                        onClick={() => setModuleFilter(mod.id)}
                        title={mod.title}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          moduleFilter === mod.id
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'bg-slate-100/80 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
                        }`}
                      >
                        M{mod.order} ({mod.count})
                      </button>
                    ))}
                  </div>

                  {moduleFilter !== 'all' && (
                    <button
                      type="button"
                      disabled={Boolean(downloadingId)}
                      onClick={() => void handleDownloadModulePdf(moduleFilter)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                    >
                      {downloadingId === `module:${moduleFilter}` ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <FileText size={13} />
                      )}
                      Download Module PDF
                    </button>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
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
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        levelFilter === tab.id
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'bg-slate-100/80 text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          }
        />
      </div>
    </div>
  );
};

export default SystemDesignPage;
