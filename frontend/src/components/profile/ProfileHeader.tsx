// ============================================================================
// ProfileHeader.tsx — Compact Identity Command Header
// ============================================================================

import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, Camera, CheckCircle2, Clock, RefreshCw, Trash2 } from 'lucide-react';
import { Link, useInRouterContext } from 'react-router-dom';
import { UserAvatar } from '../shared/UserAvatar';
import { processAvatarFile } from '../../utils/avatar';

interface ProfileHeaderProps {
  fullName: string;
  bio: string;
  avatarUrl?: string | null;
  targetRole?: string;
  totalSolved: number;
  currentStreak: number;
  bestRating: number;
  isPublicView?: boolean;
  syncState?: 'idle' | 'syncing' | 'success' | 'error';
  syncProgressPercent?: number;
  lastSyncedAt?: string | null;
  onSyncAll?: () => void;
  onAvatarChange?: (dataUrl: string, file?: File) => void | Promise<void>;
  onAvatarRemove?: () => void | Promise<void>;
}

export const ProfileHeader: React.FC<ProfileHeaderProps> = React.memo(
  ({
    fullName,
    bio,
    avatarUrl,
    targetRole,
    totalSolved,
    currentStreak,
    bestRating,
    isPublicView = false,
    syncState = 'idle',
    syncProgressPercent = 0,
    lastSyncedAt = null,
    onSyncAll,
    onAvatarChange,
    onAvatarRemove,
  }) => {
    const inRouter = useInRouterContext();
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [avatarError, setAvatarError] = useState<string | null>(null);
    const [uploadingAvatar, setUploadingAvatar] = useState(false);
    const isSyncing = syncState === 'syncing';

    const handleFilePick = async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file || !onAvatarChange) return;
      setAvatarError(null);
      setUploadingAvatar(true);
      try {
        const processed = await processAvatarFile(file);
        await onAvatarChange(processed, file);
      } catch (err) {
        setAvatarError(err instanceof Error ? err.message : 'Unable to upload image.');
      } finally {
        setUploadingAvatar(false);
      }
    };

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
          <div className="profile-header__avatar-container group">
            <UserAvatar
              src={avatarUrl}
              name={fullName}
              size="xl"
              className="profile-header__avatar"
            />
            {!isPublicView && onAvatarChange && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleFilePick}
                  className="sr-only"
                  aria-label="Upload profile photo"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingAvatar}
                  aria-label={avatarUrl ? 'Change profile photo' : 'Upload profile photo'}
                  title={avatarUrl ? 'Change profile photo' : 'Upload profile photo'}
                  className="absolute inset-0 z-[2] rounded-[22px] bg-[#111315]/55 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1 text-white text-[10px] font-bold uppercase tracking-wider cursor-pointer"
                >
                  <Camera size={16} aria-hidden="true" />
                  <span>{uploadingAvatar ? 'Saving' : avatarUrl ? 'Change' : 'Upload'}</span>
                </button>
              </>
            )}
            <div className="profile-header__status-pulse" />
          </div>

          <div className="profile-header__info min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2>{fullName?.trim() || 'Developer'}</h2>
              {targetRole?.trim() && (
                <span className="inline-flex items-center rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-bold text-teal-700 dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-teal-300">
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

            {avatarError && (
              <p role="alert" className="mt-2 text-xs font-semibold text-rose-600 dark:text-rose-400">
                {avatarError}
              </p>
            )}

            {!isPublicView && (
              <div className="mt-3 flex flex-wrap items-center gap-2.5">
                {onAvatarChange && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingAvatar}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:border-teal-300 hover:text-teal-700 transition-colors cursor-pointer dark:border-white/15 dark:bg-white/5 dark:text-slate-200"
                  >
                    <Camera size={13} aria-hidden="true" />
                    <span>{uploadingAvatar ? 'Uploading…' : avatarUrl ? 'Change Photo' : 'Add Photo'}</span>
                  </button>
                )}

                {avatarUrl && onAvatarRemove && (
                  <button
                    type="button"
                    onClick={() => void onAvatarRemove()}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-rose-300 hover:text-rose-600 transition-colors cursor-pointer dark:border-white/15 dark:bg-white/5 dark:text-slate-300"
                  >
                    <Trash2 size={12} aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                )}

                {inRouter ? (
                  <Link
                    to="/profile/portfolio"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:border-teal-300 hover:text-teal-700 transition-colors dark:border-white/15 dark:bg-white/5 dark:text-slate-200"
                  >
                    {portfolioLinkContent}
                  </Link>
                ) : (
                  <a
                    href="/profile/portfolio"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:border-teal-300 hover:text-teal-700 transition-colors dark:border-white/15 dark:bg-white/5 dark:text-slate-200"
                  >
                    {portfolioLinkContent}
                  </a>
                )}

                {onSyncAll && (
                  <button
                    type="button"
                    onClick={onSyncAll}
                    disabled={isSyncing}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-teal-700 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait"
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
