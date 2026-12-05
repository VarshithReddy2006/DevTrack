// ============================================================================
// PlatformStatsCard.tsx — 2x2 Platform Telemetry Cards
// ============================================================================

import React from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, RefreshCw } from 'lucide-react';
import type {
  LeetCodeStats,
  CodeforcesStats,
  CodeChefStats,
  GithubStats,
  PlatformState,
} from '../../types/profile.types';

import leetcodeLogo from '@/assets/logos/LeetCode.png';
import codeforcesLogo from '@/assets/logos/Codeforces.png';
import codechefLogo from '@/assets/logos/CodeChef.png';

function cfRankColor(rank?: string): string {
  const r = (rank ?? '').toLowerCase();
  if (r.includes('legendary') || r.includes('tourist')) return '#ef4444';
  if (r.includes('grandmaster')) return '#f87171';
  if (r.includes('master')) return '#fb923c';
  if (r.includes('expert')) return '#6366f1';
  if (r.includes('specialist')) return '#2dd4bf';
  if (r.includes('pupil')) return '#4ade80';
  return '#94a3b8';
}

const DifficultyTrack: React.FC<{ label: string; solved: number; total: number; color: string }> = ({
  label,
  solved,
  total,
  color,
}) => {
  const pct = total > 0 ? Math.min((solved / total) * 100, 100) : 0;
  return (
    <div className="mb-3 last:mb-0">
      <div className="flex justify-between items-center mb-1.5">
        <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider">
          {label}
        </span>
        <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300 tabular-nums">
          {solved} / {total}
        </span>
      </div>
      <div className="h-1.5 bg-slate-100 dark:bg-white/10 rounded-full overflow-hidden">
        <motion.div
          className="h-full rounded-full"
          style={{ backgroundColor: color }}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.7, ease: 'easeOut' }}
        />
      </div>
    </div>
  );
};

interface CardMetaProps {
  configuredUsername?: string;
  onSyncAll?: () => void;
  isPublicView?: boolean;
}

const ReadyToSyncNotice: React.FC<{
  platformName: string;
  onSyncAll?: () => void;
}> = ({ platformName, onSyncAll }) => (
  <div className="flex-1 flex flex-col items-center justify-center text-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-5 gap-2.5 dark:border-white/15 dark:bg-white/[0.03]">
    <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300">
      Needs Sync
    </span>
    <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
      {platformName} handle saved — click Sync Platforms to load live telemetry.
    </p>
    {onSyncAll && (
      <button
        type="button"
        onClick={onSyncAll}
        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
      >
        <RefreshCw size={12} aria-hidden="true" />
        Sync Platforms
      </button>
    )}
  </div>
);

function ExternalHandleLink({
  href,
  handle,
}: {
  href: string;
  handle: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-300 transition-colors"
    >
      <span>@{handle}</span>
      <ArrowUpRight size={11} aria-hidden="true" />
    </a>
  );
}

// ---------------------------------------------------------------------------
// LeetCode Card
// ---------------------------------------------------------------------------
export const LeetCodeStatsCard: React.FC<
  { state: PlatformState<LeetCodeStats>; username: string } & CardMetaProps
> = React.memo(({ state, username, configuredUsername, onSyncAll, isPublicView }) => {
  const hasHandle = Boolean(configuredUsername?.trim() || state.data?.username);
  if (!state.data && !state.loading && (isPublicView || !hasHandle)) return null;

  const displayHandle = state.data?.username || configuredUsername?.trim() || username;

  return (
    <div className="platform-stats-card" style={{ '--accent': '#f59e0b' } as React.CSSProperties}>
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-500/15 flex items-center justify-center p-1.5 shrink-0">
            <img src={leetcodeLogo} alt="LeetCode" className="w-full h-full object-contain" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-black text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2">
              LeetCode
              {state.loading && (
                <span className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-300">
                  Syncing…
                </span>
              )}
            </div>
            <ExternalHandleLink
              href={`https://leetcode.com/u/${encodeURIComponent(displayHandle)}`}
              handle={displayHandle}
            />
          </div>
        </div>
        {state.data && (
          <div className="platform-stats-card__rating-badge tabular-nums">
            {Math.round(state.data.contestRating)}
          </div>
        )}
      </div>

      {!state.data ? (
        <ReadyToSyncNotice platformName="LeetCode" onSyncAll={onSyncAll} />
      ) : (
        <div className="flex-1 space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <div className="platform-stat-item">
              <div className="platform-stat-item__label">Solved</div>
              <div className="platform-stat-item__value tabular-nums">
                {state.data.solvedProblem}
              </div>
            </div>
            <div className="platform-stat-item">
              <div className="platform-stat-item__label">Top %</div>
              <div className="platform-stat-item__value tabular-nums">
                {state.data.contestTopPercentage > 0
                  ? `${state.data.contestTopPercentage.toFixed(1)}%`
                  : '—'}
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50/70 dark:bg-white/[0.04] border border-slate-100 dark:border-white/10">
            <DifficultyTrack
              label="Easy"
              solved={state.data.easySolved || 0}
              total={state.data.totalEasy || 850}
              color="#10b981"
            />
            <DifficultyTrack
              label="Medium"
              solved={state.data.mediumSolved || 0}
              total={state.data.totalMedium || 1800}
              color="#f59e0b"
            />
            <DifficultyTrack
              label="Hard"
              solved={state.data.hardSolved || 0}
              total={state.data.totalHard || 800}
              color="#ef4444"
            />
          </div>
        </div>
      )}
    </div>
  );
});

