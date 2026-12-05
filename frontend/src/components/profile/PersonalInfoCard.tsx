// ============================================================================
// PersonalInfoCard.tsx — Personal Identity Settings
// ============================================================================

import React from 'react';
import { motion } from 'framer-motion';
import type { ProfileData } from '../../types/profile.types';
import { Icon } from '../shared/Icon';

interface PersonalInfoCardProps {
  profile: ProfileData;
  onUpdate: <K extends keyof ProfileData>(field: K, value: ProfileData[K]) => void;
}

export const PersonalInfoCard: React.FC<PersonalInfoCardProps> = React.memo(({ profile, onUpdate }) => {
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
