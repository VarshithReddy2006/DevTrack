import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Shield, 
  Activity, 
  Users, 
  CheckCircle, 
  AlertTriangle,
  AlertCircle,
  RefreshCw,
  XOctagon,
  Radio,
  Zap,
  Server
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axiosClient from '../utils/axiosClient';
import { Card, CardHeader, CardTitle, CardContent, Button, Badge } from '../components/ui';
import { getTelemetryBuffer } from '../lib/telemetry';
import { useSse } from '../hooks/useSse';
import { useUIStore } from '../store/uiStore';
import { FeatureFlagsDashboard } from '../features/admin/FeatureFlagsDashboard';
import { adminFlagKeys } from '../features/admin/hooks/useAdminFlags';

type Tab =
  | 'system'
  | 'feature-gates'
  | 'kill-switches'
  | 'retention'
  | 'trust-scores'
  | 'verification-audits'
  | 'cache-health'
  | 'manual-overrides';

const CATEGORIES = [
  {
    name: 'Core Operations',
    tabs: [
      { id: 'system', label: 'System Health' },
      { id: 'feature-gates', label: 'Feature Flags' },
      { id: 'kill-switches', label: 'Kill Switches' },
      { id: 'retention', label: 'Retention' },
    ],
  },
  {
    name: 'Trust & Recovery',
    tabs: [
      { id: 'trust-scores', label: 'Trust Scores' },
      { id: 'verification-audits', label: 'Verification Audits' },
      { id: 'cache-health', label: 'Cache Health' },
      { id: 'manual-overrides', label: 'Recovery Actions' },
    ],
  },
];