// ---------------------------------------------------------------------------
// Codeforces Card
// ---------------------------------------------------------------------------
export const CodeforcesStatsCard: React.FC<
  { state: PlatformState<CodeforcesStats>; username: string } & CardMetaProps
> = React.memo(({ state, username, configuredUsername, onSyncAll, isPublicView }) => {
  const hasHandle = Boolean(configuredUsername?.trim() || state.data?.handle);
  if (!state.data && !state.loading && (isPublicView || !hasHandle)) return null;

  const color = state.data ? cfRankColor(state.data.rank) : '#94a3b8';
  const displayHandle = state.data?.handle || configuredUsername?.trim() || username;

  return (
    <div className="platform-stats-card" style={{ '--accent': color } as React.CSSProperties}>
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-500/15 flex items-center justify-center p-1.5 shrink-0">
            <img src={codeforcesLogo} alt="Codeforces" className="w-full h-full object-contain" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-black text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2">
              Codeforces
              {state.loading && (
                <span className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-300">
                  Syncing…
                </span>
              )}
            </div>
            <ExternalHandleLink
              href={`https://codeforces.com/profile/${encodeURIComponent(displayHandle)}`}
              handle={displayHandle}
            />
          </div>
        </div>
        {state.data && (
          <div className="platform-stats-card__rating-badge tabular-nums" style={{ color }}>
            {state.data.rating}
          </div>
        )}
      </div>

      {!state.data ? (
        <ReadyToSyncNotice platformName="Codeforces" onSyncAll={onSyncAll} />
      ) : (
        <div className="flex-1 space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <div className="platform-stat-item">
              <div className="platform-stat-item__label">Solved</div>
              <div className="platform-stat-item__value tabular-nums">{state.data.totalSolved}</div>
            </div>
            <div className="platform-stat-item">
              <div className="platform-stat-item__label">Contests</div>
              <div className="platform-stat-item__value tabular-nums">{state.data.totalContests}</div>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50/70 dark:bg-white/[0.04] border border-slate-100 dark:border-white/10">
            <div className="flex justify-between items-center mb-3">
              <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                Current Standing
              </span>
              <span className="text-xs font-extrabold uppercase" style={{ color }}>
                {state.data.rank || 'Unrated'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-[10px] font-bold text-slate-400 uppercase mb-0.5">
                  Max Rating
                </div>
                <div className="text-xs font-black text-slate-700 dark:text-slate-200 tabular-nums">
                  {state.data.maxRating || '—'}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold text-slate-400 uppercase mb-0.5">
                  Contribution
                </div>
                <div className="text-xs font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {state.data.contribution ?? 0}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

// ---------------------------------------------------------------------------
// CodeChef Card
// ---------------------------------------------------------------------------
export const CodeChefStatsCard: React.FC<
  { state: PlatformState<CodeChefStats>; username: string } & CardMetaProps
> = React.memo(({ state, username, configuredUsername, onSyncAll, isPublicView }) => {
  const hasHandle = Boolean(configuredUsername?.trim() || state.data?.name);
  if (!state.data && !state.loading && (isPublicView || !hasHandle)) return null;

  const displayHandle = state.data?.name || configuredUsername?.trim() || username;

  return (
    <div className="platform-stats-card" style={{ '--accent': '#8B4513' } as React.CSSProperties}>
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-orange-50 dark:bg-orange-500/15 flex items-center justify-center p-1.5 shrink-0">
            <img src={codechefLogo} alt="CodeChef" className="w-full h-full object-contain" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-black text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2">
              CodeChef
              {state.loading && (
                <span className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-300">
                  Syncing…
                </span>
              )}
            </div>
            <ExternalHandleLink
              href={`https://www.codechef.com/users/${encodeURIComponent(displayHandle)}`}
              handle={displayHandle}
            />
          </div>
        </div>
        {state.data && <div className="platform-stats-card__rating-badge">{state.data.stars}</div>}
      </div>

      {!state.data ? (
        <ReadyToSyncNotice platformName="CodeChef" onSyncAll={onSyncAll} />
      ) : (
        <div className="flex-1 space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <div className="platform-stat-item">
              <div className="platform-stat-item__label">Rating</div>
              <div className="platform-stat-item__value tabular-nums">
                {state.data.currentRating}
              </div>
            </div>
            <div className="platform-stat-item">
              <div className="platform-stat-item__label">Solved</div>
              <div className="platform-stat-item__value tabular-nums">
                {state.data.totalProblemsSolved}
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50/70 dark:bg-white/[0.04] border border-slate-100 dark:border-white/10">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-[10px] font-bold text-slate-400 uppercase mb-0.5">
                  Global Rank
                </div>
                <div className="text-xs font-black text-slate-700 dark:text-slate-200 tabular-nums">
                  {state.data.globalRank ? `#${state.data.globalRank.toLocaleString()}` : '—'}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold text-slate-400 uppercase mb-0.5">
                  Highest Rating
                </div>
                <div className="text-xs font-black text-slate-700 dark:text-slate-200 tabular-nums">
                  {state.data.highestRating || '—'}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

// ---------------------------------------------------------------------------
// GitHub Card
// ---------------------------------------------------------------------------
export const GithubStatsCard: React.FC<
  { state: PlatformState<GithubStats>; username: string } & CardMetaProps
> = React.memo(({ state, username, configuredUsername, onSyncAll, isPublicView }) => {
  const hasHandle = Boolean(configuredUsername?.trim() || state.data?.username);
  if (!state.data && !state.loading && (isPublicView || !hasHandle)) return null;

  const displayHandle = state.data?.username || configuredUsername?.trim() || username;

  return (
    <div className="platform-stats-card" style={{ '--accent': '#0f172a' } as React.CSSProperties}>
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-slate-900 dark:bg-white/10 flex items-center justify-center p-1.5 shrink-0">
            <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.041-1.416-4.041-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="text-sm font-black text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2">
              GitHub
              {state.loading && (
                <span className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-300">
                  Syncing…
                </span>
              )}
            </div>
            <ExternalHandleLink
              href={`https://github.com/${encodeURIComponent(displayHandle)}`}
              handle={displayHandle}
            />
          </div>
        </div>
      </div>

      {!state.data ? (
        <ReadyToSyncNotice platformName="GitHub" onSyncAll={onSyncAll} />
      ) : (
        <div className="flex-1 space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <div className="platform-stat-item">
              <div className="platform-stat-item__label">Repos</div>
              <div className="platform-stat-item__value tabular-nums">{state.data.publicRepos}</div>
            </div>
            <div className="platform-stat-item">
              <div className="platform-stat-item__label">Stars</div>
              <div className="platform-stat-item__value tabular-nums">{state.data.totalStars}</div>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50/70 dark:bg-white/[0.04] border border-slate-100 dark:border-white/10">
            <div className="text-[10px] font-bold uppercase text-slate-400 mb-2">Top Languages</div>
            <div className="flex flex-wrap gap-1.5">
              {state.data.topLanguages?.slice(0, 4).map((lang) => (
                <span
                  key={lang}
                  className="px-2 py-0.5 bg-white dark:bg-white/[0.08] border border-slate-200 dark:border-white/10 rounded-md text-[10px] font-bold text-slate-700 dark:text-slate-200 shadow-2xs dark:shadow-none"
                >
                  {lang}
                </span>
              ))}
              {(!state.data.topLanguages || state.data.topLanguages.length === 0) && (
                <span className="text-[11px] text-slate-400">No language metadata yet</span>
              )}
            </div>
            <div className="mt-3 pt-3 border-t border-slate-100 dark:border-white/10 flex justify-between items-center">
              <span className="text-[10px] font-bold text-slate-400 uppercase">Followers</span>
              <span className="text-xs font-black text-slate-700 dark:text-slate-200 tabular-nums">
                {state.data.followers}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

LeetCodeStatsCard.displayName = 'LeetCodeStatsCard';
CodeforcesStatsCard.displayName = 'CodeforcesStatsCard';
CodeChefStatsCard.displayName = 'CodeChefStatsCard';
GithubStatsCard.displayName = 'GithubStatsCard';
