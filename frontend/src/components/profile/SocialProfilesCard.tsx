// ============================================================================
// SocialProfilesCard.tsx — Social & Portfolio Links
// ============================================================================

import React from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { Link, useInRouterContext } from 'react-router-dom';
import type { ProfileData } from '../../types/profile.types';
import { extractGithubHandle } from '../../store/profileStore';
import { Icon } from '../shared/Icon';

interface SocialProfilesCardProps {
  profile: ProfileData;
  onUpdate: <K extends keyof ProfileData>(field: K, value: ProfileData[K]) => void;
}

export const SocialProfilesCard: React.FC<SocialProfilesCardProps> = React.memo(({ profile, onUpdate }) => {
  const inRouter = useInRouterContext();
  const normalizedGithub = extractGithubHandle(profile.githubUrl);

  const links: Array<{
    key: 'githubUrl' | 'linkedinUrl' | 'portfolioUrl';
    label: string;
    icon: string;
    inputType: 'text' | 'url';
    placeholder: string;
    helper?: string;
  }> = [
    {
      key: 'githubUrl',
      label: 'GitHub Handle or URL',
      icon: 'github',
      inputType: 'text',
      placeholder: 'VarshithReddy2006 or https://github.com/username',
      helper: normalizedGithub ? `Synced handle: @${normalizedGithub}` : 'Accepts a GitHub username or full URL',
    },
    {
      key: 'linkedinUrl',
      label: 'LinkedIn Profile',
      icon: 'link',
      inputType: 'url',
      placeholder: 'https://linkedin.com/in/username',
    },
    {
      key: 'portfolioUrl',
      label: 'Personal Website',
      icon: 'globe',
      inputType: 'url',
      placeholder: 'https://yourportfolio.com',
    },
  ];

  return (
    <motion.div
      className="profile-card"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <h3 className="profile-card__title">
        <div className="profile-card__title-icon">
          <Icon name="globe" size={18} />
        </div>
        Social &amp; Portfolio Links
      </h3>

      <div className="space-y-4">
        {links.map(({ key, label, icon, inputType, placeholder, helper }) => {
          const inputId = `social-${key}`;
          return (
            <div key={key} className="social-link-node group">
              <div className="social-link-icon-box">
                <Icon name={icon} size={18} />
              </div>
              <div className="flex-1 min-w-0">
                <label htmlFor={inputId} className="profile-form-label !mb-1">
                  {label}
                </label>
                <input
                  id={inputId}
                  type={inputType}
                  placeholder={placeholder}
                  value={profile[key]}
                  onChange={(e) => onUpdate(key, e.target.value)}
                  className="profile-form-input !py-2 !text-xs font-semibold"
                />
                {helper && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{helper}</p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="visibility-banner justify-between">
        <div className="flex items-center gap-2.5">
          <div className="visibility-banner__dot" />
          <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
            Configure your public portfolio layout
          </span>
        </div>
        {inRouter ? (
          <Link
            to="/profile/portfolio"
            className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline shrink-0"
          >
            Manage <ArrowUpRight size={13} aria-hidden="true" />
          </Link>
        ) : (
          <a
            href="/profile/portfolio"
            className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline shrink-0"
          >
            Manage <ArrowUpRight size={13} aria-hidden="true" />
          </a>
        )}
      </div>
    </motion.div>
  );
});

SocialProfilesCard.displayName = 'SocialProfilesCard';