export const AdminPage = () => {
  const [activeTab, setActiveTab] = useState<Tab>('system');
  const queryClient = useQueryClient();
  const telemetry = getTelemetryBuffer().slice(-8).reverse();
  const { connectionStatus } = useSse();
  const sseStatus = useUIStore((s) => s.sseStatus);

  // ─── Queries ───
  const { data: retentionData, isLoading: loadingRetention, refetch: refetchRetention } = useQuery({
    queryKey: ['ops-retention'],
    queryFn: async () => {
      const { data } = await axiosClient.get('/ops/retention/dashboard');
      return data;
    },
    refetchInterval: 15000,
  });

  const { data: killSwitchesData, isLoading: loadingSwitches, refetch: refetchSwitches } = useQuery({
    queryKey: ['ops-kill-switches'],
    queryFn: async () => {
      const { data } = await axiosClient.get('/ops/kill-switches');
      return data;
    },
  });

  const { data: systemMetrics, isLoading: loadingMetrics, refetch: refetchMetrics } = useQuery({
    queryKey: ['ops-metrics'],
    queryFn: async () => {
      const { data } = await axiosClient.get('/ops/metrics');
      return data;
    },
    refetchInterval: 10000,
  });

  // ─── Mutations ───
  const toggleKillSwitchMutation = useMutation({
    mutationFn: async ({ switchId, enabled, reason }: { switchId: string; enabled: boolean; reason: string }) => {
      const { data } = await axiosClient.post('/ops/kill-switches/toggle', { switchId, enabled, reason });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ops-kill-switches'] });
      queryClient.invalidateQueries({ queryKey: ['ops-retention'] });
    },
  });

  const [switchReason, setSwitchReason] = useState<Record<string, string>>({});

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-24 px-4 font-sans text-[#111315] dark:text-zinc-100 flex flex-col min-h-[calc(100vh-80px)]">
      {/* ─── Header ─── */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[rgba(17,19,21,0.08)] dark:border-zinc-800/60 pb-5 pt-4">
        <div>
          <div className="flex items-center gap-2 text-[#0F766E] dark:text-emerald-400 mb-1.5">
            <Shield size={15} />
            <span className="text-[10px] font-bold uppercase tracking-[0.16em]">Platform Operations</span>
          </div>
          <h1 className="text-2xl sm:text-[1.85rem] font-semibold text-[#111315] dark:text-zinc-50 tracking-tight">
            Trust &amp; Platform Ops
          </h1>
          <p className="text-[13px] text-[#5A5E66] dark:text-zinc-400 mt-1 max-w-xl">
            Manage feature rollouts, circuit breakers, system health, trust scores, and cache recovery.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <Badge variant={connectionStatus === 'connected' ? 'success' : 'warning'} className="px-3 py-1 text-xs">
            SSE: {connectionStatus}
          </Badge>
          <button
            type="button"
            onClick={() => {
              refetchRetention();
              void queryClient.invalidateQueries({ queryKey: adminFlagKeys.all });
              refetchSwitches();
              refetchMetrics();
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(17,19,21,0.12)] dark:border-white/10 bg-white dark:bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-[#111315] dark:text-zinc-100 hover:border-[#0F766E]/40 transition-colors cursor-pointer"
          >
            <RefreshCw size={13} />
            <span>Sync Now</span>
          </button>
        </div>
      </header>

      {/* Mobile Tab Pills */}
      <nav aria-label="Admin sections" className="flex md:hidden items-center gap-1.5 overflow-x-auto pb-1">
        {CATEGORIES.flatMap((c) => c.tabs).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id as Tab)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[#111315] dark:bg-[#10B981] text-white dark:text-[#052E16] border-[#111315] dark:border-[#10B981]'
                : 'bg-white dark:bg-zinc-900 text-[#5A5E66] dark:text-[#5A5E66] dark:text-zinc-300 border-[rgba(17,19,21,0.1)] dark:border-white/10'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <div className="flex flex-1 gap-8">
        {/* ─── Navigation Sidebar ─── */}
        <div className="w-52 shrink-0 space-y-6 border-r border-[rgba(17,19,21,0.08)] dark:border-zinc-800/60 pr-4 hidden md:block">
          {CATEGORIES.map((category) => (
            <div key={category.name}>
              <h3 className="text-[10px] uppercase font-bold tracking-[0.14em] text-[#5A5E66] dark:text-zinc-500 mb-2 px-2">
                {category.name}
              </h3>
              <div className="flex flex-col gap-1">
                {category.tabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id as Tab)}
                    className={`
                      text-left px-3 py-2 text-xs font-semibold rounded-xl transition-all duration-200 cursor-pointer
                      ${
                        activeTab === tab.id
                          ? 'bg-[#ECFDF5] dark:bg-emerald-500/15 border border-[#0F766E]/20 dark:border-emerald-500/30 text-[#0F766E] dark:text-emerald-300 shadow-2xs'
                          : 'text-[#5A5E66] dark:text-zinc-400 hover:text-[#111315] dark:hover:text-[#111315] dark:text-zinc-200 hover:bg-white/70 dark:hover:bg-zinc-900/30 border border-transparent'
                      }
                    `}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* ─── Content Render ─── */}
        <div className="flex-1 min-w-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              {activeTab === 'retention' && <RetentionDashboard data={retentionData} loading={loadingRetention} />}

              {activeTab === 'feature-gates' && <FeatureFlagsDashboard />}

              {activeTab === 'kill-switches' && (
                <KillSwitchesTab
                  data={killSwitchesData}
                  loading={loadingSwitches}
                  toggleSwitch={toggleKillSwitchMutation}
                  switchReason={switchReason}
                  setSwitchReason={setSwitchReason}
                />
              )}

              {activeTab === 'system' && (
                <SystemTab
                  metrics={systemMetrics}
                  loading={loadingMetrics}
                  telemetry={telemetry}
                  sseStatus={sseStatus}
                  connectionStatus={connectionStatus}
                />
              )}

              {activeTab === 'cache-health' && <CacheHealthTab />}
              {activeTab === 'trust-scores' && <TrustScoresTab />}
              {activeTab === 'verification-audits' && <VerificationAuditsTab />}
              {activeTab === 'manual-overrides' && <ManualOverridesTab />}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

/* ─── TAB 1: RETENTION DASHBOARD ─── */
interface RetentionDashboardProps {
  data: any;
  loading: boolean;
}

const RetentionDashboard: React.FC<RetentionDashboardProps> = ({ data, loading }) => {
  if (loading) return <TabLoader />;
  if (!data?.success) return <TabError error="Could not load retention console metrics." />;

  const { metrics, cohorts, summary, alerts } = data;

  return (
    <div className="space-y-6">
      {/* ─── Operations Health Matrix ─── */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <HealthMetricCard label="System Integrity" value={`${summary.overall}%`} status={summary.overall > 80 ? 'healthy' : 'warning'} />
        <HealthMetricCard label="Behavioral Momentum" value={`${summary.momentum}%`} status={summary.momentum > 70 ? 'healthy' : 'warning'} />
        <HealthMetricCard label="Fatigue Shield" value={`${summary.fatigue}%`} status={summary.fatigue > 60 ? 'healthy' : 'warning'} />
        <HealthMetricCard label="Experience Quality" value={`${summary.quality}%`} status={summary.quality > 85 ? 'healthy' : 'warning'} />
        <HealthMetricCard label="Pacing Security" value={`${summary.safety}%`} status={summary.safety > 90 ? 'healthy' : 'warning'} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ─── Operational Alerts ─── */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="bg-white dark:bg-[#14191F] border-[rgba(17,19,21,0.08)] dark:border-white/10 shadow-2xs">
            <CardHeader className="pb-3 border-b border-[rgba(17,19,21,0.07)] dark:border-white/10">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-bold flex items-center gap-2">
                  <AlertTriangle size={15} className="text-yellow-500" />
                  Active Telemetry Anomalies
                </CardTitle>
                <Badge variant={alerts.length === 0 ? 'success' : 'error'} className="text-[10px] uppercase font-bold tracking-wider px-2">
                  {alerts.length === 0 ? 'Clear' : `${alerts.length} Warnings`}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              {alerts.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <CheckCircle size={24} className="text-emerald-500 mb-2 opacity-80" />
                  <p className="text-xs text-zinc-400 font-medium">All behavioral systems operating within standard deviations.</p>
                </div>
              ) : (
                <ul className="space-y-3">
                  {alerts.map((alert: any, i: number) => (
                    <li key={i} className="flex items-start justify-between bg-zinc-900/30 border border-zinc-850 p-3 rounded-xl gap-3">
                      <div className="flex items-start gap-2.5">
                        <div className={`p-1 rounded-lg shrink-0 mt-0.5 ${alert.severity === 'critical' ? 'bg-red-500/10 text-red-500' : 'bg-yellow-500/10 text-yellow-500'}`}>
                          <AlertCircle size={14} />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-[#111315] dark:text-zinc-200 capitalize">{alert.system} Engine Out of Bound</p>
                          <p className="text-[11px] text-zinc-500 mt-0.5">{alert.message}</p>
                        </div>
                      </div>
                      <span className="text-[9px] font-semibold font-mono text-zinc-600 shrink-0">
                        {new Date(alert.timestamp).toLocaleTimeString()}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* ─── Cohort Segmentation Analysis ─── */}
          <Card className="bg-white dark:bg-[#14191F] border-[rgba(17,19,21,0.08)] dark:border-white/10 shadow-2xs">
            <CardHeader className="pb-3 border-b border-[rgba(17,19,21,0.07)] dark:border-white/10">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Users size={15} className="text-emerald-400" />
                Active Cohort Retentiveness (D7 Rolling)
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="space-y-4">
                {cohorts.map((cohort: any, i: number) => (
                  <div key={i} className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-[#5A5E66] dark:text-zinc-300 font-mono">{cohort.cohortDate}</span>
                        <span className="text-[10px] text-zinc-500">({cohort.totalUsers} users)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-zinc-500 font-medium">Score:</span>
                        <span className={`font-bold font-mono ${cohort.healthScore > 75 ? 'text-emerald-400' : cohort.healthScore > 50 ? 'text-yellow-400' : 'text-red-400'}`}>
                          {cohort.healthScore}/100
                        </span>
                      </div>
                    </div>
                    <div className="h-2 w-full bg-zinc-900 rounded-full overflow-hidden border border-zinc-850">
                      <div 
                        className={`h-full rounded-full bg-gradient-to-r ${cohort.healthScore > 75 ? 'from-emerald-500 to-teal-500' : cohort.healthScore > 50 ? 'from-yellow-500 to-orange-500' : 'from-red-500 to-rose-500'}`}
                        style={{ width: `${Math.min(100, cohort.healthScore)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* ─── Retention Diagnostic Stats ─── */}
        <div className="space-y-6">
          <Card className="bg-white dark:bg-[#14191F] border-[rgba(17,19,21,0.08)] dark:border-white/10 shadow-2xs">
            <CardHeader className="pb-3 border-b border-[rgba(17,19,21,0.07)] dark:border-white/10">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Activity size={15} className="text-purple-400" />
                Retention Diagnostics
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div className="grid grid-cols-3 gap-2">
                <MiniStat label="D1 Retention" value={`${metrics.retentionD1}%`} color="emerald" />
                <MiniStat label="D7 Retention" value={`${metrics.retentionD7}%`} color="teal" />
                <MiniStat label="D30 Retention" value={`${metrics.retentionD30}%`} color="blue" />
              </div>

              <div className="border-t border-[rgba(17,19,21,0.07)] dark:border-white/10 pt-4 space-y-3.5">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-zinc-500 font-semibold">User Fatigue Risk (High)</span>
                    <span className="font-bold font-mono text-[#5A5E66] dark:text-zinc-300">{metrics.fatigueIndicators.high}%</span>
                  </div>
                  <div className="h-1.5 w-full bg-zinc-900 rounded-full overflow-hidden">
                    <div className="h-full bg-red-500 rounded-full" style={{ width: `${metrics.fatigueIndicators.high}%` }} />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-zinc-500 font-semibold">Goal Completion Velocity</span>
                    <span className="font-bold font-mono text-[#5A5E66] dark:text-zinc-300">Active</span>
                  </div>
                  <p className="text-[11px] text-zinc-500">Adaptive task pacer scale: dynamic.</p>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-zinc-500 font-semibold">Economy Stability (Power XP Users)</span>
                    <span className="font-bold font-mono text-[#5A5E66] dark:text-zinc-300">{metrics.xpDistribution.power}%</span>
                  </div>
                  <div className="h-1.5 w-full bg-zinc-900 rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${metrics.xpDistribution.power}%` }} />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

/* ─── TAB 3: FEATURE FLAGS — see features/admin/FeatureFlagsDashboard ─── */

/* ─── TAB 4: KILL SWITCHES & SAFETY CONTROLS ─── */
interface KillSwitchesTabProps {
  data: any;
  loading: boolean;
  toggleSwitch: any;
  switchReason: Record<string, string>;
  setSwitchReason: any;
}

const KillSwitchesTab: React.FC<KillSwitchesTabProps> = ({
  data,
  loading,
  toggleSwitch,
  switchReason,
  setSwitchReason,
}) => {
  if (loading) return <TabLoader />;
  if (!data?.success) return <TabError error="Could not load global pacing kill switches." />;

  const isEmergency = data.switches?.some((s: any) => s.state === 'disabled');

  return (
    <div className="space-y-6">
      {/* ─── Big Red Emergency Box ─── */}
      <Card className={`border-2 ${isEmergency ? 'border-red-500 bg-red-950/15' : 'border-zinc-800 bg-zinc-950/40'}`}>
        <CardContent className="pt-6 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-1.5 text-center md:text-left">
            <h2 className="text-base font-bold text-[#111315] dark:text-zinc-100 flex items-center justify-center md:justify-start gap-2">
              <XOctagon className={isEmergency ? 'text-red-500 animate-pulse' : 'text-zinc-500'} size={18} />
              Global Safety Control Center
            </h2>
            <p className="text-xs text-zinc-500 max-w-xl">
              Operator safety console. Activating a kill switch instantly suppresses behavioral triggers, notification dispatching, or adaptive progress pacing pipelines globally.
            </p>
          </div>
          {isEmergency && (
            <Badge variant="error" className="animate-pulse uppercase tracking-wider text-xs px-3 py-1 font-bold">
              Systems Suppressed
            </Badge>
          )}
        </CardContent>
      </Card>

      {/* ─── Individual Kill Switches ─── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {data.switches?.map((s: any) => (
          <Card key={s.id} className="bg-white dark:bg-[#14191F] border-[rgba(17,19,21,0.08)] dark:border-white/10 shadow-2xs">
            <CardContent className="pt-4 flex flex-col justify-between h-full gap-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-xs font-bold text-[#111315] dark:text-zinc-200 tracking-tight">{s.name}</h3>
                  <p className="text-[11px] text-zinc-500 mt-1">{s.description}</p>
                </div>
                <Badge variant={s.state === 'active' ? 'success' : 'error'} className="text-[9px] uppercase px-1.5">
                  {s.state}
                </Badge>
              </div>

              {s.state !== 'active' && s.reason && (
                <div className="bg-zinc-900/40 border border-zinc-850 p-2.5 rounded-lg">
                  <p className="text-[9px] text-zinc-500 font-bold uppercase tracking-wider">Reason for Shutdown:</p>
                  <p className="text-[10px] text-red-400 mt-0.5 font-semibold font-mono">"{s.reason}"</p>
                  <p className="text-[9px] text-zinc-650 mt-1 font-bold">BY: {s.activatedBy || 'System'}</p>
                </div>
              )}

              <div className="flex items-center gap-3">
                <input 
                  type="text"
                  placeholder="Shutdown reason Required..."
                  value={switchReason[s.id] || ''}
                  onChange={(e) => setSwitchReason({ ...switchReason, [s.id]: e.target.value })}
                  disabled={s.state !== 'active'}
                  className="flex-1 bg-zinc-900/60 border border-zinc-850 rounded-lg px-2.5 py-1.5 text-[10px] text-white focus:outline-none focus:border-zinc-700 disabled:opacity-40 font-semibold"
                />
                <Button
                  size="sm"
                  variant={s.state === 'active' ? 'danger' : 'success'}
                  disabled={toggleSwitch.isPending || (s.state === 'active' && !switchReason[s.id])}
                  onClick={() => {
                    toggleSwitch.mutate({
                      switchId: s.id,
                      enabled: s.state !== 'active',
                      reason: switchReason[s.id] || 'Operator Override',
                    }, {
                      onSuccess: () => setSwitchReason({ ...switchReason, [s.id]: '' })
                    });
                  }}
                  className="h-8 text-[10px] font-bold px-3 shrink-0"
                >
                  {s.state === 'active' ? 'Force Stop' : 'Restore System'}
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};

/* ─── TAB 5: SYSTEM HEALTH & DIAGNOSTICS ─── */
interface SystemTabProps {
  metrics: any;
  loading: boolean;
  telemetry: any[];
  sseStatus: string;
  connectionStatus: string;
}

const SystemTab: React.FC<SystemTabProps> = ({
  metrics,
  loading,
  telemetry,
  sseStatus,
  connectionStatus,
}) => {
  const queryClient = useQueryClient();
  const [retryingQueue, setRetryingQueue] = useState<string | null>(null);

  const handleRetryQueue = async (queueName: string) => {
    try {
      setRetryingQueue(queueName);
      await axiosClient.post(`/ops/queues/${queueName}/replay-all`);
      await queryClient.invalidateQueries({ queryKey: ['ops-metrics'] });
    } catch (e) {
      console.error('Failed to retry queue jobs', e);
    } finally {
      setRetryingQueue(null);
    }
  };

  if (loading) return <TabLoader />;

  const queueData = metrics?.queues || [];
  const workerData = metrics?.workers?.xp || {};
  const sseData = metrics?.sse || {};
  const aiLatency = metrics?.aiLatency || { gemini: 0, openai: 0 };
  const formatLatency = (ms?: number) => (typeof ms === 'number' && ms > 0 ? `${ms} ms` : 'Idle');

  return (
    <div className="space-y-6">
      {/* Real-time Diagnostics Grid (2x2 spacious layout) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* AI Provider Latency */}
        <Card className="bg-white dark:bg-[#14191F] border-[rgba(17,19,21,0.08)] dark:border-white/10 shadow-2xs dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
          <CardHeader className="pb-3 border-b border-[rgba(17,19,21,0.07)] dark:border-white/10">
            <CardTitle className="text-sm font-bold flex items-center gap-2 text-[#111315] dark:text-[#F3F5F7]">
              <Zap size={15} className="text-[#0F766E] dark:text-[#34D399] shrink-0" />
              AI Latencies (Avg)
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#5A5E66] dark:text-[#A6B0BD]">Primary LLM (Gemini):</span>
              <span className="font-bold text-[#0F766E] dark:text-[#34D399] font-mono whitespace-nowrap">
                {formatLatency(aiLatency.gemini)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#5A5E66] dark:text-[#A6B0BD]">Fallback LLM (OpenAI):</span>
              <span className="font-bold text-[#111315] dark:text-[#F3F5F7] font-mono whitespace-nowrap">
                {formatLatency(aiLatency.openai)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#5A5E66] dark:text-[#A6B0BD]">Active Routing:</span>
              <Badge variant="success" className="px-2 py-0.5 text-[10px] whitespace-nowrap">
                Deterministic
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* SSE State */}
        <Card className="bg-white dark:bg-[#14191F] border-[rgba(17,19,21,0.08)] dark:border-white/10 shadow-2xs dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
          <CardHeader className="pb-3 border-b border-[rgba(17,19,21,0.07)] dark:border-white/10">
            <CardTitle className="text-sm font-bold flex items-center gap-2 text-[#111315] dark:text-[#F3F5F7]">
              <Radio size={15} className="text-[#0F766E] dark:text-[#34D399] shrink-0" />
              Real-time SSE Status
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#5A5E66] dark:text-[#A6B0BD]">SSE Hook:</span>
              <span className="font-bold text-[#111315] dark:text-[#F3F5F7] capitalize whitespace-nowrap">{sseStatus}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#5A5E66] dark:text-[#A6B0BD]">SSE Store:</span>
              <span className="font-bold text-[#111315] dark:text-[#F3F5F7] capitalize whitespace-nowrap">{connectionStatus}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#5A5E66] dark:text-[#A6B0BD]">Active Connections:</span>
              <span className="font-bold text-[#111315] dark:text-[#F3F5F7] font-mono whitespace-nowrap">{sseData.activeConnections || 0}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#5A5E66] dark:text-[#A6B0BD]">Total Dispatch Events:</span>
              <span className="font-bold text-[#111315] dark:text-[#F3F5F7] font-mono whitespace-nowrap">{sseData.eventsPublished || 0}</span>
            </div>
          </CardContent>
        </Card>

        {/* Worker Diagnostics */}
        <Card className="bg-white dark:bg-[#14191F] border-[rgba(17,19,21,0.08)] dark:border-white/10 shadow-2xs dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
          <CardHeader className="pb-3 border-b border-[rgba(17,19,21,0.07)] dark:border-white/10">
            <CardTitle className="text-sm font-bold flex items-center gap-2 text-[#111315] dark:text-[#F3F5F7]">
              <Zap size={15} className="text-amber-500 shrink-0" />
              XP Pacing Workers
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#5A5E66] dark:text-[#A6B0BD]">XP Processor:</span>
              <Badge variant={workerData.running ? 'success' : 'warning'} className="px-2 py-0.5 text-[10px] whitespace-nowrap">
                {workerData.running ? 'Running' : 'Stopped'}
              </Badge>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#5A5E66] dark:text-[#A6B0BD]">Processed Jobs:</span>
              <span className="font-bold text-[#111315] dark:text-[#F3F5F7] font-mono whitespace-nowrap">{workerData.processed || 0}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#5A5E66] dark:text-[#A6B0BD]">Awarded Events:</span>
              <span className="font-bold text-[#111315] dark:text-[#F3F5F7] font-mono whitespace-nowrap">{workerData.awarded || 0}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#5A5E66] dark:text-[#A6B0BD]">Deduped Duplicates:</span>
              <span className="font-bold font-mono text-[#0F766E] dark:text-[#34D399] whitespace-nowrap">{workerData.duplicates || 0}</span>
            </div>
          </CardContent>
        </Card>

        {/* Queue Statuses */}
        <Card className="bg-white dark:bg-[#14191F] border-[rgba(17,19,21,0.08)] dark:border-white/10 shadow-2xs dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
          <CardHeader className="pb-3 border-b border-[rgba(17,19,21,0.07)] dark:border-white/10">
            <CardTitle className="text-sm font-bold flex items-center gap-2 text-[#111315] dark:text-[#F3F5F7]">
              <Server size={15} className="text-[#0F766E] dark:text-[#34D399] shrink-0" />
              Queue Monitors
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4 space-y-3.5">
            {queueData.length === 0 ? (
              <p className="text-xs text-[#5A5E66] dark:text-[#A6B0BD] text-center py-6">
                {metrics ? 'No active job queues registered.' : 'Ops metrics offline — connect backend to inspect queues.'}
              </p>
            ) : (
              queueData.map((q: any) => (
                <div key={q.name} className="space-y-1.5 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-zinc-400 font-mono truncate mr-2">{q.name}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-zinc-500 shrink-0 font-mono">
                        [W: {q.waiting} | A: {q.active} | F: {q.failed}]
                      </span>
                      {q.failed > 0 && (
                        <button
                          onClick={() => handleRetryQueue(q.name)}
                          disabled={retryingQueue === q.name}
                          className="px-1.5 py-0.5 rounded text-[10px] bg-red-950/60 hover:bg-red-900/60 text-red-300 border border-red-800/60 transition flex items-center gap-1 font-mono cursor-pointer"
                          title="Retry all failed jobs in DLQ"
                        >
                          <RefreshCw size={10} className={retryingQueue === q.name ? "animate-spin" : ""} />
                          Retry
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="h-1.5 w-full bg-zinc-900 rounded-full overflow-hidden flex">
                    <div className="bg-emerald-500 h-full" style={{ width: `${Math.min(100, (q.completed / (q.completed + q.failed || 1)) * 100)}%` }} />
                    <div className="bg-red-500 h-full" style={{ width: `${Math.min(100, (q.failed / (q.completed + q.failed || 1)) * 100)}%` }} />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Telemetry Logger */}
      <Card className="bg-white dark:bg-[#14191F] border-[rgba(17,19,21,0.08)] dark:border-white/10 shadow-2xs">
        <CardHeader className="pb-3 border-b border-[rgba(17,19,21,0.07)] dark:border-white/10">
          <CardTitle className="text-sm font-bold flex items-center gap-2">
            <Activity size={15} className="text-zinc-400" />
            Client Telemetry Buffer
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          <ul className="space-y-2 text-xs font-mono text-zinc-500 max-h-64 overflow-y-auto">
            {telemetry.length === 0 ? (
              <li className="text-center py-4">No operational events buffered.</li>
            ) : (
              telemetry.map((e: any, i: number) => (
                <li key={i} className="flex gap-2 p-1.5 hover:bg-zinc-900/20 rounded">
                  <span className="text-zinc-650 shrink-0">{new Date(e.ts).toLocaleTimeString()}</span>
                  <span className="text-zinc-400 font-bold shrink-0">[{e.name}]</span>
                  <span className="text-zinc-500 truncate">{JSON.stringify(e.data || {})}</span>
                </li>
              ))
            )}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
};

  // ─── UTILS & SMALL SUB-COMPONENTS ─── */
const TabLoader = () => (
  <div className="flex flex-col items-center justify-center py-20 text-center rounded-2xl bg-white dark:bg-[#14191F] border border-[rgba(17,19,21,0.08)] dark:border-white/10">
    <RefreshCw size={22} className="text-[#0F766E] dark:text-[#10B981] animate-spin mb-3" />
    <p className="text-xs text-[#5A5E66] dark:text-zinc-400 font-bold tracking-widest uppercase">
      Loading Diagnostics…
    </p>
  </div>
);

const TabError = ({ error }: { error: string }) => (
  <div className="flex items-start gap-3 rounded-2xl bg-white dark:bg-[#14191F] border border-[rgba(17,19,21,0.09)] dark:border-white/10 p-5 shadow-xs max-w-xl">
    <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 flex items-center justify-center shrink-0">
      <AlertCircle className="text-amber-600 dark:text-amber-400" size={16} />
    </div>
    <div>
      <p className="text-xs font-bold text-[#111315] dark:text-white">Backend Ops Unavailable</p>
      <p className="text-xs text-[#5A5E66] dark:text-zinc-400 mt-0.5">{error}</p>
    </div>
  </div>
);

/* ─── TAB: CACHE HEALTH ─── */
const CacheHealthTab = () => {
  const { data, isLoading } = useQuery({
    queryKey: ['ops-cache-health'],
    queryFn: async () => {
      const { data } = await axiosClient.get('/ops/public/cache-health');
      return data;
    },
    refetchInterval: 10000,
  });

  if (isLoading) return <TabLoader />;
  if (!data) return <TabError error="Could not load cache diagnostics." />;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <HealthMetricCard label="Redis State" value={data.status} status={data.status === 'healthy' ? 'healthy' : 'critical'} />
        <HealthMetricCard label="Total Keys" value={data.keys.toString()} status="healthy" />
        <HealthMetricCard label="Public Profiles" value={data.publicProfileKeys.toString()} status="healthy" />
        <HealthMetricCard label="Memory Used" value={data.memoryUsed} status="healthy" />
      </div>

      <Card className="bg-white dark:bg-[#14191F] border-[rgba(17,19,21,0.08)] dark:border-white/10 shadow-2xs">
        <CardHeader className="pb-3 border-b border-[rgba(17,19,21,0.07)] dark:border-white/10">
          <CardTitle className="text-sm font-bold flex items-center gap-2">
            <Server size={15} className="text-emerald-400" />
            Cache Diagnostics (L2 Public API)
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4 space-y-3 text-xs">
          <div className="flex justify-between border-b border-[rgba(17,19,21,0.07)] dark:border-white/10 pb-2">
            <span className="text-zinc-500">Uptime:</span>
            <span className="font-bold text-[#5A5E66] dark:text-zinc-300 font-mono">{data.uptime} seconds</span>
          </div>
          <div className="flex justify-between border-b border-[rgba(17,19,21,0.07)] dark:border-white/10 pb-2">
            <span className="text-zinc-500">Connected Clients:</span>
            <span className="font-bold text-[#5A5E66] dark:text-zinc-300 font-mono">{data.connectedClients}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-zinc-500">Memory Fragmentation:</span>
            <span className="font-bold text-[#5A5E66] dark:text-zinc-300 font-mono">{data.memoryFragmentationRatio}</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

/* ─── TAB: TRUST SCORES ─── */
const TrustScoresTab = () => {
  const { data, isLoading } = useQuery({
    queryKey: ['ops-trust-scores'],
    queryFn: async () => {
      const { data } = await axiosClient.get('/ops/trust/scores');
      return data;
    },
    refetchInterval: 15000,
  });

  if (isLoading) return <TabLoader />;
  if (!data) return <TabError error="Could not load trust scores." />;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4">
        <HealthMetricCard label="Total Monitored Profiles" value={data.aggregates?.totalProfiles?.toString() || '0'} status="healthy" />
        <HealthMetricCard label="Low Trust Profiles (<400)" value={data.aggregates?.lowTrustProfiles?.toString() || '0'} status={data.aggregates?.lowTrustProfiles > 0 ? 'warning' : 'healthy'} />
      </div>

      <Card className="bg-white dark:bg-[#14191F] border-[rgba(17,19,21,0.08)] dark:border-white/10 shadow-2xs">
        <CardHeader className="pb-3 border-b border-[rgba(17,19,21,0.07)] dark:border-white/10">
          <CardTitle className="text-sm font-bold flex items-center gap-2">
            <Shield size={15} className="text-purple-400" />
            Active Trust Profiles
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4 overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-[rgba(17,19,21,0.07)] dark:border-white/10 text-zinc-500 font-bold">
                <th className="py-2.5">User</th>
                <th className="py-2.5">Trust Score</th>
                <th className="py-2.5">Status</th>
                <th className="py-2.5">Last Verified</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-900/40">
              {data.profiles?.map((p: any) => (
                <tr key={p.userId} className="hover:bg-zinc-900/10">
                  <td className="py-3.5 font-bold text-[#111315] dark:text-zinc-200">{p.username}</td>
                  <td className="py-3.5 font-mono text-[#5A5E66] dark:text-zinc-300">
                    <span className={p.verification?.trustScore < 400 ? 'text-red-400' : 'text-emerald-400'}>
                      {p.verification?.trustScore || 0}
                    </span>
                  </td>
                  <td className="py-3.5">
                    <Badge variant={p.verification?.isVerified ? 'success' : 'default'} className="text-[10px] uppercase px-1.5 py-0">
                      {p.verification?.isVerified ? 'Verified' : 'Pending'}
                    </Badge>
                  </td>
                  <td className="py-3.5 text-zinc-500 font-mono">{new Date(p.verification?.lastVerifiedAt || p.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
};

/* ─── TAB: VERIFICATION AUDITS ─── */
const VerificationAuditsTab = () => {
  const { data, isLoading } = useQuery({
    queryKey: ['ops-verification-audits'],
    queryFn: async () => {
      const { data } = await axiosClient.get('/ops/trust/verifications');
      return data;
    },
    refetchInterval: 15000,
  });

  if (isLoading) return <TabLoader />;
  if (!data) return <TabError error="Could not load verification audit logs." />;

  return (
    <Card className="bg-white dark:bg-[#14191F] border-[rgba(17,19,21,0.08)] dark:border-white/10 shadow-2xs">
      <CardHeader className="pb-3 border-b border-[rgba(17,19,21,0.07)] dark:border-white/10">
        <CardTitle className="text-sm font-bold flex items-center gap-2">
          <CheckCircle size={15} className="text-emerald-400" />
          Verification Audit Trail
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-4 overflow-x-auto">
        <table className="w-full text-xs text-left border-collapse">
          <thead>
            <tr className="border-b border-[rgba(17,19,21,0.07)] dark:border-white/10 text-zinc-500 font-bold">
              <th className="py-2.5">Time</th>
              <th className="py-2.5">User ID</th>
              <th className="py-2.5">Action</th>
              <th className="py-2.5">Score Change</th>
              <th className="py-2.5">Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-900/40">
            {data.logs?.map((log: any) => (
              <tr key={log._id} className="hover:bg-zinc-900/10">
                <td className="py-3.5 text-zinc-500 font-mono whitespace-nowrap">{new Date(log.createdAt).toLocaleString()}</td>
                <td className="py-3.5 font-mono text-[#5A5E66] dark:text-zinc-300">{log.userId}</td>
                <td className="py-3.5">
                  <Badge variant="default" className="text-[9px] uppercase px-1.5 py-0">
                    {log.action}
                  </Badge>
                </td>
                <td className="py-3.5 font-mono">
                  {log.previousScore !== log.newScore ? (
                    <span className={log.newScore < log.previousScore ? 'text-red-400' : 'text-emerald-400'}>
                      {log.previousScore} → {log.newScore}
                    </span>
                  ) : (
                    <span className="text-zinc-600">No Change</span>
                  )}
                </td>
                <td className="py-3.5 text-zinc-400 truncate max-w-[250px]" title={log.reason}>{log.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
};

/* ─── TAB: MANUAL OVERRIDES ─── */
const ManualOverridesTab = () => {
  const [modalState, setModalState] = useState<{ isOpen: boolean; action: string; title: string; desc: string } | null>(null);
  
  const handleAction = async () => {
    if (!modalState) return;
    try {
      if (modalState.action === 'rebuild-all') await axiosClient.post('/ops/recovery/rebuild-all');
      if (modalState.action === 'invalidate-cache') await axiosClient.post('/ops/recovery/invalidate-cache');
      // recalc-trust would need an input for userId, omit for simplicity or hardcode for demo
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="border-2 border-red-900/50 bg-red-950/10">
        <CardHeader className="pb-3 border-b border-red-900/30">
          <CardTitle className="text-sm font-bold flex items-center gap-2 text-red-500">
            <AlertTriangle size={15} />
            Destructive Recovery Operations
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6 space-y-4">
          <div className="flex items-center justify-between p-4 bg-zinc-950/50 border border-[rgba(17,19,21,0.07)] dark:border-white/10 rounded-xl">
            <div>
              <p className="text-xs font-bold text-[#111315] dark:text-zinc-200">Global Profile Rebuild</p>
              <p className="text-[10px] text-zinc-500 mt-1">Enqueues all profiles for a full snapshot recreation via BullMQ.</p>
            </div>
            <Button variant="danger" size="sm" onClick={() => setModalState({ isOpen: true, action: 'rebuild-all', title: 'Global Profile Rebuild', desc: 'This will enqueue thousands of jobs and may impact database performance.' })}>
              Rebuild All
            </Button>
          </div>

          <div className="flex items-center justify-between p-4 bg-zinc-950/50 border border-[rgba(17,19,21,0.07)] dark:border-white/10 rounded-xl">
            <div>
              <p className="text-xs font-bold text-[#111315] dark:text-zinc-200">Invalidate L2 Cache</p>
              <p className="text-[10px] text-zinc-500 mt-1">Purges all public_profile:* keys from Redis, forcing immediate read-throughs.</p>
            </div>
            <Button variant="danger" size="sm" onClick={() => setModalState({ isOpen: true, action: 'invalidate-cache', title: 'Invalidate L2 Cache', desc: 'This will cause a spike in database reads as public profiles are re-cached.' })}>
              Invalidate Cache
            </Button>
          </div>
        </CardContent>
      </Card>

      {modalState?.isOpen && (
        <DestructiveActionModal
          title={modalState.title}
          description={modalState.desc}
          onConfirm={() => {
            handleAction();
            setModalState(null);
          }}
          onCancel={() => setModalState(null)}
        />
      )}
    </div>
  );
};

const DestructiveActionModal = ({ title, description, onConfirm, onCancel }: { title: string, description: string, onConfirm: () => void, onCancel: () => void }) => {
  const [confirmText, setConfirmText] = useState('');
  
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md bg-zinc-950 border border-red-900/50 rounded-2xl shadow-2xl overflow-hidden"
      >
        <div className="p-5 border-b border-[rgba(17,19,21,0.07)] dark:border-white/10">
          <h3 className="text-lg font-bold text-red-500 flex items-center gap-2">
            <AlertTriangle size={18} />
            Confirm Destructive Action
          </h3>
          <p className="text-xs text-zinc-400 mt-2">{description}</p>
        </div>
        
        <div className="p-5 space-y-4 bg-zinc-900/30">
          <div className="space-y-2">
            <label className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider">
              Type <span className="text-[#111315] dark:text-zinc-200 font-mono select-all px-1 bg-zinc-800 rounded">{title}</span> to confirm
            </label>
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={`Type "${title}"`}
              className="w-full bg-zinc-900/60 border border-zinc-800 rounded-xl px-3 py-2.5 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-red-900/50 font-mono"
            />
          </div>
        </div>

        <div className="flex items-center gap-3 p-5 border-t border-[rgba(17,19,21,0.07)] dark:border-white/10 bg-zinc-950">
          <Button variant="secondary" className="flex-1" onClick={onCancel}>Cancel</Button>
          <Button 
            variant="danger" 
            className="flex-1"
            disabled={confirmText !== title}
            onClick={onConfirm}
          >
            Execute Action
          </Button>
        </div>
      </motion.div>
    </div>
  );
};

interface HealthMetricCardProps {
  label: string;
  value: string;
  status: 'healthy' | 'warning' | 'critical';
}

const HealthMetricCard: React.FC<HealthMetricCardProps> = ({ label, value, status }) => {
  return (
    <motion.div
      layout
      className="rounded-2xl border border-[rgba(17,19,21,0.08)] dark:border-white/10 bg-white dark:bg-[#14191F] p-4 relative overflow-hidden shadow-2xs"
    >
      <p className="text-[10px] uppercase font-bold tracking-wider text-[#5A5E66] dark:text-zinc-400">{label}</p>
      <p className="text-xl font-bold text-[#111315] dark:text-[#111315] dark:text-zinc-100 mt-1 capitalize">{value}</p>
      <div
        className={`absolute bottom-0 left-0 right-0 h-[2px]
          ${status === 'healthy' ? 'bg-[#10B981]' : status === 'warning' ? 'bg-amber-500' : 'bg-rose-500'}
        `}
      />
    </motion.div>
  );
};

interface MiniStatProps {
  label: string;
  value: string;
  color: 'emerald' | 'teal' | 'blue' | 'indigo' | 'purple';
}

const MiniStat: React.FC<MiniStatProps> = ({ label, value, color }) => {
  const colorMap = {
    emerald: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/15',
    teal: 'bg-teal-500/10 text-teal-400 border-teal-500/15',
    blue: 'bg-blue-500/10 text-blue-400 border-blue-500/15',
    indigo: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/15',
    purple: 'bg-purple-500/10 text-purple-400 border-purple-500/15',
  };

  return (
    <div className={`p-2.5 rounded-xl border text-center ${colorMap[color]}`}>
      <p className="text-[9px] font-bold uppercase tracking-wider opacity-75">{label}</p>
      <p className="text-base font-bold font-mono mt-0.5">{value}</p>
    </div>
  );
};

export default AdminPage;
