// ============================================================================
// PersonalInfoCard.tsx — Personal Identity Settings
// ============================================================================

import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Camera, Trash2 } from 'lucide-react';
import type { ProfileData } from '../../types/profile.types';
import { Icon } from '../shared/Icon';
import { UserAvatar } from '../shared/UserAvatar';
import { processAvatarFile } from '../../utils/avatar';

interface PersonalInfoCardProps {
  profile: ProfileData;
  onUpdate: <K extends keyof ProfileData>(field: K, value: ProfileData[K]) => void;
}

export const PersonalInfoCard: React.FC<PersonalInfoCardProps> = React.memo(({ profile, onUpdate }) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [processingPhoto, setProcessingPhoto] = useState(false);

  const handlePhotoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setPhotoError(null);
    setProcessingPhoto(true);
    try {
      const processed = await processAvatarFile(file);
      onUpdate('avatarUrl', processed);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Unable to process image.');
    } finally {
      setProcessingPhoto(false);
    }
  };

  return (
    <motion.div
      className="profile-card"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <h3 className="profile-card__title">
        <div className="profile-card__title-icon">
          <Icon name="user" size={18} />
        </div>
        Personal Identity
      </h3>

      <div className="space-y-4">
        <div className="rounded-2xl border border-[#E5E3DC] dark:border-white/10 bg-[#F6F5F1] dark:bg-white/[0.03] p-4 flex flex-col sm:flex-row sm:items-center gap-4">
          <UserAvatar
            src={profile.avatarUrl}
            name={profile.fullName}
            size="lg"
            shape="rounded"
            className="ring-2 ring-white dark:ring-white/10 shadow-sm"
          />
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                id="profile-avatar-file"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handlePhotoUpload}
                className="sr-only"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={processingPhoto}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] hover:bg-[#0D645D] text-white px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                <Camera size={13} aria-hidden="true" />
                <span>{processingPhoto ? 'Processing…' : profile.avatarUrl ? 'Replace Image' : 'Upload Image'}</span>
              </button>
              {profile.avatarUrl && (
                <button
                  type="button"
                  onClick={() => onUpdate('avatarUrl', '')}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-rose-300 hover:text-rose-600 transition-colors cursor-pointer"
                >
                  <Trash2 size={12} aria-hidden="true" />
                  <span>Remove</span>
                </button>
              )}
            </div>
            <input
              id="profile-avatar-url"
              className="profile-form-input text-xs py-1.5"
              type="url"
              placeholder="Or paste an image URL (https://...)"
              value={profile.avatarUrl.startsWith('data:') ? '' : profile.avatarUrl}
              onChange={(e) => {
                setPhotoError(null);
                onUpdate('avatarUrl', e.target.value);
              }}
            />
            {photoError ? (
              <p role="alert" className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                {photoError}
              </p>
            ) : (
              <p className="text-[11px] text-[#5A5E66] dark:text-slate-400">
                PNG, JPG, WebP, or GIF — displayed across your sidebar, topbar, dashboard, and portfolio.
              </p>
            )}
          </div>
        </div>

        <div className="profile-form-group">
          <label className="profile-form-label" htmlFor="profile-fullname">
            Display Name
          </label>
          <input
            id="profile-fullname"
            className="profile-form-input"
            type="text"
            placeholder="e.g. Varshith Reddy"
            value={profile.fullName}
            onChange={(e) => onUpdate('fullName', e.target.value)}
          />
        </div>

        <div className="profile-form-group">
          <label className="profile-form-label" htmlFor="profile-bio">
            Bio
          </label>
          <textarea
            id="profile-bio"
            className="profile-form-input min-h-[100px] resize-none"
            placeholder="Focusing on distributed systems, backend architecture, and problem solving..."
            value={profile.bio}
            onChange={(e) => onUpdate('bio', e.target.value)}
          />
        </div>

        <div className="profile-form-group">
          <label className="profile-form-label" htmlFor="profile-location">
            Location
          </label>
          <input
            id="profile-location"
            className="profile-form-input"
            type="text"
            maxLength={100}
            placeholder="e.g. Bengaluru, India"
            value={profile.location}
            onChange={(e) => onUpdate('location', e.target.value)}
          />
        </div>
      </div>
    </motion.div>
  );
});

PersonalInfoCard.displayName = 'PersonalInfoCard';
