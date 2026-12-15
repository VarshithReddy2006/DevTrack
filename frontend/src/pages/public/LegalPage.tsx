import React from 'react';
import { Link } from 'react-router-dom';
import { PublicPageLayout } from './PublicPageLayout';
import { usePageSeo } from '../../hooks/usePageSeo';

export type LegalPolicyKey = 'privacy' | 'terms' | 'security' | 'cookies';

interface LegalPageProps {
  policyKey: LegalPolicyKey;
}

const POLICIES: Record<
  LegalPolicyKey,
  {
    eyebrow: string;
    title: string;
    italic: string;
    updated: string;
    sections: Array<{ heading: string; body: string }>;
  }
> = {
  privacy: {
    eyebrow: 'PRIVACY POLICY',
    title: 'Clear stewardship of your',
    italic: 'engineering work.',
    updated: 'Effective December 2026',
    sections: [
      {
        heading: 'Data You Own',
        body: 'All study progress, focus session logs, project milestones, notes, and resume drafts stored inside DevTrack belong strictly to you. We never sell workspace data or serve third-party behavioral advertising.',
      },
      {
        heading: 'Authentication & Document Watermarking',
        body: 'Identity and session authentication are handled securely through Clerk. When you export or preview Concept Flow PDF handbooks, your signed-in account email is embedded as a personal ownership watermark.',
      },
      {
        heading: 'Deletion & Portability',
        body: 'You can modify, export, or permanently delete your project entries, resume profiles, and account credentials at any time from workspace settings.',
      },
    ],
  },
  terms: {
    eyebrow: 'TERMS OF SERVICE',
    title: 'Using DevTrack Studio',
    italic: 'responsibly.',
    updated: 'Effective December 2026',
    sections: [
      {
        heading: 'Acceptable Studio Use',
        body: 'DevTrack provides structured engineering education guides, productivity timers, and portfolio management tools for individual professional growth.',
      },
      {
        heading: 'Curriculum & Handbook Licensing',
        body: 'Portable Concept Flow PDF handbooks generated within your account are licensed for personal study and interview preparation rather than commercial redistribution.',
      },
      {
        heading: 'Service Continuity',
        body: 'We iterate carefully to keep workspace schemas backward-compatible and announce substantive policy adjustments clearly in advance.',
      },
    ],
  },
  security: {
    eyebrow: 'SECURITY PRACTICES',
    title: 'Defense-in-depth across',
    italic: 'auth and APIs.',
    updated: 'Verified December 2026',
    sections: [
      {
        heading: 'Transport & Token Verification',
        body: 'All client-server traffic requires encrypted HTTPS connections. Authenticated API routes verify signed session JWT tokens via Clerk middleware prior to accessing user-scoped records.',
      },
      {
        heading: 'Least-Privilege Workspace Scoping',
        body: 'Projects, focus sessions, and resume records enforce strict user-ID ownership queries on every read, mutation, and delete operation.',
      },
      {
        heading: 'Responsible Disclosure',
        body: 'If you discover a potential vulnerability in DevTrack, report details confidentially to security@dev-track.app so we can investigate and remediate rapidly.',
      },
    ],
  },
  cookies: {
    eyebrow: 'COOKIE POLICY',
    title: 'Minimal state for',
    italic: 'session reliability.',
    updated: 'Effective December 2026',
    sections: [
      {
        heading: 'Essential Authentication Cookies',
        body: 'DevTrack uses strictly necessary authentication tokens and local browser storage keys to maintain signed-in sessions and UI preferences (such as workspace theme and focus sound presets).',
      },
      {
        heading: 'Zero Ad-Tech Tracking',
        body: 'We do not load third-party advertising pixels, cross-site retargeting beacons, or invasive fingerprinting scripts anywhere in the application.',
      },
    ],
  },
};

export const LegalPage: React.FC<LegalPageProps> = ({ policyKey }) => {
  const doc = POLICIES[policyKey];
  usePageSeo({
    title: `${doc.eyebrow} — DevTrack`,
    description: `${doc.eyebrow} for DevTrack (${doc.updated}).`,
    path: `/${policyKey}`,
  });

  return (
    <PublicPageLayout
      eyebrow={doc.eyebrow}
      title={doc.title}
      italicEmphasis={doc.italic}
      subtitle={`${doc.updated} · DevTrack Workspace Standards`}
    >
      <div className="max-w-3xl space-y-6">
        {doc.sections.map((section) => (
          <section key={section.heading} className="sd-glass-panel rounded-3xl p-7 sm:p-8 space-y-2.5">
            <h2 className="text-xl font-semibold tracking-tight text-[#111315]">
              {section.heading}
            </h2>
            <p className="text-[15px] leading-relaxed text-[#5A5E66]">
              {section.body}
            </p>
          </section>
        ))}

        <div className="pt-4 flex flex-wrap items-center gap-4 text-[13.5px] text-[#5A5E66]">
          <span>Questions?</span>
          <Link to="/contact" className="font-medium text-[#0F766E] hover:underline">
            Contact our team
          </Link>
        </div>
      </div>
    </PublicPageLayout>
  );
};

export default LegalPage;
