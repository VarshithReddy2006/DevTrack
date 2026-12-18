import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, Sparkles } from 'lucide-react';
import { CINEMATIC_EASE, VIEWPORT_REPEAT } from './landingMotion';

interface FeatureTab {
  id: string;
  label: string;
  title: string;
  description: string;
  ctaLabel: string;
  ctaTo: string;
  typedQuery: string;
  examples: string[];
}

const FEATURE_TABS: FeatureTab[] = [
  {
    id: 'dsa',
    label: 'DSA & CP-31',
    title: '24-topic Striver curriculum + rating-based CP-31 Practice Sheet',
    description:
      'Sync LeetCode, Codeforces (every 24h with full history backfill + row-level checks), and CodeChef automatically. Track mastered patterns alongside 800–1900 CP-31 tiers with Solved vs. To do clarity.',
    ctaLabel: 'Explore DSA & CP-31',
    ctaTo: '/signup',
    typedQuery: 'CP-31 (800–1900) & Trees · Lowest Common Ancestor',
    examples: [
      'CP-31 Sheet · 12 Codeforces Rating Tiers (800–1900)',
      'Koko Eating Bananas — Binary Search on Answer',
      'Course Schedule II — Topological Sort',
    ],
  },
  {
    id: 'pluto',
    label: 'Pluto AI',
    title: 'No-spoiler engineering hints grounded in your progress',
    description:
      'Instead of dumping full code, Pluto teaches the core invariant and edge-case traps in plain English while citing your curriculum.',
    ctaLabel: 'Try Pluto AI',
    ctaTo: '/signup',
    typedQuery: 'Hint for Trapping Rain Water without code',
    examples: [
      'Why does Kadane’s algorithm reset the running sum?',
      'Explain O(1) get/put invariants in LRU Cache',
      'What are the 4 Coffman deadlock conditions?',
    ],
  },
  {
    id: 'core-cs',
    label: 'Core CS',
    title: 'Linear System Design, OS, DBMS, CN & OOPs flows',
    description:
      'Move cleanly from mental models to architecture diagrams, active recall checks, and portable PDF revision handbooks.',
    ctaLabel: 'Browse Docs',
    ctaTo: '/docs',
    typedQuery: 'Consistent Hashing & Virtual Nodes',
    examples: [
      'MVCC & B+ Tree Indexing in PostgreSQL',
      'TCP Congestion Control & Window Scaling',
      'Virtual Memory Paging & TLB Shootdowns',
    ],
  },
  {
    id: 'resume',
    label: 'ATS Resume',
    title: 'Turn verified builds into ATS-calibrated resume proof',
    description:
      'Upload PDF or DOCX resumes for parser diagnostics, target-role keyword gaps, and measurable impact rewrites.',
    ctaLabel: 'Audit Your Resume',
    ctaTo: '/signup',
    typedQuery: 'Backend Engineer · ATS Keyword Match 88%',
    examples: [
      'Quantify tail-latency reduction in distributed locks',
      'Align project bullets to Backend Engineer JDs',
      'Fix multi-column ATS parser formatting issues',
    ],
  },
];

export const StudioFeaturesShowcase: React.FC = () => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [selectedExample, setSelectedExample] = useState<string | null>(null);
  const [typedChars, setTypedChars] = useState(0);

  const active = FEATURE_TABS[activeIdx] ?? FEATURE_TABS[0];
  const displayQuery = selectedExample ?? active.typedQuery;

  useEffect(() => {
    setTypedChars(0);
    const interval = window.setInterval(() => {
      setTypedChars((prev) => {
        if (prev >= displayQuery.length) {
          window.clearInterval(interval);
          return prev;
        }
        return prev + 1;
      });
    }, 28);
    return () => window.clearInterval(interval);
  }, [displayQuery]);

  return (
    <section
      aria-label="Interactive DevTrack studio features"
      className="py-20 sm:py-24 border-t border-[rgba(17,19,21,0.08)]"
    >
      <div className="mx-auto max-w-6xl px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_REPEAT}
          transition={{ duration: 1.0, ease: CINEMATIC_EASE }}
          className="text-center max-w-2xl mx-auto mb-12 space-y-2.5"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0F766E]">
            FEATURES
          </p>
          <h2 className="text-3xl sm:text-[2.35rem] font-semibold tracking-[-0.025em] text-[#111315]">
            Built around how engineers{' '}
            <span className="sd-serif-italic sd-gradient-text font-normal">actually prepare.</span>
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Vertical Bordered Tabs (ResoLLM-inspired) */}
          <motion.div
            initial={{ opacity: 0, x: -24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={VIEWPORT_REPEAT}
            transition={{ duration: 1.05, ease: CINEMATIC_EASE }}
            className="lg:col-span-4 flex flex-row lg:flex-col gap-2 overflow-x-auto pb-2 lg:pb-0"
          >
            {FEATURE_TABS.map((tab, idx) => {
              const isActive = idx === activeIdx;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveIdx(idx);
                    setSelectedExample(null);
                  }}
                  className={`shrink-0 text-left px-4 py-3.5 rounded-r-2xl border-l-[4px] transition-all duration-300 cursor-pointer ${
                    isActive
                      ? 'border-l-[#0F766E] bg-white text-[#111315] shadow-[0_10px_28px_-18px_rgba(15,118,110,0.45)] font-semibold'
                      : 'border-l-transparent bg-white/45 text-[#5A5E66] hover:bg-white/80 hover:text-[#111315]'
                  }`}
                >
                  <span className="text-[14.5px]">{tab.label}</span>
                </button>
              );
            })}
          </motion.div>

          {/* Right Detail Card + Live Typewriter Simulation */}
          <motion.div
            initial={{ opacity: 0, x: 24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={VIEWPORT_REPEAT}
            transition={{ duration: 1.05, delay: 0.08, ease: CINEMATIC_EASE }}
            className="lg:col-span-8 sd-glass-panel rounded-3xl p-6 sm:p-8 space-y-6"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={active.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.35, ease: CINEMATIC_EASE }}
                className="space-y-4"
              >
                <div className="space-y-2">
                  <h3 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#111315]">
                    {active.title}
                  </h3>
                  <p className="text-[14.5px] leading-relaxed text-[#5A5E66]">
                    {active.description}
                  </p>
                </div>

                <Link
                  to={active.ctaTo}
                  className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#0F766E] hover:opacity-80 transition-opacity"
                >
                  <span>{active.ctaLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </motion.div>
            </AnimatePresence>

            {/* Live Typewriter Query Bar + Clickable Prompt Pills */}
            <div className="rounded-2xl border border-[rgba(17,19,21,0.08)] bg-[#F6F5F1] p-4 space-y-3">
              <div className="flex items-center gap-2.5 rounded-xl bg-white border border-[rgba(17,19,21,0.09)] px-3.5 py-2.5 shadow-xs">
                <Sparkles className="w-4 h-4 text-[#0F766E] shrink-0" />
                <span className="font-mono text-[12.5px] text-[#111315] truncate">
                  {displayQuery.slice(0, typedChars)}
                  <span className="inline-block w-1.5 h-4 ml-0.5 align-middle bg-[#0F766E] animate-pulse" />
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                {active.examples.map((ex) => {
                  const isSelected = selectedExample === ex;
                  return (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => setSelectedExample(ex)}
                      className={`text-left px-3 py-2 rounded-xl text-[12px] transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-white border border-[rgba(15,118,110,0.35)] text-[#0F766E] font-medium'
                          : 'bg-white/70 border border-transparent text-[#5A5E66] hover:bg-white hover:text-[#111315]'
                      }`}
                    >
                      {ex}
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};
