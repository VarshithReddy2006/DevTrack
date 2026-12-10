// ============================================================================
// ProfileAchievementsCard.tsx — Real API-Backed Achievements Grid
// ============================================================================

import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Lock } from 'lucide-react';
import type { ProfileAchievementItem } from '../../services/profileService';

interface ProfileAchievementsCardProps {
  unlocked?: ProfileAchievementItem[];
  available?: ProfileAchievementItem[];
  isLoading?: boolean;
}

type AchievementFilter = 'all' | 'unlocked';

const RARITY_STYLES: Record<string, string> = {
  legendary: 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300',
  epic: 'border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-500/40 dark:bg-teal-500/15 dark:text-teal-300',
  rare: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300',
  common: 'border-[#E5E3DC] bg-[#F6F5F1] text-[#5A5E66] dark:border-white/15 dark:bg-white/10 dark:text-slate-300',
};

export const ProfileAchievementsCard: React.FC<ProfileAchievementsCardProps> = React.memo(
  ({ unlocked = [], available = [], isLoading = false }) => {
    const [filter, setFilter] = useState<AchievementFilter>('all');

    const totalCount = unlocked.length + available.length;

    const items = useMemo(() => {
      const unlockedRows = unlocked.map((item) => ({ ...item, isUnlocked: true }));
      if (filter === 'unlocked') return unlockedRows;
      const lockedRows = available.map((item) => ({ ...item, isUnlocked: false }));
      return [...unlockedRows, ...lockedRows];
    }, [unlocked, available, filter]);

    return (
      <section aria-label="Achievements" className="profile-card">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="profile-card__title-icon">
              <Award size={18} aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-100 leading-tight">
                Achievements
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {unlocked.length} / {totalCount} unlocked
              </p>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Filter achievements"
            className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100/80 p-1 dark:border-white/10 dark:bg-white/5"
          >
            {(
              [
                { id: 'all', label: `All (${totalCount})` },
                { id: 'unlocked', label: `Unlocked (${unlocked.length})` },
              ] as const
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(tab.id)}
                  className={`rounded-lg px-3 py-1 text-xs font-bold transition-colors cursor-pointer ${
                    active
                      ? 'bg-white text-teal-700 shadow-2xs dark:bg-slate-800 dark:text-teal-300'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {isLoading && totalCount === 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 animate-pulse">
            {[...Array(6)].map((_, idx) => (
              <div
                key={idx}
                className="h-24 rounded-2xl border border-slate-200 bg-slate-100 dark:border-white/10 dark:bg-white/5"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 p-8 text-center text-xs font-medium text-slate-500 dark:border-white/10 dark:bg-white/[0.02] dark:text-slate-400">
            {filter === 'unlocked'
              ? 'No achievements unlocked yet — sync platforms or maintain a coding streak to unlock milestones.'
              : 'Sync your platforms to track achievement progress.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {items.map((badge) => {
              const rarityClass = RARITY_STYLES[badge.rarity] || RARITY_STYLES.common;
              return (
                <article
                  key={`${badge.isUnlocked ? 'u' : 'l'}-${badge.id}`}
                  title={`${badge.name}: ${badge.description}`}
                  className={`rounded-2xl border p-4 transition-colors flex flex-col justify-between gap-2.5 ${
                    badge.isUnlocked
                      ? 'border-teal-200/80 bg-teal-50/35 dark:border-teal-500/30 dark:bg-teal-500/10'
                      : 'border-slate-200/80 bg-slate-50/60 opacity-75 dark:border-white/10 dark:bg-white/[0.03]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className="w-9 h-9 rounded-xl bg-white border border-slate-200/80 flex items-center justify-center text-lg shrink-0 shadow-2xs dark:bg-slate-900 dark:border-white/10"
                        aria-hidden="true"
                      >
                        {badge.icon || <Award size={16} className="text-[#0F766E] dark:text-[#10B981]" />}
                      </span>
                      <div className="min-w-0">
                        <h4 className="text-xs font-extrabold text-slate-900 dark:text-slate-100 leading-snug">
                          {badge.name}
                        </h4>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">
                          {badge.description}
                        </p>
                      </div>
                    </div>

                    {badge.isUnlocked ? (
                      <CheckCircle2
                        size={15}
                        className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                        aria-label="Unlocked"
                      />
                    ) : (
                      <Lock
                        size={14}
                        className="text-slate-400 shrink-0 mt-0.5"
                        aria-label="Locked"
                      />
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/60 dark:border-white/10 text-[10px] font-bold">
                    <span className={`rounded-md border px-2 py-0.5 uppercase tracking-wider ${rarityClass}`}>
                      {badge.rarity || 'common'}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                      {badge.isUnlocked && badge.unlockedAt
                        ? `Unlocked ${new Date(badge.unlockedAt).toLocaleDateString()}`
                        : `+${badge.xpReward} XP`}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    );
  }
);

ProfileAchievementsCard.displayName = 'ProfileAchievementsCard';
