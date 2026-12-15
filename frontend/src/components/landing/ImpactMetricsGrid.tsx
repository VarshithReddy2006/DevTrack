import React from 'react';
import { motion } from 'framer-motion';
import { BookOpen, Compass, FileCheck2, Sparkles } from 'lucide-react';
import { CINEMATIC_EASE, VIEWPORT_ONCE } from './landingMotion';

const KPI_CARDS = [
  {
    value: '24 Topics',
    label: '4-Stage DSA V2 Curriculum',
    detail: 'Structured from Foundations to Advanced DSA with Striver & LeetCode links.',
    icon: BookOpen,
    bars: [42, 64, 80, 96],
  },
  {
    value: '90+ Patterns',
    label: 'Non-Spoiler Mastery',
    detail: 'Pattern recognition, edge cases, and English thinking hints instead of rote code.',
    icon: Sparkles,
    bars: [50, 72, 62, 92],
  },
  {
    value: '5-Axis',
    label: 'Placement Radar',
    detail: 'Continuous diagnostics across Data Structures, Algorithms, Architecture, Core CS & Behavioral.',
    icon: Compass,
    bars: [58, 78, 86, 70],
  },
  {
    value: 'ATS-Ready',
    label: 'Verified Resume Proof',
    detail: 'Audit formatting, keyword alignment, and bullet impact before you apply.',
    icon: FileCheck2,
    bars: [48, 66, 84, 100],
  },
];

export const ImpactMetricsGrid: React.FC = () => {
  return (
    <section aria-label="Platform capabilities overview" className="py-16 sm:py-20 bg-white/55 border-y border-[rgba(17,19,21,0.08)]">
      <div className="mx-auto max-w-6xl px-6">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_ONCE}
          transition={{ duration: 0.85, ease: CINEMATIC_EASE }}
          className="text-center max-w-2xl mx-auto mb-12 space-y-2.5"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0F766E]">
            MEASURABLE ENGINEERING GROWTH
          </p>
          <h2 className="text-3xl sm:text-[2.35rem] font-semibold tracking-[-0.025em] text-[#111315]">
            Built for structured{' '}
            <span className="sd-serif-italic sd-gradient-text font-normal">interview readiness.</span>
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {KPI_CARDS.map((card, idx) => {
            const Icon = card.icon;
            return (
              <motion.div
                key={card.label}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={VIEWPORT_ONCE}
                transition={{ duration: 0.85, delay: idx * 0.1, ease: CINEMATIC_EASE }}
                whileHover={{ y: -5 }}
                className="relative overflow-hidden rounded-3xl border border-[rgba(17,19,21,0.08)] bg-white p-6 shadow-[0_4px_20px_rgba(0,0,0,0.025)] hover:border-[rgba(15,118,110,0.35)] hover:shadow-[0_18px_40px_-24px_rgba(15,118,110,0.25)] transition-all flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F766E]/10 text-[#0F766E]">
                    <Icon className="w-5 h-5" />
                  </div>
                  {/* Subtle decorative bars matching Studio Daylight */}
                  <div className="flex items-end gap-1 h-7 opacity-60" aria-hidden="true">
                    {card.bars.map((h, i) => (
                      <span
                        key={i}
                        className="w-1.5 rounded-full bg-[#0F766E]/20"
                        style={{ height: `${h}%` }}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-2xl font-bold tracking-tight text-[#111315]">{card.value}</div>
                  <div className="mt-0.5 text-[13px] font-semibold text-[#0F766E]">{card.label}</div>
                  <p className="mt-2 text-[12.5px] leading-relaxed text-[#5A5E66]">{card.detail}</p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
