import React, { useEffect, useState } from 'react';
import { History, Flame, CheckCircle, ChevronRight, Timer, Maximize2 } from 'lucide-react';
import { focusService, type FocusSummary } from '../services/focusService';

interface FocusTodayCompactProps {
  onOpenHistory: () => void;
  onToggleZen?: () => void;
  zenActive?: boolean;
  summary?: FocusSummary | null;
  /** Change this to load the summary again, for example after a session ends. */
  refreshKey?: unknown;
}

export const FocusTodayCompact: React.FC<FocusTodayCompactProps> = ({
  onOpenHistory,
  onToggleZen,
  zenActive = false,
  summary: externalSummary,
  refreshKey,
}) => {
  const [loadedSummary, setLoadedSummary] = useState<FocusSummary | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const summary = externalSummary ?? loadedSummary;

  useEffect(() => {
    if (externalSummary) return;
    let current = true;
    setFailed(false);
    focusService.getTodaySummary()
      .then((next) => { if (current) setLoadedSummary(next); })
      .catch(() => {
        if (!current) return;
        setLoadedSummary(null);
        setFailed(true);
      });
    return () => { current = false; };
  }, [externalSummary, refreshKey, attempt]);

  return (
    <header className="w-full bg-white/90 dark:bg-[#121216] border border-zinc-200 dark:border-zinc-800/80 rounded-3xl px-5 py-4 sm:px-6 shadow-sm">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Left: Focus Studio Heading + Compact Today Stats */}
        <div className="flex flex-wrap items-center gap-4 sm:gap-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 flex-shrink-0 flex items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Timer className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-black tracking-tight text-slate-900 dark:text-white leading-none">
                Focus Studio
              </h1>
              <span className="inline-block mt-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Today&apos;s Focus
              </span>
            </div>
          </div>

          <div className="h-8 w-px bg-zinc-200 dark:bg-zinc-800 hidden sm:block" />

          {summary ? (
            <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs text-zinc-600 dark:text-zinc-300">
              <span className="flex items-baseline gap-1.5">
                <span className="text-xl font-black tracking-tight text-slate-900 dark:text-white tabular-nums">
                  {summary.todayMinutes}
                </span>
                <span className="font-medium text-zinc-500 dark:text-zinc-400">minutes completed</span>
              </span>
              <span className="flex items-center gap-1 font-medium">
                <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                {summary.completedSessionsToday} sprints completed
              </span>
              <span className="flex items-center gap-1 text-[#0F766E] dark:text-[#10B981] font-semibold">
                <Flame className="w-3.5 h-3.5" />
                {summary.currentStreak} day streak
              </span>
            </div>
          ) : failed ? (
            <div role="alert" className="flex items-center gap-3 text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
              <span>Could not load today&apos;s focus.</span>
              <button type="button" onClick={() => setAttempt((n) => n + 1)} className="font-semibold underline cursor-pointer">
                Retry
              </button>
            </div>
          ) : (
            <p role="status" className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
              Loading today&apos;s focus…
            </p>
          )}
        </div>

        {/* Right: Zen Mode (F) + Focus History */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onToggleZen && (
            <button
              type="button"
              onClick={onToggleZen}
              aria-pressed={zenActive}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-200 font-semibold text-xs sm:text-sm transition-colors border border-emerald-200/80 dark:border-emerald-500/30 cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" />
              <span>Zen Mode (F)</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenHistory}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800/80 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200 font-semibold text-xs sm:text-sm transition-colors border border-zinc-200/80 dark:border-zinc-700/60 cursor-pointer"
          >
            <History className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
            <span>Focus History</span>
            <ChevronRight className="w-4 h-4 text-zinc-400" />
          </button>
        </div>
      </div>
    </header>
  );
};
