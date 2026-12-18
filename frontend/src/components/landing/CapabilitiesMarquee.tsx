import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

const CAPABILITY_ITEMS = [
  '24 DSA Topics · 4 Progressive Stages',
  'CP-31 Sheet (800–1900) · Codeforces',
  '24h Codeforces Auto-Sync',
  'Pluto Engineering AI',
  'No-Spoiler Thinking Hints',
  'System Design & Core CS',
  'ATS Resume Intelligence',
  'Milestone-Tracked Projects',
  '5-Axis Readiness Radar',
  'Striver + LeetCode Mapped',
];

export const CapabilitiesMarquee: React.FC = () => {
  const reduced = useReducedMotion();
  const track = [...CAPABILITY_ITEMS, ...CAPABILITY_ITEMS];

  return (
    <section
      aria-label="DevTrack capabilities"
      className="relative border-y border-[rgba(17,19,21,0.08)] bg-[#F6F5F1] py-4 overflow-hidden select-none"
    >
      {/* Left & right Studio Daylight fade masks */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 sm:w-28 bg-gradient-to-r from-[#F6F5F1] to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 sm:w-28 bg-gradient-to-l from-[#F6F5F1] to-transparent"
      />

      <div className="group flex overflow-hidden">
        <motion.div
          className="flex shrink-0 items-center gap-3 pr-3"
          animate={reduced ? undefined : { x: ['0%', '-50%'] }}
          transition={
            reduced
              ? undefined
              : {
                  duration: 64,
                  repeat: Infinity,
                  ease: 'linear',
                }
          }
        >
          {track.map((label, idx) => (
            <span
              key={`${label}-${idx}`}
              className="inline-flex items-center gap-2 rounded-full border border-[rgba(17,19,21,0.08)] bg-white/95 px-4 py-1.5 text-[12px] font-medium text-[#111315] whitespace-nowrap shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#0F766E]" aria-hidden="true" />
              <span>{label}</span>
            </span>
          ))}
        </motion.div>
      </div>
    </section>
  );
};
