import React, { useContext, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { QueryClientContext, QueryClientProvider, useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  BookOpen,
  Compass,
  FileText,
  FolderGit2,
  Plus,
  Timer,
  TrendingUp,
} from 'lucide-react';
import { useDashboardData } from '../hooks/useDashboardData';
import { useProjectsData } from '../hooks/useProjectsData';
import { useUserStore } from '../store/userStore';
import { useProfileStore } from '../store/profileStore';
import { useReadinessData } from '../features/readiness/hooks/useReadinessData';
import { focusService } from '../features/focus/services/focusService';
import { readinessService } from '../services/readinessService';
import { useLogout } from '../hooks/useLogout';
import { queryClient } from '../lib/queryClient';
import { DashboardSkeleton } from '../components/skeletons/DashboardSkeleton';
import { ErrorBoundary } from '../components/ui/ErrorBoundary';
import { UserAvatar } from '../components/shared/UserAvatar';
import { UpcomingContestsPanel } from '../components/dashboard/UpcomingContestsPanel';
import githubLogo from '../assets/logos/github.png';

function getDayGreeting(): { dateLabel: string; salutation: string } {
  const now = new Date();
  const hour = now.getHours();
  const salutation =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const dateLabel = now
    .toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    })
    .toUpperCase();
  return { dateLabel, salutation };
}

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const DEFAULT_SPINE_PILLARS = [
  { label: 'System Design', domain: 'system-design' },
  { label: 'Operating Systems', domain: 'cs-concepts' },
  { label: 'DBMS & SQL Internals', domain: 'cs-concepts' },
  { label: 'Computer Networks', domain: 'cs-concepts' },
  { label: 'OOPs & LLD Patterns', domain: 'cs-concepts' },
];

