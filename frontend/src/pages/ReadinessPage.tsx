import { PlacementRadarPanel } from '../features/readiness/components/PlacementRadarPanel';
import React from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '@clerk/clerk-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Code2, Layers, Map, MessageSquare, Target, Flame, RefreshCw } from 'lucide-react';
import axiosClient from '../utils/axiosClient';
import { NetworkErrorPanel } from '../components/shared/NetworkErrorPanel';
import { useReadinessData } from '../features/readiness/hooks/useReadinessData';
import { ReadinessHero } from '../features/readiness/components/ReadinessHero';
import { DomainCard, type DomainQuickLink } from '../features/readiness/components/DomainCard';
import type { PlacementRadarReport } from '../features/readiness/placementRadar';
import { shouldRetryQuery } from '../lib/queryClient';
import { useFeatureFlags } from '../features/flags/hooks/useFeatureFlags';
import { INTERVIEW_STUDIO_FLAG, INTERVIEW_STUDIO_PATH } from '../features/interview/interview';

function parseWeakRadarLinks(radar?: PlacementRadarReport | null): {
  links: DomainQuickLink[];
  labels: string[];
} {
  if (!radar?.axes) return { links: [], labels: [] };
  const dsaEvidence = radar.axes
    .filter((a) => a.key === 'structures' || a.key === 'algorithms')
    .flatMap((a) => a.evidence);

  const parsed: Array<{ label: string; slug: string; score: number }> = [];
  for (const item of dsaEvidence) {
    const match = /^([^:]+):\s*(\d+)\s*\/\s*100$/i.exec(item.trim());
    if (!match) continue;
    const label = match[1]!.trim();
    const score = Number(match[2]);
    const slug = label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    parsed.push({ label, slug, score });
  }

  const weak = parsed.sort((a, b) => a.score - b.score).slice(0, 2);
  return {
    links: weak.map((w) => ({
      label: `${w.label} (${w.score}%)`,
      to: `/readiness/dsa?topic=${encodeURIComponent(w.slug)}`,
    })),
    labels: weak.map((w) => `${w.label} (${w.score}/100)`),
  };
}

