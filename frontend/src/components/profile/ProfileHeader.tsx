// ============================================================================
// ProfileHeader.tsx — Compact Identity Command Header
// ============================================================================

import React from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, CheckCircle2, Clock, RefreshCw } from 'lucide-react';
import { Link, useInRouterContext } from 'react-router-dom';

interface ProfileHeaderProps {
  fullName: string;
  bio: string;
  targetRole?: string;
  totalSolved: number;
  currentStreak: number;
  bestRating: number;
  isPublicView?: boolean;
  syncState?: 'idle' | 'syncing' | 'success' | 'error';
  syncProgressPercent?: number;
  lastSyncedAt?: string | null;
  onSyncAll?: () => void;
}

export const ProfileHeader: React.FC<ProfileHeaderProps> = React.memo(
  ({
    fullName,
    bio,
    targetRole,
    totalSolved,
    currentStreak,
    bestRating,
    isPublicView = false,
    syncState = 'idle',
    syncProgressPercent = 0,
    lastSyncedAt = null,
    onSyncAll,
  }) => {
    const inRouter = useInRouterContext();
    const avatarInitial = (fullName?.trim() || 'D').charAt(0).toUpperCase();
    const isSyncing = syncState === 'syncing';

    const portfolioLinkContent = (
      <>
        <span>Manage Public Portfolio</span>
        <ArrowUpRight size={14} aria-hidden="true" />
      </>
    );

    return (
      <motion.div
        className="profile-header flex-col lg:flex-row lg:items-center"
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className="profile-header__left min-w-0 flex-1">
          <div className="profile-header__avatar-container">
            <div className="profile-header__avatar" aria-hidden="true">
              {avatarInitial}
            </div>
            <div className="profile-header__status-pulse" />
          </div>

          <div className="profile-header__info min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2>{fullName?.trim() || 'Developer'}</h2>
              {targetRole?.trim() && (
                <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
                  {targetRole.trim()}
                </span>
              )}
              {isPublicView && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider bg-emerald-50 dark:bg-emerald-500/15 px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-500/30">
                  <CheckCircle2 size={11} aria-hidden="true" />
                  Verified Identity
                </span>
              )}
            </div>

            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              {bio?.trim() || 'No bio added yet.'}
            </p>

            {!isPublicView && (
              <div className="mt-3 flex flex-wrap items-center gap-2.5">
                {inRouter ? (
                  <Link
                    to="/profile/portfolio"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 transition-colors dark:border-white/15 dark:bg-white/5 dark:text-slate-200"
                  >
                    {portfolioLinkContent}
                  </Link>
                ) : (
                  <a
                    href="/profile/portfolio"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 transition-colors dark:border-white/15 dark:bg-white/5 dark:text-slate-200"
                  >
                    {portfolioLinkContent}
                  </a>
                )}

                {onSyncAll && (
                  <button
                    type="button"
                    onClick={onSyncAll}
                    disabled={isSyncing}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait"
                  >
                    <RefreshCw
                      size={13}
                      aria-hidden="true"
                      className={isSyncing ? 'animate-spin' : ''}
                    />
                    {isSyncing
                      ? `Syncing (${Math.max(5, Math.min(100, syncProgressPercent))}%)`
                      : 'Sync Platforms'}
                  </button>
                )}

                {lastSyncedAt && !isSyncing && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    <Clock size={12} aria-hidden="true" />
                    Synced {new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="profile-header__stats shrink-0">
          <StatBadge label="Total Solved" value={totalSolved.toString()} />
          <StatBadge label="Best Rating" value={bestRating > 0 ? bestRating.toString() : '—'} />
          <StatBadge label="Active Streak" value={`${currentStreak}d`} />
        </div>
      </motion.div>
    );
  }
);

const StatBadge: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="profile-stat-badge">
    <span className="profile-stat-badge__label">{label}</span>
    <span className="profile-stat-badge__value tabular-nums">{value}</span>
  </div>
);

ProfileHeader.displayName = 'ProfileHeader';