const DashboardPageContent: React.FC = () => {
  const navigate = useNavigate();
  const user = useUserStore((s) => s.user);
  const profileName = useProfileStore((s) => s.profile.fullName);
  const profileAvatar = useProfileStore((s) => s.profile.avatarUrl);
  const avatarUrl = (profileAvatar || user?.avatarUrl || '').trim() || null;
  const fullName = profileName?.trim() || user?.displayName || user?.username || 'Developer';
  const firstName = useMemo(() => {
    return fullName.trim().split(/\s+/)[0] || 'Developer';
  }, [fullName]);

  const { dateLabel, salutation } = useMemo(() => getDayGreeting(), []);
  const { data, loading, error } = useDashboardData();
  const { data: projectsData } = useProjectsData();
  const { data: readiness } = useReadinessData();
  const { logout, isLoggingOut } = useLogout('/login');

  const { data: focusToday } = useQuery({
    queryKey: ['focus-today-summary'],
    queryFn: () => focusService.getTodaySummary(),
    staleTime: 60_000,
    retry: false,
  });

  const { data: systemDesignWorkspace } = useQuery({
    queryKey: ['concept-workspace', 'system-design'],
    queryFn: () => readinessService.getConceptWorkspace('system-design'),
    staleTime: 5 * 60_000,
    retry: false,
  });

  const { data: csWorkspace } = useQuery({
    queryKey: ['concept-workspace', 'cs-concepts'],
    queryFn: () => readinessService.getConceptWorkspace('cs-concepts'),
    staleTime: 5 * 60_000,
    retry: false,
  });

  const projects = useMemo(() => projectsData?.projects ?? [], [projectsData?.projects]);
  const activeProjects = useMemo(
    () =>
      projects
        .filter((p) => p.status === 'in_progress' || p.status === 'planning' || p.status === 'review')
        .slice(0, 3),
    [projects]
  );

  const openTaskCount = useMemo(
    () =>
      projects.reduce((sum, p) => {
        const count = typeof p.tasksProgress?.open === 'number' ? p.tasksProgress.open : 0;
        return sum + count;
      }, 0),
    [projects]
  );

  // Concept mastery summary derived strictly from real workspace responses
  const conceptStats = useMemo(() => {
    const sdConcepts = systemDesignWorkspace?.concepts ?? [];
    const csConcepts = csWorkspace?.concepts ?? [];
    const allConcepts = [...sdConcepts, ...csConcepts];
    const total = allConcepts.length;
    const completed = allConcepts.filter((c) => Boolean(c.completed)).length;

    const getSubTrackPct = (subTrackKey: string) => {
      const matching = csConcepts.filter((c) => c.subTrack === subTrackKey);
      if (!matching.length) return 0;
      const done = matching.filter((c) => c.completed).length;
      return Math.round((done / matching.length) * 100);
    };

    const sdPct = systemDesignWorkspace?.summary?.progressPercent ?? (
      sdConcepts.length
        ? Math.round((sdConcepts.filter((c) => c.completed).length / sdConcepts.length) * 100)
        : 0
    );

    const rows = [
      { label: DEFAULT_SPINE_PILLARS[0].label, pct: Math.round(sdPct), to: '/readiness/concepts/system-design' },
      { label: DEFAULT_SPINE_PILLARS[1].label, pct: getSubTrackPct('operating-systems'), to: '/readiness/concepts/operating-systems' },
      { label: DEFAULT_SPINE_PILLARS[2].label, pct: getSubTrackPct('dbms-sql'), to: '/readiness/concepts/dbms-sql' },
      { label: DEFAULT_SPINE_PILLARS[3].label, pct: getSubTrackPct('computer-networks'), to: '/readiness/concepts/computer-networks' },
      { label: DEFAULT_SPINE_PILLARS[4].label, pct: getSubTrackPct('oops-lld'), to: '/readiness/concepts/oops-lld' },
    ];

    return { total, completed, rows };
  }, [systemDesignWorkspace, csWorkspace]);

  // 7-Day Cadence chart derived cleanly from backend weekly activity or today's focus summary
  const weeklyCadence = useMemo(() => {
    const rawWeek = data?.stats?.weeklyXPHistory;
    if (Array.isArray(rawWeek) && rawWeek.length === 7) {
      const maxVal = Math.max(...rawWeek.map((d) => Number(d.xp || 0)), 1);
      return rawWeek.map((d, idx) => {
        const val = Number(d.xp || 0);
        const pct = val > 0 ? Math.max(18, Math.round((val / maxVal) * 100)) : 12;
        const parsedDate = d.date ? new Date(d.date) : null;
        const dayLabel =
          parsedDate && !Number.isNaN(parsedDate.getTime())
            ? parsedDate.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 3)
            : WEEKDAY_LABELS[idx] || '';
        return {
          label: dayLabel,
          pct,
          isToday: idx === rawWeek.length - 1,
        };
      });
    }
    return WEEKDAY_LABELS.map((label, idx) => ({
      label,
      pct: idx === 6 && (focusToday?.todayMinutes ?? 0) > 0 ? 64 : 14,
      isToday: idx === 6,
    }));
  }, [data?.stats?.weeklyXPHistory, focusToday?.todayMinutes]);

  const primaryAction = readiness?.nextBestActions?.[0];
  const readinessScore = readiness?.dynamicState?.overallScore;
  const roleAlignment = readiness?.dynamicState?.roleAlignment;
  const todayMinutes = focusToday?.todayMinutes ?? 0;
  const todayHoursText =
    todayMinutes >= 60
      ? `${(todayMinutes / 60).toFixed(1)} hrs`
      : `${todayMinutes} min`;
  const ghStats = data?.githubStats;

  if (loading) {
    return (
      <div className="max-w-[1440px] mx-auto w-full">
        <DashboardSkeleton />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center bg-white dark:bg-[#14191F] border border-[rgba(17,19,21,0.1)] dark:border-white/10 rounded-3xl p-10 shadow-xl max-w-md w-full mx-4">
          <div className="w-12 h-12 rounded-2xl bg-[rgba(15,118,110,0.1)] text-[#0F766E] dark:text-[#10B981] flex items-center justify-center font-bold mx-auto mb-5">
            !
          </div>
          <h2 className="text-xl font-bold text-[#111315] dark:text-white mb-2 tracking-tight">
            Workspace Sync Unavailable
          </h2>
          <p className="text-[14px] text-[#5A5E66] dark:text-zinc-400 mb-7 leading-relaxed">{error}</p>
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-3 rounded-full bg-gradient-to-r from-[#0F766E] to-[#10B981] text-white font-semibold hover:opacity-95 transition-opacity"
            >
              Retry Sync
            </button>
            <button
              type="button"
              onClick={logout}
              disabled={isLoggingOut}
              aria-busy={isLoggingOut}
              className="w-full py-3 rounded-full bg-[#F6F5F1] dark:bg-zinc-900 text-[#111315] dark:text-zinc-200 font-semibold border border-[rgba(17,19,21,0.1)] dark:border-white/10"
            >
              {isLoggingOut ? 'Signing out…' : 'Log Out'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <div className="flex flex-col gap-6 max-w-[1400px] mx-auto w-full pb-14">
        {/* 1. Editorial Command Hero + Hairline Telemetry Strip (Zero Generic KPI Boxes) */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28 }}
          className="relative overflow-hidden rounded-[28px] bg-white/90 dark:bg-[#14191F]/95 border border-[rgba(17,19,21,0.08)] dark:border-white/10 p-6 sm:p-8 shadow-[0_18px_46px_-28px_rgba(17,19,21,0.18)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_20px_50px_-28px_rgba(0,0,0,0.7)]"
        >
          <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[radial-gradient(circle,rgba(16,185,129,0.12)_0%,transparent_70%)] dark:bg-[radial-gradient(circle,rgba(52,211,153,0.16)_0%,transparent_70%)]" />
          <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-start sm:items-center gap-4">
              <Link
                to="/profile"
                aria-label="Open profile photo settings"
                className="shrink-0 group"
              >
                <UserAvatar
                  src={avatarUrl}
                  name={fullName}
                  size="lg"
                  shape="rounded"
                  className="ring-2 ring-white dark:ring-white/12 shadow-sm group-hover:scale-105 transition-transform"
                />
              </Link>
              <div>
                <p className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#0F766E] dark:text-[#34D399]">
                  {dateLabel} · ENGINEERING STUDIO
                </p>
                <h1 className="mt-1 text-3xl sm:text-[2.35rem] font-semibold tracking-[-0.03em] text-[#111315] dark:text-[#F3F5F7] leading-tight">
                  {salutation},{' '}
                  <span className="sd-serif-italic sd-gradient-text font-normal">{firstName}.</span>
                </h1>
                <p className="mt-1 text-[13.5px] text-[#5A5E66] dark:text-[#A6B0BD]">
                  DSA V2 patterns, Core CS concept flows, upcoming contests, and shipped builds in one flow.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                to="/projects?create=1"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#F6F5F1] dark:bg-[#1B222A] border border-[rgba(17,19,21,0.1)] dark:border-white/12 text-[12.5px] font-semibold text-[#111315] dark:text-[#F3F5F7] hover:border-[#0F766E]/40 dark:hover:border-[#34D399]/40 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Project</span>
              </Link>
              <Link
                to="/pluto"
                className="sd-gradient-bg inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-[12.5px] font-semibold text-white shadow-[0_12px_26px_-10px_rgba(15,118,110,0.55)] hover:opacity-95 transition-opacity"
              >
                <span>Ask Pluto</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Hairline-divided editorial telemetry row */}
          <div className="relative mt-6 pt-5 border-t border-[rgba(17,19,21,0.07)] dark:border-white/10 grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-4 lg:divide-x lg:divide-[rgba(17,19,21,0.08)] dark:lg:divide-white/10">
            <Link to="/readiness" className="lg:pr-5 group min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#5A5E66] dark:text-[#A6B0BD]">
                <Timer className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#34D399] shrink-0" />
                <span className="truncate">Active Streak</span>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2 flex-nowrap">
                <span className="font-mono text-[22px] font-bold tracking-tight text-[#111315] dark:text-[#F3F5F7] group-hover:text-[#0F766E] dark:group-hover:text-[#34D399] transition-colors whitespace-nowrap">
                  {data?.stats?.currentStreak ?? 0}d
                </span>
                <span className="text-[11.5px] text-[#5A5E66] dark:text-[#A6B0BD] whitespace-nowrap truncate">
                  {data?.stats?.longestStreak ?? 0}d best
                </span>
              </div>
            </Link>

            <Link to="/projects" className="lg:px-5 group min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#5A5E66] dark:text-[#A6B0BD]">
                <FolderGit2 className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#34D399] shrink-0" />
                <span className="truncate">Workspaces</span>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2 flex-nowrap">
                <span className="font-mono text-[22px] font-bold tracking-tight text-[#111315] dark:text-[#F3F5F7] group-hover:text-[#0F766E] dark:group-hover:text-[#34D399] transition-colors whitespace-nowrap">
                  {projects.length}
                </span>
                <span className="text-[11.5px] text-[#5A5E66] dark:text-[#A6B0BD] whitespace-nowrap truncate">
                  {openTaskCount > 0 ? `${openTaskCount} open` : `${activeProjects.length} active`}
                </span>
              </div>
            </Link>

            <Link to="/readiness/concepts" className="lg:px-5 group min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#5A5E66] dark:text-[#A6B0BD]">
                <BookOpen className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#34D399] shrink-0" />
                <span className="truncate">Concept Spine</span>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2 flex-nowrap">
                <span className="font-mono text-[22px] font-bold tracking-tight text-[#111315] dark:text-[#F3F5F7] group-hover:text-[#0F766E] dark:group-hover:text-[#34D399] transition-colors whitespace-nowrap">
                  {conceptStats.total > 0 ? `${conceptStats.completed}/${conceptStats.total}` : '5 Pillars'}
                </span>
                <span className="text-[11.5px] text-[#5A5E66] dark:text-[#A6B0BD] whitespace-nowrap truncate">
                  Core CS
                </span>
              </div>
            </Link>

            <Link to="/readiness" className="lg:pl-5 group min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#5A5E66] dark:text-[#A6B0BD]">
                <TrendingUp className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#34D399] shrink-0" />
                <span className="truncate">Readiness Index</span>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2 flex-nowrap">
                <span className="font-mono text-[22px] font-bold tracking-tight text-[#111315] dark:text-[#F3F5F7] group-hover:text-[#0F766E] dark:group-hover:text-[#34D399] transition-colors whitespace-nowrap">
                  {typeof readinessScore === 'number' ? `${Math.round(readinessScore)}%` : 'Unscored'}
                </span>
                <span className="text-[11.5px] text-[#5A5E66] dark:text-[#A6B0BD] whitespace-nowrap truncate">
                  {roleAlignment?.role || 'View telemetry'}
                </span>
              </div>
            </Link>
          </div>
        </motion.section>

        {/* 2. Unified Cinematic Obsidian Stage (Action Bridge + Embedded 7-Day Rhythm) */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.06 }}
          className="sd-obsidian-stage rounded-[28px] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch"
        >
          {/* Left (7 cols): Next Connected Engineering Move */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#10B981]">
                <Compass className="w-3.5 h-3.5" />
                <span>Next Connected Action</span>
              </div>
              <h2 className="text-2xl sm:text-[1.75rem] font-semibold tracking-tight text-white leading-snug">
                {primaryAction?.title ||
                  (activeProjects[0]
                    ? `Advance ${activeProjects[0].name}`
                    : 'Choose your next concept spine or engineering build')}
              </h2>
              <p className="text-[13.5px] text-white/70 leading-relaxed max-w-xl">
                {primaryAction?.why ||
                  primaryAction?.description ||
                  'Pair a sequential System Design or Core CS concept with a protected deep-work block.'}
              </p>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Link
                  to={primaryAction?.actionUrl || '/readiness/concepts'}
                  className="rounded-2xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 p-4 transition-colors"
                >
                  <div className="font-mono text-[10px] text-[#10B981]">STEP 01 · ORIENT</div>
                  <div className="mt-1 text-[13.5px] font-semibold text-white">
                    Open Concept Flows →
                  </div>
                </Link>
                <Link
                  to="/pluto"
                  className="rounded-2xl bg-[rgba(15,118,110,0.28)] hover:bg-[rgba(15,118,110,0.4)] border border-[#10B981]/50 p-4 transition-colors"
                >
                  <div className="font-mono text-[10px] text-[#A7F3D0]">STEP 02 · REASON</div>
                  <div className="mt-1 text-[13.5px] font-semibold text-white">
                    Ask Pluto AI →
                  </div>
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-white/55">
                <span>Quick ask:</span>
                {[
                  { label: 'DSA Hint', q: 'Give me a no-spoiler hint on my weakest DSA pattern' },
                  { label: 'System Design', q: 'Quiz me on System Design trade-offs' },
                  { label: 'Resume Gap', q: 'How can I improve my resume ATS alignment?' },
                ].map((item) => (
                  <Link
                    key={item.label}
                    to={`/pluto?q=${encodeURIComponent(item.q)}`}
                    className="px-2.5 py-0.5 rounded-full bg-white/[0.07] hover:bg-[#10B981] hover:text-[#052E16] border border-white/10 font-mono text-white/85 transition-colors"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>
          </div>

          {/* Right (5 cols): Embedded Dark-Glass 7-Day Cadence Rhythm */}
          <div className="lg:col-span-5 rounded-2xl bg-white/[0.05] border border-white/10 p-5 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#10B981]">
                  7-Day Execution Rhythm
                </p>
                <p className="mt-1 text-[12px] text-white/65">
                  Today: {todayHoursText} · Streak: {data?.stats?.currentStreak ?? 0}d
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-white/[0.07] border border-white/10 font-mono text-[10.5px] text-[#10B981]">
                {data?.stats?.totalActiveDays ?? 0} active days
              </span>
            </div>

            <div className="flex items-end gap-2 h-32 pt-2">
              {weeklyCadence.map((day, idx) => (
                <div
                  key={`${day.label}-${idx}`}
                  className="flex-1 flex flex-col items-center gap-2 h-full justify-end"
                >
                  <div className="w-full flex-1 rounded-xl bg-white/[0.04] border border-white/[0.06] overflow-hidden flex items-end p-0.5">
                    <div
                      className={`w-full rounded-lg transition-all duration-300 ${
                        day.isToday
                          ? 'bg-gradient-to-t from-[#0F766E] to-[#10B981]'
                          : 'bg-[#10B981]/30'
                      }`}
                      style={{ height: `${day.pct}%` }}
                    />
                  </div>
                  <span
                    className={`font-mono text-[10px] ${
                      day.isToday ? 'font-bold text-[#10B981]' : 'text-white/50'
                    }`}
                  >
                    {day.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </motion.section>

        {/* 3. Editorial 12-Col Grid: Upcoming DSA Contests (7) + Spine & Builds (5) */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.34, delay: 0.12 }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
        >
          {/* Left (7 cols): Upcoming DSA Contests */}
          <div className="lg:col-span-7 min-w-0">
            <UpcomingContestsPanel />
          </div>

          {/* Right (5 cols): Consolidated Core CS Spine, Builds & Career Proof */}
          <div className="lg:col-span-5 rounded-[24px] bg-white dark:bg-[#14191F] border border-[rgba(17,19,21,0.08)] dark:border-white/10 p-6 space-y-6 shadow-[0_18px_42px_-28px_rgba(17,19,21,0.22)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_18px_42px_-24px_rgba(0,0,0,0.6)]">
            {/* Core CS & System Design Pillars */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#0F766E] dark:text-[#34D399]">
                    01 · Concept Spine
                  </p>
                  <h3 className="mt-1 text-[16px] font-semibold text-[#111315] dark:text-[#F3F5F7]">
                    System &amp; Core CS Mastery
                  </h3>
                </div>
                <Link
                  to="/readiness/concepts"
                  className="text-[12px] font-semibold text-[#0F766E] dark:text-[#34D399] hover:opacity-80"
                >
                  Open Flows →
                </Link>
              </div>
              <div className="mt-3.5 space-y-2.5">
                {conceptStats.rows.map((row) => (
                  <Link
                    key={row.label}
                    to={row.to}
                    className="block group"
                  >
                    <div className="flex items-center justify-between text-[12.5px] font-medium text-[#111315] dark:text-[#D5DCE4] mb-1">
                      <span className="group-hover:text-[#0F766E] dark:group-hover:text-[#34D399] transition-colors">
                        {row.label}
                      </span>
                      <span className="font-mono text-[11px] text-[#0F766E] dark:text-[#34D399]">
                        {row.pct}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#F6F5F1] dark:bg-[#1B222A] overflow-hidden">
                      <div
                        className="h-full sd-gradient-bg rounded-full transition-all duration-300"
                        style={{ width: `${Math.max(row.pct, 3)}%` }}
                      />
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            {/* Active Project Builds */}
            <div className="pt-5 border-t border-[rgba(17,19,21,0.07)] dark:border-white/10">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#0F766E] dark:text-[#34D399]">
                    02 · Active Builds
                  </p>
                  <h3 className="mt-0.5 text-[15px] font-semibold text-[#111315] dark:text-[#F3F5F7]">
                    Project Workspaces
                  </h3>
                </div>
                <Link
                  to="/projects"
                  className="text-[12px] font-semibold text-[#0F766E] dark:text-[#34D399] hover:opacity-80"
                >
                  View Board →
                </Link>
              </div>

              {activeProjects.length > 0 ? (
                <div className="space-y-2">
                  {activeProjects.map((proj) => (
                    <div
                      key={proj.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-[#F6F5F1] dark:bg-[#1B222A] px-3 py-2 border border-[rgba(17,19,21,0.06)] dark:border-white/10"
                    >
                      <button
                        type="button"
                        onClick={() => navigate(`/projects?project=${proj.id}`)}
                        className="text-left text-[12.5px] font-semibold text-[#111315] dark:text-[#F3F5F7] hover:text-[#0F766E] dark:hover:text-[#34D399] truncate"
                      >
                        {proj.name}
                      </button>
                      <Link
                        to={`/projects?project=${encodeURIComponent(proj.id)}`}
                        className="shrink-0 text-[11px] font-semibold text-[#0F766E] dark:text-[#34D399] hover:underline"
                      >
                        Open →
                      </Link>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3 rounded-xl bg-[#F6F5F1] dark:bg-[#1B222A] px-3.5 py-2.5 border border-[rgba(17,19,21,0.06)] dark:border-white/10">
                  <span className="text-[12px] text-[#5A5E66] dark:text-[#A6B0BD]">
                    Start your first tracked build
                  </span>
                  <Link
                    to="/projects?create=1"
                    className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#111315] dark:bg-[#10B981] text-white dark:text-[#052E16] px-3 py-1 text-[11px] font-semibold"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Create</span>
                  </Link>
                </div>
              )}
            </div>

            {/* GitHub & Resume Proof Compact Strip */}
            <div className="pt-5 border-t border-[rgba(17,19,21,0.07)] dark:border-white/10 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 text-[12px] font-medium text-[#111315] dark:text-[#D5DCE4]">
                  <img
                    src={githubLogo}
                    alt="GitHub"
                    className="w-4 h-4 object-contain opacity-85 dark:invert"
                  />
                  <span>
                    {ghStats
                      ? `${ghStats.repos || 0} repos · ${ghStats.totalStars || 0} stars`
                      : 'GitHub not connected'}
                  </span>
                </div>
                {!ghStats && (
                  <Link
                    to="/profile?tab=platforms"
                    className="text-[11.5px] font-semibold text-[#0F766E] dark:text-[#34D399] hover:underline"
                  >
                    Connect →
                  </Link>
                )}
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#111315] dark:text-[#D5DCE4]">
                  <FileText className="w-3.5 h-3.5 text-[#0F766E] dark:text-[#34D399]" />
                  <span>
                    Resume Studio ·{' '}
                    {roleAlignment?.matchScore ? `${Math.round(roleAlignment.matchScore)}% fit` : 'ATS Ready'}
                  </span>
                </div>
                <Link
                  to="/resume"
                  className="text-[11.5px] font-semibold text-[#0F766E] dark:text-[#34D399] hover:underline"
                >
                  Open Studio →
                </Link>
              </div>
            </div>
          </div>
        </motion.section>
      </div>
    </ErrorBoundary>
  );
};

const DashboardPage: React.FC = () => {
  const existingClient = useContext(QueryClientContext);
  if (!existingClient) {
    return (
      <QueryClientProvider client={queryClient}>
        <DashboardPageContent />
      </QueryClientProvider>
    );
  }
  return <DashboardPageContent />;
};

export default DashboardPage;
