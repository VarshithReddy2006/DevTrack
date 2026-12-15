import React from 'react';
import { motion } from 'framer-motion';
import { Check, X } from 'lucide-react';
import { CINEMATIC_EASE, VIEWPORT_ONCE } from './landingMotion';

const FRAGMENTED_ITEMS = [
  'Manual Notion sheets & scattered LeetCode bookmarks',
  'Generic AI chats that dump full solutions and spoil intuition',
  'Vanity Easy-problem counts that hide System Design & Core CS gaps',
  'Unverified side projects and uncalibrated resume bullets',
];

const DEVTRACK_ITEMS = [
  'Auto-synced LeetCode, Codeforces, CodeChef & GitHub telemetry',
  'Pluto AI No-Spoiler Hint Mode grounded in your real progress',
  '24-topic DSA V2 + linear System Design, OS, DBMS, CN & OOPs',
  'Milestone project proof + ATS-audited, role-calibrated resumes',
];

export const WhyDevTrackComparison: React.FC = () => {
  return (
    <section
      id="loop"
      aria-label="Why DevTrack over fragmented tools"
      className="py-20 sm:py-24 border-t border-[rgba(17,19,21,0.08)]"
    >
      <div className="mx-auto max-w-5xl px-6">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_ONCE}
          transition={{ duration: 0.8, ease: CINEMATIC_EASE }}
          className="text-center max-w-2xl mx-auto mb-12 space-y-2.5"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0F766E]">
            WHY ONE STUDIO
          </p>
          <h2 className="text-3xl sm:text-[2.35rem] font-semibold tracking-[-0.025em] text-[#111315]">
            Built to replace{' '}
            <span className="sd-serif-italic sd-gradient-text font-normal">scattered prep.</span>
          </h2>
          <p className="text-[15px] text-[#5A5E66]">
            Stop stitching together spreadsheets, generic chatbots, and isolated trackers.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <motion.div
            initial={{ opacity: 0, y: 26 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_ONCE}
            transition={{ duration: 1.05, ease: CINEMATIC_EASE }}
            whileHover={{ y: -4 }}
            className="rounded-3xl border border-[rgba(17,19,21,0.08)] bg-white/75 p-7 space-y-5"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#5A5E66]">
                FRAGMENTED PREP
              </span>
              <span className="rounded-full bg-[#F6F5F1] px-2.5 py-0.5 text-[11px] font-medium text-[#5A5E66]">
                Spreadsheets + ChatGPT
              </span>
            </div>
            <ul className="space-y-3.5">
              {FRAGMENTED_ITEMS.map((item) => (
                <li key={item} className="flex items-start gap-3 text-[14px] text-[#5A5E66] leading-relaxed">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F6F5F1] text-[#5A5E66]">
                    <X className="w-3 h-3" />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 26 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_ONCE}
            transition={{ duration: 1.05, delay: 0.14, ease: CINEMATIC_EASE }}
            whileHover={{ y: -4 }}
            className="rounded-3xl border border-[rgba(15,118,110,0.28)] bg-white p-7 shadow-[0_20px_50px_-28px_rgba(15,118,110,0.35)] space-y-5"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#0F766E] font-semibold">
                DEVTRACK STUDIO
              </span>
              <span className="rounded-full bg-[rgba(15,118,110,0.1)] px-2.5 py-0.5 text-[11px] font-semibold text-[#0F766E]">
                One Connected Flow
              </span>
            </div>
            <ul className="space-y-3.5">
              {DEVTRACK_ITEMS.map((item) => (
                <li key={item} className="flex items-start gap-3 text-[14px] text-[#111315] font-medium leading-relaxed">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full sd-gradient-bg text-white">
                    <Check className="w-3 h-3" />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        </div>
      </div>
    </section>
  );
};
