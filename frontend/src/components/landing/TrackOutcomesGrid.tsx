import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { CINEMATIC_EASE, VIEWPORT_ONCE } from './landingMotion';

const TRACK_OUTCOMES = [
  {
    track: 'Backend Systems Track',
    headline: 'From scattered side repos to calibrated systems proof.',
    primaryMetric: '+23 pts',
    primaryLabel: 'ATS Role Alignment',
    secondary: [
      { label: 'Resume Score', value: '91 / 100', delta: 'Up from 68' },
      { label: 'Project Gates', value: '3 / 3 Verified', delta: 'Architecture + Tests' },
    ],
    to: '/signup',
  },
  {
    track: 'DSA & Interview Track',
    headline: 'Pattern mastery across 24 topics with non-spoiler Pluto hints.',
    primaryMetric: '24 / 24',
    primaryLabel: 'Curriculum Topics',
    secondary: [
      { label: 'Patterns', value: '90+ Mapped', delta: 'Stage 1 to Stage 4' },
      { label: 'Hint Mode', value: 'No Spoilers', delta: 'Pluto Guided' },
    ],
    to: '/signup',
  },
  {
    track: 'Full-Stack Builder Track',
    headline: 'Balanced 5-axis radar mapped directly to engineering roles.',
    primaryMetric: '5-Axis',
    primaryLabel: 'Readiness Coverage',
    secondary: [
      { label: 'Core CS Tracks', value: '5 Handbooks', delta: 'OS, DBMS, CN, OOP, SD' },
      { label: 'Sync Sources', value: 'LC + CF + GH', delta: 'Live Telemetry' },
    ],
    to: '/signup',
  },
];

export const TrackOutcomesGrid: React.FC = () => {
  return (
    <section aria-label="Developer track outcomes" className="py-20 sm:py-24 border-t border-[rgba(17,19,21,0.08)]">
      <div className="mx-auto max-w-6xl px-6">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_ONCE}
          transition={{ duration: 0.85, ease: CINEMATIC_EASE }}
          className="max-w-2xl mb-12 space-y-2.5"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0F766E]">
            OUTCOME SNAPSHOTS
          </p>
          <h2 className="text-3xl sm:text-[2.45rem] font-semibold tracking-[-0.025em] text-[#111315]">
            How engineers level up{' '}
            <span className="sd-serif-italic sd-gradient-text font-normal">with verifiable proof.</span>
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {TRACK_OUTCOMES.map((item, idx) => (
            <motion.div
              key={item.track}
              initial={{ opacity: 0, y: 26 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={VIEWPORT_ONCE}
              transition={{ duration: 0.85, delay: idx * 0.12, ease: CINEMATIC_EASE }}
              whileHover={{ y: -6 }}
              className="rounded-3xl border border-[rgba(17,19,21,0.08)] bg-white/95 p-6 shadow-[0_4px_20px_rgba(0,0,0,0.025)] hover:border-[rgba(15,118,110,0.35)] hover:shadow-[0_18px_40px_-24px_rgba(15,118,110,0.28)] transition-all flex flex-col justify-between gap-5"
            >
              <div className="space-y-3">
                <span className="inline-block rounded-full bg-[#0F766E]/10 px-3 py-1 text-[11px] font-semibold text-[#0F766E]">
                  {item.track}
                </span>
                <h3 className="text-[17px] font-semibold leading-snug text-[#111315]">
                  {item.headline}
                </h3>
              </div>

              {/* Inset Metrics Subcard */}
              <div className="rounded-2xl bg-[#F6F5F1] border border-[rgba(17,19,21,0.06)] p-4 space-y-3">
                <div>
                  <div className="text-3xl font-bold tracking-tight text-[#0F766E] tabular-nums">
                    {item.primaryMetric}
                  </div>
                  <div className="text-[11.5px] font-medium text-[#5A5E66]">{item.primaryLabel}</div>
                </div>
                <div className="grid grid-cols-2 gap-3 border-t border-[rgba(17,19,21,0.08)] pt-3">
                  {item.secondary.map((stat) => (
                    <div key={stat.label}>
                      <div className="text-[10.5px] font-medium text-[#5A5E66]">{stat.label}</div>
                      <div className="text-[13px] font-bold text-[#111315]">{stat.value}</div>
                      <div className="text-[10.5px] font-medium text-[#0F766E]">{stat.delta}</div>
                    </div>
                  ))}
                </div>
              </div>

              <Link
                to={item.to}
                className="group inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#111315] hover:text-[#0F766E] transition-colors"
              >
                <span>Start this path</span>
                <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};
