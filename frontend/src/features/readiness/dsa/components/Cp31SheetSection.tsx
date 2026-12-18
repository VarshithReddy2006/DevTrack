import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useInRouterContext } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Award,
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  Info,
  Link2Off,
  Play,
  RefreshCw,
} from 'lucide-react';
import { cp31Api } from '../cp31Api';
import { CP31_PARTNER, CP31_RANK_BANDS, getPublicCp31AffiliateUrl } from '../cp31Partner';
import type {
  Cp31CatalogMode,
  Cp31Group,
  Cp31Rating,
  Cp31SyncState,
  Cp31VerdictStatus,
} from '../cp31Types';

type FilterMode = 'all' | 'solved' | 'todo';

interface RowSyncFeedback {
  verdictStatus: Cp31VerdictStatus;
  message: string | null;
  isError?: boolean;
}

export interface Cp31SheetSectionProps {
  initialRating?: number | null;
  onRatingChange?: (rating: Cp31Rating | null) => void;
  onSyncNow?: () => void;
  isSyncing?: boolean;
}

function SyncStateBanner({
  syncState,
  onSyncNow,
  isSyncing,
}: {
  syncState: Cp31SyncState;
  onSyncNow?: () => void;
  isSyncing?: boolean;
}) {
  const inRouter = useInRouterContext();

  if (syncState.status === 'unlinked') {
    return (
      <div
        role="status"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-sm text-amber-950 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-100"
      >
        <div className="flex items-start gap-3">
          <Link2Off size={18} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <p className="font-semibold">Progress unavailable — Codeforces handle not linked</p>
            <p className="mt-0.5 text-xs text-amber-800/90 dark:text-amber-200/80">
              Connect your Codeforces handle in your profile to automatically mark solved CP-31
              problems and enable 24-hour sync. You can still browse all 12 rating tiers and open
              problems directly.
            </p>
          </div>
        </div>
        {inRouter ? (
          <Link
            to="/profile"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-amber-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-slate-950"
          >
            Link Codeforces handle <ArrowUpRight size={13} />
          </Link>
        ) : (
          <a
            href="/profile"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-amber-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-slate-950"
          >
            Link Codeforces handle <ArrowUpRight size={13} />
          </a>
        )}
      </div>
    );
  }

  if (syncState.status === 'first_sync_pending') {
    return (
      <div
        role="status"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-200 bg-sky-50/90 p-4 text-sm text-sky-950 dark:border-sky-500/30 dark:bg-sky-950/30 dark:text-sky-100"
      >
        <div className="flex items-start gap-3">
          <Info size={18} className="mt-0.5 shrink-0 text-sky-600 dark:text-sky-400" />
          <div>
            <p className="font-semibold">
              Progress unavailable — awaiting first sync for{' '}
              <span className="font-mono">{syncState.handle}</span>
            </p>
            <p className="mt-0.5 text-xs text-sky-800/90 dark:text-sky-200/80">
              Run your first Codeforces sync to mark previously solved problems as Solved and
              remaining problems as To do.
            </p>
          </div>
        </div>
        {onSyncNow && (
          <button
            type="button"
            disabled={isSyncing}
            onClick={onSyncNow}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[#0F766E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0D625B] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw size={13} className={isSyncing ? 'animate-spin' : undefined} />
            {isSyncing ? 'Syncing…' : 'Sync Codeforces Now'}
          </button>
        )}
      </div>
    );
  }

  if (syncState.status === 'sync_error') {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50/90 p-4 text-sm text-rose-950 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-100"
      >
        <div className="flex items-start gap-3">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-rose-600 dark:text-rose-400" />
          <div>
            <p className="font-semibold">
              {syncState.progressAvailable
                ? 'Codeforces sync failed — showing last synced progress'
                : 'Progress unavailable — Codeforces sync failed'}
            </p>
            <p className="mt-0.5 text-xs text-rose-800/90 dark:text-rose-200/80">
              {syncState.syncError ?? 'Unable to reach Codeforces right now. Try syncing again.'}
            </p>
          </div>
        </div>
        {onSyncNow && (
          <button
            type="button"
            disabled={isSyncing}
            onClick={onSyncNow}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-3.5 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-50 cursor-pointer dark:border-rose-500/40 dark:bg-[#1B222A] dark:text-rose-200"
          >
            <RefreshCw size={13} className={isSyncing ? 'animate-spin' : undefined} />
            Retry Sync
          </button>
        )}
      </div>
    );
  }

  if (syncState.status === 'incomplete_history') {
    return (
      <div
        role="status"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-sm text-amber-950 dark:border-amber-500/30 dark:bg-amber-950/25 dark:text-amber-100"
      >
        <div className="flex items-start gap-3">
          <Info size={18} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <p className="font-semibold">Partial submission history indexed</p>
            <p className="mt-0.5 text-xs text-amber-800/90 dark:text-amber-200/80">
              Codeforces reports {syncState.reportedSolvedCount} solved problems for{' '}
              <span className="font-mono">{syncState.handle}</span>, while{' '}
              {syncState.indexedSolvedCount} accepted problem records are currently indexed. Older
              solves may appear as To do until your next full sync completes, or you can use Sync
              on any row.
            </p>
          </div>
        </div>
        {onSyncNow && (
          <button
            type="button"
            disabled={isSyncing}
            onClick={onSyncNow}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50 cursor-pointer dark:border-amber-500/40 dark:bg-[#1B222A] dark:text-amber-100"
          >
            <RefreshCw size={13} className={isSyncing ? 'animate-spin' : undefined} />
            {isSyncing ? 'Syncing…' : 'Sync Full History'}
          </button>
        )}
      </div>
    );
  }

  return null;
}

function GroupDetailView({
  group,
  catalogMode,
  progressAvailable,
  canSyncProblem,
  focusFirstTodo,
  onBack,
}: {
  group: Cp31Group;
  catalogMode: Cp31CatalogMode;
  progressAvailable: boolean;
  canSyncProblem: boolean;
  focusFirstTodo?: boolean;
  onBack: () => void;
}) {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [rowFeedback, setRowFeedback] = useState<Record<string, RowSyncFeedback>>({});
  const detailContainerRef = useRef<HTMLDivElement | null>(null);
  const firstTodoRef = useRef<HTMLLIElement | null>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    const target = focusFirstTodo && firstTodoRef.current ? firstTodoRef.current : detailContainerRef.current;
    if (target && typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    detailContainerRef.current?.focus({ preventScroll: true });
  }, [group.rating, focusFirstTodo]);

  const problemSync = useMutation({
    mutationFn: (problemKey: string) => cp31Api.syncProblem(problemKey),
    onSuccess: (res, problemKey) => {
      const verdictStatus: Cp31VerdictStatus =
        res.verdictStatus ?? (res.solved ? 'accepted' : res.submitted ? 'attempted' : 'none');
      let message: string | null = null;
      if (verdictStatus === 'none') {
        message = 'No submission found on Codeforces.';
      } else if (verdictStatus === 'pending') {
        message = 'Submission verdict is still testing on Codeforces. Check again shortly.';
      } else if (verdictStatus === 'attempted') {
        message = 'Attempt recorded on Codeforces — not yet accepted (remains To do).';
      }
      setRowFeedback((prev) => ({
        ...prev,
        [problemKey]: { verdictStatus, message, isError: false },
      }));
      void queryClient.invalidateQueries({ queryKey: ['cp31Sheet'] });
    },
    onError: (_err, problemKey) => {
      setRowFeedback((prev) => ({
        ...prev,
        [problemKey]: {
          verdictStatus: 'none',
          message: 'Could not check Codeforces. Try again.',
          isError: true,
        },
      }));
    },
  });

  const filteredProblems = useMemo(() => {
    if (!progressAvailable || filter === 'all') return group.problems;
    if (filter === 'solved') return group.problems.filter((p) => p.solved);
    return group.problems.filter((p) => !p.solved);
  }, [group.problems, filter, progressAvailable]);

  const firstTodoKey = useMemo(
    () => (progressAvailable ? group.problems.find((p) => !p.solved)?.problemKey ?? null : null),
    [group.problems, progressAvailable]
  );

  return (
    <div ref={detailContainerRef} tabIndex={-1} className="space-y-4 outline-none">
      {/* Compact Header & Filter Bar */}
      <div className="space-y-3 rounded-2xl border border-[#E5E3DC] bg-white p-3.5 shadow-xs dark:border-white/10 dark:bg-[#14191F] sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] px-3 py-1.5 text-xs font-semibold text-[#111315] hover:border-[#0F766E]/40 cursor-pointer dark:border-white/15 dark:bg-[#1B222A] dark:text-white"
          >
            <ArrowLeft size={14} /> All 12 Rating Groups
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] px-2.5 py-1 text-xs font-bold text-[#111315] tabular-nums dark:border-white/10 dark:bg-white/5 dark:text-white">
              Rating {group.rating}
            </span>
            <span className="rounded-xl border border-[#0F766E]/25 bg-[#ECFDF5] px-2.5 py-1 text-xs font-semibold text-[#0F766E] tabular-nums dark:border-teal-500/30 dark:bg-teal-950/40 dark:text-emerald-300">
              {progressAvailable && group.solvedCount !== null
                ? `${group.solvedCount} / ${group.totalCount} solved`
                : `Progress unavailable (${group.totalCount} problems)`}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#EFECE4] pt-3 dark:border-white/10">
          <div
            role="group"
            aria-label="Filter problems by completion status"
            className="inline-flex rounded-xl bg-[#EFECE4]/80 p-1 dark:bg-[#1B222A]"
          >
            {(
              [
                ['all', `All (${group.totalCount})`],
                [
                  'solved',
                  progressAvailable && group.solvedCount !== null
                    ? `Solved (${group.solvedCount})`
                    : 'Solved',
                ],
                [
                  'todo',
                  progressAvailable && group.solvedCount !== null
                    ? `To do (${group.totalCount - group.solvedCount})`
                    : 'To do',
                ],
              ] as Array<[FilterMode, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                disabled={!progressAvailable && key !== 'all'}
                aria-pressed={filter === key}
                onClick={() => setFilter(key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  filter === key
                    ? 'bg-white text-[#0F766E] shadow-xs dark:bg-[#14191F] dark:text-[#34D399]'
                    : 'text-[#5A5E66] hover:text-[#111315] dark:text-[#A6B0BD] dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <p className="text-xs text-[#5A5E66] dark:text-[#A6B0BD]">
            {catalogMode === 'approved'
              ? 'Official CP-31 order · Tags hidden to prevent solution spoilers'
              : 'Sample preview order · Tags hidden by default'}
          </p>
        </div>
      </div>

      {/* Problem Rows */}
      <div className="overflow-hidden rounded-2xl border border-[#E5E3DC] bg-white dark:border-white/10 dark:bg-[#14191F]">
        {filteredProblems.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#5A5E66] dark:text-[#A6B0BD]">
            {filter === 'solved'
              ? `No solved problems recorded yet in Rating ${group.rating}.`
              : `All ${group.totalCount} problems in Rating ${group.rating} are solved!`}
          </div>
        ) : (
          <ul className="divide-y divide-[#EFECE4] dark:divide-white/10">
            {filteredProblems.map((problem) => {
              const isChecking =
                problemSync.isPending && problemSync.variables === problem.problemKey;
              const feedback = rowFeedback[problem.problemKey];
              const isPending = !problem.solved && feedback?.verdictStatus === 'pending';
              const isAttempted =
                !problem.solved &&
                !isPending &&
                (Boolean(problem.submitted) || feedback?.verdictStatus === 'attempted');

              const statusLabel = problem.solved
                ? 'Solved'
                : isPending
                  ? 'To do · Pending verdict'
                  : isAttempted
                    ? 'To do · Attempted'
                    : progressAvailable
                      ? 'To do'
                      : 'Unavailable';

              const badgeClass = problem.solved
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                : isPending || isAttempted
                  ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200'
                  : 'border-[#E5E3DC] bg-white text-[#5A5E66] dark:border-white/15 dark:bg-[#1B222A] dark:text-[#A6B0BD]';

              return (
                <li
                  key={problem.problemKey}
                  ref={problem.problemKey === firstTodoKey ? firstTodoRef : undefined}
                  className="flex flex-col gap-2.5 px-4 py-3.5 transition-colors hover:bg-[#FAF9F6] dark:hover:bg-white/[0.03] sm:px-5"
                >
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
                      <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg border border-[#E5E3DC] bg-[#FAF9F6] text-xs font-bold text-[#5A5E66] tabular-nums dark:border-white/10 dark:bg-white/5 dark:text-[#A6B0BD]">
                        {String(problem.order).padStart(2, '0')}
                      </span>

                      {progressAvailable ? (
                        problem.solved ? (
                          <CheckCircle2
                            size={18}
                            aria-label="Solved"
                            className="mt-0.5 shrink-0 text-[#0F766E] sm:mt-0 dark:text-emerald-400"
                          />
                        ) : (
                          <Circle
                            size={18}
                            aria-label="To do"
                            className="mt-0.5 shrink-0 text-[#B8BCC4] sm:mt-0 dark:text-[#5A6573]"
                          />
                        )
                      ) : (
                        <Circle
                          size={18}
                          aria-label="Progress unavailable"
                          className="mt-0.5 shrink-0 text-[#D5D3CA] sm:mt-0 dark:text-white/20"
                        />
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[#111315] line-clamp-2 dark:text-[#F3F5F7]">
                            {problem.title}
                          </span>
                          <span className="shrink-0 rounded-md border border-[#E5E3DC] bg-[#FAF9F6] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#5A5E66] dark:border-white/10 dark:bg-white/5 dark:text-[#A6B0BD]">
                            {problem.contestId}
                            {problem.index}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end sm:gap-2.5">
                      <span
                        aria-live="polite"
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badgeClass}`}
                      >
                        {problem.solved && <CheckCircle2 size={12} aria-hidden="true" />}
                        {isPending && <Clock size={12} aria-hidden="true" />}
                        {statusLabel}
                      </span>

                      <div className="flex items-center gap-2">
                        <a
                          href={problem.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-[#E5E3DC] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F766E] transition-colors hover:border-[#0F766E]/40 hover:bg-[#ECFDF5] dark:border-white/15 dark:bg-[#1B222A] dark:text-emerald-400 dark:hover:bg-teal-950/40"
                        >
                          Codeforces <ExternalLink size={12} />
                        </a>
                        {canSyncProblem && (
                          <button
                            type="button"
                            aria-label={`Sync ${problem.title}`}
                            aria-busy={isChecking}
                            disabled={problemSync.isPending}
                            onClick={() => problemSync.mutate(problem.problemKey)}
                            className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-[#E5E3DC] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F766E] hover:bg-[#ECFDF5] disabled:opacity-50 cursor-pointer dark:border-white/15 dark:bg-[#1B222A] dark:text-emerald-400 dark:hover:bg-teal-950/40"
                          >
                            <RefreshCw
                              size={12}
                              aria-hidden="true"
                              className={isChecking ? 'animate-spin' : undefined}
                            />
                            {isChecking ? 'Checking…' : 'Sync'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {feedback?.message && !problem.solved && (
                    <p
                      role="status"
                      className={`text-right text-xs ${
                        feedback.isError
                          ? 'text-rose-700 dark:text-rose-300'
                          : 'text-[#5A5E66] dark:text-[#A6B0BD]'
                      }`}
                    >
                      {feedback.message}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

export function Cp31SheetSection({
  initialRating,
  onRatingChange,
  onSyncNow,
  isSyncing,
}: Cp31SheetSectionProps) {
  const [selectedRating, setSelectedRating] = useState<Cp31Rating | null>(() =>
    initialRating && initialRating >= 800 && initialRating <= 1900
      ? (initialRating as Cp31Rating)
      : null
  );
  const [focusFirstTodo, setFocusFirstTodo] = useState(false);

  useEffect(() => {
    if (initialRating && initialRating >= 800 && initialRating <= 1900) {
      setSelectedRating(initialRating as Cp31Rating);
    } else if (initialRating === null) {
      setSelectedRating(null);
    }
  }, [initialRating]);

  const query = useQuery({
    queryKey: ['cp31Sheet'],
    queryFn: () => cp31Api.getSheet(),
    staleTime: 30_000,
  });

  const selectGroup = (rating: Cp31Rating | null, jumpToTodo = false) => {
    setFocusFirstTodo(jumpToTodo);
    setSelectedRating(rating);
    onRatingChange?.(rating);
  };

  if (query.isLoading) {
    return (
      <div className="space-y-4 animate-pulse" aria-busy="true">
        <div className="h-28 rounded-2xl bg-slate-200/70 dark:bg-white/10" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-32 rounded-2xl bg-slate-200/70 dark:bg-white/10" />
          ))}
        </div>
      </div>
    );
  }

  if (!query.data) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-[#E5E3DC] bg-white p-6 text-sm text-[#5A5E66] dark:border-white/10 dark:bg-[#14191F] dark:text-[#A6B0BD]"
      >
        Could not load the CP-31 Practice Sheet right now. Try refreshing or clicking Sync Now.
      </div>
    );
  }

  const sheet = query.data;
  const activeGroup = selectedRating
    ? sheet.groups.find((g) => g.rating === selectedRating) ?? null
    : null;

  const resumeGroup =
    sheet.syncState.progressAvailable &&
    sheet.totalSolved !== null &&
    sheet.totalSolved < sheet.totalProblems
      ? sheet.groups.find((g) => (g.solvedCount ?? 0) < g.totalCount) ?? null
      : null;

  const affiliateUrl = sheet.tlePrimeAffiliate?.url ?? getPublicCp31AffiliateUrl();
  const affiliateLabel =
    sheet.tlePrimeAffiliate?.label ?? 'Explore TLE Eliminators & TLE Prime';
  const affiliateDisclosure =
    sheet.tlePrimeAffiliate?.disclosure ?? CP31_PARTNER.defaultDisclosure;
  const affiliationStatement =
    sheet.attribution.affiliationStatement ?? CP31_PARTNER.affiliationStatement;

  return (
    <div className="space-y-6 pb-24 md:pb-20">
      {/* Partner Hero & Attribution */}
      <section className="rounded-3xl border border-[#0F766E]/20 bg-gradient-to-br from-[#ECFDF5]/70 via-white to-[#FAF9F6] p-5 shadow-[0_14px_34px_-24px_rgba(15,118,110,0.28)] dark:border-emerald-500/25 dark:from-[#0D2926]/70 dark:via-[#14191F] dark:to-[#11161C] sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-lg border border-[#0F766E]/25 bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#0F766E] dark:border-teal-500/30 dark:bg-teal-950/40 dark:text-emerald-300">
                <Award size={12} /> {CP31_PARTNER.affiliationBadge}
              </span>
              {sheet.catalogMode === 'sample' && (
                <span className="inline-flex items-center rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-200">
                  Preview · Sample Data (Pending Official Export)
                </span>
              )}
            </div>

            <h2 className="text-xl font-bold tracking-tight text-[#111315] dark:text-white">
              CP-31 Practice Sheet × {sheet.attribution.organization} (800 – 1900)
            </h2>
            <p className="text-xs leading-relaxed text-[#4B515B] dark:text-[#A6B0BD]">
              {affiliationStatement} Curated by{' '}
              <strong className="font-semibold text-[#111315] dark:text-white">
                {sheet.attribution.creator}
              </strong>{' '}
              and{' '}
              <strong className="font-semibold text-[#111315] dark:text-white">
                {sheet.attribution.organization}
              </strong>
              .{' '}
              {sheet.catalogMode === 'approved'
                ? '12 rating tiers × 31 handpicked problems in official order, kept spoiler-free by default.'
                : '12 rating tiers × 31 sample Codeforces problems in preview order, kept spoiler-free by default.'}
            </p>
            <p className="text-[11px] text-[#5A5E66] dark:text-[#8C98A8]">
              Recommended pacing: if your Codeforces rating is <strong>X</strong>, start around{' '}
              <strong>X − 200</strong> to build pattern intuition across fresh contest ideas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {resumeGroup && !activeGroup && (
              <button
                type="button"
                onClick={() => selectGroup(resumeGroup.rating, true)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0D625B] cursor-pointer"
              >
                <Play size={12} /> Resume practice ({resumeGroup.rating})
              </button>
            )}
            <a
              href={sheet.attribution.officialSheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                resumeGroup && !activeGroup
                  ? 'border border-[#E5E3DC] bg-white text-[#111315] hover:border-[#0F766E]/40 hover:bg-[#FAF9F6] dark:border-white/15 dark:bg-[#1B222A] dark:text-white'
                  : 'bg-[#0F766E] text-white hover:bg-[#0D625B]'
              }`}
            >
              Official CP-31 Sheet <ExternalLink size={13} />
            </a>
            <a
              href={sheet.attribution.announcementUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[#E5E3DC] bg-white px-3.5 py-2 text-xs font-semibold text-[#111315] transition-colors hover:border-[#0F766E]/40 hover:bg-[#FAF9F6] dark:border-white/15 dark:bg-[#1B222A] dark:text-white"
            >
              Priyansh’s Announcement <ExternalLink size={13} />
            </a>
          </div>
        </div>

        {/* Rank Progression Strip */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {CP31_RANK_BANDS.map((band) => {
            const bandGroups = sheet.groups.filter((g) =>
              (band.ratings as readonly number[]).includes(g.rating)
            );
            const bandTotal = bandGroups.reduce((sum, g) => sum + g.totalCount, 0) || band.ratings.length * 31;
            const bandSolved =
              sheet.syncState.progressAvailable && bandGroups.length
                ? bandGroups.reduce((sum, g) => sum + (g.solvedCount ?? 0), 0)
                : null;
            const isCurrentBand = activeGroup
              ? (band.ratings as readonly number[]).includes(activeGroup.rating)
              : false;

            return (
              <button
                key={band.id}
                type="button"
                onClick={() => selectGroup(band.ratings[0])}
                className={`rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                  isCurrentBand
                    ? 'border-[#0F766E] bg-[#ECFDF5] dark:border-emerald-400 dark:bg-emerald-950/40'
                    : 'border-[rgba(17,19,21,0.08)] bg-white/85 hover:border-[#0F766E]/40 dark:border-white/10 dark:bg-white/5'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-xs">
                  <span className="font-bold text-[#111315] dark:text-white">{band.label}</span>
                  <span className="font-semibold text-[#0F766E] tabular-nums dark:text-emerald-400">
                    {bandSolved !== null ? `${bandSolved}/${bandTotal}` : `—/${bandTotal}`}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#5A5E66] tabular-nums dark:text-[#A6B0BD]">
                  {band.ratings[0]} – {band.ratings[band.ratings.length - 1]}
                </p>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#EFECE4] pt-4 text-xs dark:border-white/10">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-semibold text-[#111315] tabular-nums dark:text-white">
              {sheet.catalogMode === 'approved'
                ? 'Overall CP-31 Progress: '
                : 'Preview Progress (Sample Catalog): '}
              <span className="text-[#0F766E] dark:text-emerald-400">
                {sheet.syncState.progressAvailable && sheet.totalSolved !== null
                  ? `${sheet.totalSolved} / ${sheet.totalProblems} solved`
                  : `Unavailable (${sheet.totalProblems} problems)`}
              </span>
            </span>
            {sheet.syncState.handle && (
              <span className="text-[#5A5E66] dark:text-[#A6B0BD]">
                Handle: <span className="font-mono font-semibold">{sheet.syncState.handle}</span>
              </span>
            )}
            {sheet.syncState.handle && (
              <span className="text-[#5A5E66] dark:text-[#A6B0BD]">
                Auto-syncs every {sheet.syncState.syncIntervalHours ?? 24}h
              </span>
            )}
          </div>

          {affiliateUrl && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#0F766E]/25 bg-white px-3 py-2 dark:border-emerald-500/30 dark:bg-[#1B222A]">
              <a
                href={affiliateUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#0F766E] hover:underline dark:text-emerald-400"
              >
                {affiliateLabel} <ExternalLink size={12} />
              </a>
              <span className="text-[11px] text-[#5A5E66] dark:text-[#A6B0BD]">
                ({affiliateDisclosure})
              </span>
            </div>
          )}
        </div>
      </section>

      <SyncStateBanner
        syncState={sheet.syncState}
        onSyncNow={onSyncNow}
        isSyncing={isSyncing}
      />

      {activeGroup ? (
        <GroupDetailView
          group={activeGroup}
          catalogMode={sheet.catalogMode}
          progressAvailable={sheet.syncState.progressAvailable}
          canSyncProblem={Boolean(sheet.syncState.handle)}
          focusFirstTodo={focusFirstTodo}
          onBack={() => selectGroup(null)}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {sheet.groups.map((group) => {
            const pct =
              sheet.syncState.progressAvailable && group.solvedCount !== null
                ? Math.round((group.solvedCount / group.totalCount) * 100)
                : 0;

            return (
              <button
                key={group.rating}
                type="button"
                onClick={() => selectGroup(group.rating)}
                className="group flex flex-col justify-between rounded-2xl border border-[#E5E3DC] bg-white p-4 text-left shadow-xs transition-all hover:border-[#0F766E]/45 hover:shadow-md cursor-pointer dark:border-white/10 dark:bg-[#14191F]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] px-2.5 py-1 text-base font-bold text-[#111315] tabular-nums dark:border-white/10 dark:bg-white/5 dark:text-white">
                    {group.rating}
                  </span>
                  <span className="text-xs font-semibold text-[#0F766E] tabular-nums dark:text-emerald-400">
                    {sheet.syncState.progressAvailable && group.solvedCount !== null
                      ? `${group.solvedCount} / ${group.totalCount} solved`
                      : `— / ${group.totalCount}`}
                  </span>
                </div>

                <div className="mt-4 space-y-2">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EFECE4] dark:bg-white/10">
                    <div
                      className="h-full rounded-full bg-[#0F766E] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-end text-xs font-semibold text-[#0F766E] group-hover:underline dark:text-emerald-400">
                    Open →
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
