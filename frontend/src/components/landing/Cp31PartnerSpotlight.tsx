import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Award, CheckCircle2, Circle, ExternalLink, RefreshCw } from 'lucide-react';
import { CINEMATIC_EASE, VIEWPORT_ONCE } from './landingMotion';
import { CP31_PARTNER, getPublicCp31AffiliateUrl } from '../../features/readiness/dsa/cp31Partner';

interface PreviewTier {
  rating: number;
  band: string;
  solved: number;
  rows: Array<{ order: string; title: string; code: string; solved: boolean }>;
}

const PREVIEW_TIERS: PreviewTier[] = [
  {
    rating: 800,
    band: 'Newbie',
    solved: 24,
    rows: [
      { order: '01', title: 'Halloumi Boxes', code: '1903A', solved: true },
      { order: '02', title: 'Line Trip', code: '1901A', solved: true },
      { order: '03', title: 'Cover in Water', code: '1900A', solved: false },
    ],
  },
  {
    rating: 1200,
    band: 'Pupil',
    solved: 14,
    rows: [
      { order: '01', title: 'Rating-based tier slot #1', code: 'CF-1200', solved: true },
      { order: '02', title: 'Rating-based tier slot #2', code: 'CF-1200', solved: false },
      { order: '03', title: 'Rating-based tier slot #3', code: 'CF-1200', solved: false },
    ],
  },
  {
    rating: 1600,
    band: 'Expert Prep',
    solved: 7,
    rows: [
      { order: '01', title: 'Rating-based tier slot #1', code: 'CF-1600', solved: true },
      { order: '02', title: 'Rating-based tier slot #2', code: 'CF-1600', solved: false },
      { order: '03', title: 'Rating-based tier slot #3', code: 'CF-1600', solved: false },
    ],
  },
  {
    rating: 1900,
    band: 'Candidate Master Prep',
    solved: 2,
    rows: [
      { order: '01', title: 'Rating-based tier slot #1', code: 'CF-1900', solved: true },
      { order: '02', title: 'Rating-based tier slot #2', code: 'CF-1900', solved: false },
      { order: '03', title: 'Rating-based tier slot #3', code: 'CF-1900', solved: false },
    ],
  },
];

export const Cp31PartnerSpotlight: React.FC = () => {
  const [selectedRating, setSelectedRating] = useState<number>(800);
  const activeTier = PREVIEW_TIERS.find((t) => t.rating === selectedRating) ?? PREVIEW_TIERS[0];
  const affiliateUrl = getPublicCp31AffiliateUrl();

  return (
    <section
      aria-label="CP-31 and TLE Eliminators affiliate partnership"
      className="py-20 sm:py-24 border-t border-[rgba(17,19,21,0.08)] bg-[#F6F5F1]/65"
    >
      <div className="mx-auto max-w-5xl px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_ONCE}
          transition={{ duration: 0.85, ease: CINEMATIC_EASE }}
          className="rounded-3xl border border-[#0F766E]/20 bg-white p-6 sm:p-8 shadow-[0_24px_60px_-34px_rgba(15,118,110,0.32)]"
        >
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.1fr_0.95fr] lg:items-center">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#0F766E]/25 bg-[#ECFDF5] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-[#0F766E]">
                <Award className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Official Affiliate Partner · CP-31 by TLE Eliminators</span>
              </div>

              <h2 className="text-2xl sm:text-[2.1rem] font-semibold tracking-[-0.025em] leading-tight text-[#111315]">
                Master Codeforces with{' '}
                <span className="sd-serif-italic sd-gradient-text font-normal">
                  CP-31 × TLE Eliminators.
                </span>
              </h2>

              <p className="text-[14px] leading-relaxed text-[#5A5E66]">
                {CP31_PARTNER.affiliationStatement} Track all 12 rating tiers from{' '}
                <strong className="font-semibold text-[#111315]">800 to 1900</strong> inside
                DevTrack alongside your Striver DSA V2 roadmap—with 24-hour Codeforces auto-sync,
                full-history solve backfill, instant row checks, and zero topic spoilers.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/signup"
                  className="sd-gradient-bg inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-[13px] font-semibold text-white shadow-[0_12px_26px_-10px_rgba(15,118,110,0.6)] transition-transform hover:scale-[1.02]"
                >
                  <span>Track CP-31 in DevTrack</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>

                <a
                  href={affiliateUrl ?? CP31_PARTNER.officialSheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(17,19,21,0.14)] bg-[#FAF9F6] px-4 py-2.5 text-[13px] font-semibold text-[#111315] hover:border-[#0F766E]/40 hover:text-[#0F766E] transition-colors"
                >
                  <span>{affiliateUrl ? 'Explore TLE Eliminators' : 'Official CP-31 Sheet'}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              <p className="text-[11px] leading-relaxed text-[#5A5E66]">
                Affiliated with <strong>CP-31 (TLE Eliminators)</strong>.{' '}
                {affiliateUrl
                  ? 'Partner links may earn DevTrack a commission at no extra cost to you. '
                  : ''}
                Direct Codeforces problem links and the official sheet stay free and accessible.
              </p>
            </div>

            {/* Interactive CP-31 Rating Ladder Card */}
            <div className="rounded-2xl border border-[rgba(17,19,21,0.09)] bg-[#FAF9F6] p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
                    Interactive Tier Preview
                  </p>
                  <p className="text-xs font-semibold text-[#111315]">
                    {activeTier.band} · Rating {activeTier.rating}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#0F766E]/25 bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-semibold text-[#0F766E] tabular-nums">
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  24h CF Sync · {activeTier.solved}/31
                </span>
              </div>

              <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Preview CP-31 rating tiers">
                {PREVIEW_TIERS.map((tier) => {
                  const active = tier.rating === activeTier.rating;
                  return (
                    <button
                      key={tier.rating}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedRating(tier.rating)}
                      className={`rounded-xl border px-2 py-1.5 text-center text-xs font-bold tabular-nums transition-all cursor-pointer ${
                        active
                          ? 'border-[#0F766E] bg-[#0F766E] text-white shadow-xs'
                          : 'border-[rgba(17,19,21,0.08)] bg-white text-[#111315] hover:border-[#0F766E]/40'
                      }`}
                    >
                      {tier.rating}
                    </button>
                  );
                })}
              </div>

              <ul className="divide-y divide-[rgba(17,19,21,0.07)] rounded-xl border border-[rgba(17,19,21,0.08)] bg-white overflow-hidden">
                {activeTier.rows.map((row) => (
                  <li
                    key={`${activeTier.rating}-${row.order}`}
                    className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[11px] font-semibold text-[#5A5E66]">
                        {row.order}
                      </span>
                      {row.solved ? (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#0F766E]" aria-hidden="true" />
                      ) : (
                        <Circle className="w-3.5 h-3.5 shrink-0 text-[#B8BCC4]" aria-hidden="true" />
                      )}
                      <span className="truncate font-semibold text-[#111315]">{row.title}</span>
                    </div>

                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                        row.solved
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-[rgba(17,19,21,0.1)] bg-[#FAF9F6] text-[#5A5E66]'
                      }`}
                    >
                      {row.solved ? 'Solved' : 'To do'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