const ReadinessPage: React.FC = () => {
  const { userId, isSignedIn, isLoaded } = useAuth();
  const { data, loading, error, refetch } = useReadinessData();
  const { isEnabled } = useFeatureFlags();
  const queryClient = useQueryClient();
  const handleRetry = React.useCallback(() => { void refetch(); }, [refetch]);

  const radarQuery = useQuery({
    queryKey: ['placementRadar', userId],
    enabled: isLoaded && isSignedIn,
    queryFn: async ({ signal }) => {
      const response = await axiosClient.get<{ success: boolean; data: PlacementRadarReport }>(
        '/readiness/placement-radar',
        { signal }
      );
      if (!response.data.success) throw new Error('Radar unavailable');
      return response.data.data;
    },
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    retry: (failureCount, err) => shouldRetryQuery(failureCount, err, 1),
  });

  const syncAllMutation = useMutation({
    mutationFn: async () => {
      await axiosClient.post('/platforms/sync-all');
      await axiosClient.post('/readiness/dsa/sync');
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['readinessData'] });
      void queryClient.invalidateQueries({ queryKey: ['placementRadar'] });
      void queryClient.invalidateQueries({ queryKey: ['dsaIntelligence'] });
    },
  });

  if (loading) {
    return (
      <div className="flex flex-col gap-8 max-w-[1400px] mx-auto w-full pb-16 px-4 animate-pulse">
        <div className="h-32 w-full bg-slate-100 rounded-[20px] border border-slate-200" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-40 bg-slate-100 rounded-[20px] border border-slate-200" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-48 bg-slate-100 rounded-[20px] border border-slate-200" />
          <div className="h-48 bg-slate-100 rounded-[20px] border border-slate-200" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return <NetworkErrorPanel error={error || 'No data available'} onRetry={handleRetry} variant="centered" />;
  }



  // Get first next-best-action per domain and unique metrics for domain cards
  const dsaAction = data.nextBestActions?.find((a: any) => a.category === 'dsa');
  const dsaTotalSolved = data.rawMetrics?.dsa?.totalSolved ?? data.rawMetrics?.dsa?.totalSolves ?? 0;
  const dsaConsistency =
    data.rawMetrics?.dsa?.consistencyScore ?? data.rawMetrics?.dsa?.solveConsistency ?? 0;
  const weakRadar = parseWeakRadarLinks(radarQuery.data);

  const roadmapNodes = data.adaptiveRoadmap ?? [];
  const roadmapCompleted = roadmapNodes.filter(
    (n: any) => n?.status === 'completed' || n?.completed === true
  ).length;
  const roadmapProgress =
    roadmapNodes.length > 0 ? Math.round((roadmapCompleted / roadmapNodes.length) * 100) : 0;
  const overallScore = Math.round(data.dynamicState?.overallScore ?? 0);
  const weakestTopicLabel = weakRadar.links[0]?.label ?? '';
  const weakestPrompt = weakestTopicLabel
    ? `How do I improve my weakest topic (${weakestTopicLabel})?`
    : 'How should I fix my weakest topic first?';

  const domainConfigs = [
    {
      id: 'dsa',
      title: 'DSA Intelligence',
      description: 'Algorithmic maturity analysis',
      route: '/readiness/dsa',
      icon: <Code2 size={18} />,
      accentColor: '#0F766E',
      gradientFrom: '#ECFDF5',
      gradientTo: '#D1FAE5',
      darkCardClass: 'dark:bg-[#101C19] dark:border-emerald-500/25',
      badgeText: `${dsaTotalSolved} solved`,
      progressPercent: dsaConsistency,
      summary:
        weakRadar.labels.length > 0
          ? `${dsaTotalSolved} solved · ${dsaConsistency}% consistency · Focus: ${weakRadar.labels.join(', ')}`
          : `${dsaTotalSolved} problems solved · ${dsaConsistency}% consistency`,
      quickLinks: [
        ...weakRadar.links,
        {
          label: 'Start Focus Sprint',
          to: `/focus?mission=${encodeURIComponent(weakestTopicLabel ? `Practice ${weakestTopicLabel}` : 'DSA Practice')}&mode=dsa&duration=25`,
        },
        { label: 'Pattern Flow', to: '/readiness/dsa?tab=patterns' },
        { label: 'Revision Deck', to: '/dsa/revision' },
      ],
      nextAction: dsaAction?.title,
    },
    {
      id: 'roadmap',
      title: 'Roadmap Intelligence',
      description: 'Adaptive progression engine',
      route: '/readiness/roadmap',
      icon: <Map size={18} />,
      accentColor: '#10B981',
      gradientFrom: '#ECFDF5',
      gradientTo: '#D1FAE5',
      darkCardClass: 'dark:bg-[#111A18] dark:border-emerald-500/25',
      badgeText: roadmapNodes.length > 0 ? `${roadmapNodes.length} nodes` : 'Custom track',
      progressPercent: roadmapNodes.length > 0 ? roadmapProgress : undefined,
      summary: roadmapNodes.length
        ? `${roadmapNodes.length} progression nodes tracked (${roadmapCompleted} completed)`
        : 'Build a role-aligned preparation sequence from your evidence gaps',
      quickLinks: [{ label: 'Open Roadmap', to: '/readiness/roadmap' }],
    },
    {
      id: 'copilot',
      title: 'AI Guidance',
      description: 'Engineering guidance terminal',
      route: '/readiness/copilot',
      icon: <MessageSquare size={18} />,
      accentColor: '#0D9488',
      gradientFrom: '#F0FDFA',
      gradientTo: '#CCFBF1',
      darkCardClass: 'dark:bg-[#101B1B] dark:border-teal-500/25',
      badgeText: 'Interactive',
      summary: 'Ask why and generate evidence-backed study plans',
      quickLinks: [
        {
          label: `Why is my score ${overallScore}?`,
          to: `/readiness/copilot?q=${encodeURIComponent(`Why is my score ${overallScore}?`)}`,
        },
        {
          label: 'Fix weakest topic',
          to: `/readiness/copilot?q=${encodeURIComponent(weakestPrompt)}`,
        },
      ],
    },
    {
      id: 'system-design-cs-core',
      title: 'System Design & CS Core Concepts',
      description: 'Architecture, OOPs/LLD, OS, DBMS, Networks & Revision PDFs',
      route: '/readiness/concepts',
      icon: <Layers size={18} />,
      accentColor: '#0F766E',
      gradientFrom: '#F6F5F1',
      gradientTo: '#ECEAE2',
      darkCardClass: 'dark:bg-[#14171A] dark:border-white/15',
      badgeText: '5 Tracks · 6 PDFs',
      summary: 'Sequential concept tracks + email-watermarked handbooks',
      quickLinks: [
        { label: 'System Design', to: '/readiness/concepts/system-design' },
        { label: 'OOPs & LLD', to: '/readiness/concepts/oops-lld' },
        { label: 'OS', to: '/readiness/concepts/operating-systems' },
        { label: 'DBMS', to: '/readiness/concepts/dbms-sql' },
        { label: 'CN', to: '/readiness/concepts/computer-networks' },
        { label: 'Revision PDFs', to: '/readiness/concepts/revision-notes' },
      ],
    },
  ];

  return (
    <div className="flex flex-col gap-6 max-w-[1400px] mx-auto w-full pb-16 px-4 md:px-6 overflow-x-clip">
      {/* ─── PAGE HEADER ─── */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#F6F5F1] dark:bg-white/[0.06] border border-[#E5E3DC] dark:border-white/10 flex items-center justify-center shrink-0">
            <Target size={18} className="text-[#0F766E] dark:text-[#10B981]" />
          </div>
          <div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight text-[#111315] dark:text-slate-100">Readiness Intelligence</h1>
            <p className="text-[11px] font-bold text-[#5A5E66] dark:text-slate-400 uppercase tracking-wider mt-0.5">Engineering Progression Overview</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => syncAllMutation.mutate()}
            disabled={syncAllMutation.isPending}
            className="inline-flex items-center gap-2 rounded-xl border border-[#E5E3DC] dark:border-white/10 bg-white dark:bg-white/[0.06] px-4 py-2 text-sm font-semibold text-[#111315] dark:text-slate-200 hover:bg-[#F6F5F1] dark:hover:bg-white/10 disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw size={15} aria-hidden="true" className={syncAllMutation.isPending ? 'animate-spin' : ''} />
            {syncAllMutation.isPending ? 'Syncing…' : 'Sync Telemetry'}
          </button>
          {isEnabled(INTERVIEW_STUDIO_FLAG) && (
            <Link to={INTERVIEW_STUDIO_PATH}
              className="inline-flex items-center gap-2 rounded-xl border border-[#0F766E]/25 dark:border-[#10B981]/30 bg-white dark:bg-[#10B981]/15 px-4 py-2 text-sm font-semibold text-[#0F766E] dark:text-[#10B981] hover:bg-[#ECFDF5] dark:hover:bg-[#10B981]/25">
              <MessageSquare size={16} aria-hidden="true" /> Practice an interview
            </Link>
          )}
        </div>
      </motion.div>

      <motion.div
        initial="initial"
        animate="animate"
        variants={{
          initial: { opacity: 0 },
          animate: { opacity: 1, transition: { staggerChildren: 0.08 } },
        }}
        className="flex flex-col gap-8"
      >
        {/* 1. READINESS HERO */}
        <ReadinessHero data={data} radar={radarQuery.data} />
        <PlacementRadarPanel />

        {/* 2. INTELLIGENCE WORKSPACES */}
        <div>
          <div className="flex items-center gap-2 mb-4">
            <Flame size={14} className="text-[#0F766E] dark:text-[#10B981]" />
            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Intelligence Workspaces</span>
          </div>
          <div
            data-testid="intelligence-workspaces-grid"
            className="grid grid-cols-1 md:grid-cols-2 gap-4"
          >
            {domainConfigs.map((cfg, i) => (
              <DomainCard
                key={cfg.id}
                {...cfg}
                index={i}
              />
            ))}
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default ReadinessPage;
