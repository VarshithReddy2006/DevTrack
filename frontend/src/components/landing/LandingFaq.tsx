import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { CINEMATIC_EASE, VIEWPORT_ONCE } from './landingMotion';

const FAQ_ITEMS = [
  {
    q: 'How does Pluto give DSA hints without spoiling the solution?',
    a: 'Pluto is grounded directly in DevTrack’s 24-topic DSA V2 curriculum. When No-Spoiler Hint is active (or when you click "Explain in Chat" on any problem), it shares the core algorithmic intuition and invariants in plain English without dumping full code.',
  },
  {
    q: 'Which coding platforms does DevTrack sync with?',
    a: 'DevTrack syncs your problem-solving and contest telemetry from LeetCode, Codeforces, and CodeChef, alongside repository proof from GitHub, mapping solved problems directly to internal DSA patterns.',
  },
  {
    q: 'How is DSA readiness calculated beyond raw problem counts?',
    a: 'Instead of counting Easy problems alone, DevTrack evaluates pattern coverage across 4 progressive stages (Foundations, Core Structures, Interview Mastery, and Advanced DSA), difficulty spread, and solve consistency.',
  },
  {
    q: 'How does the ATS Resume Audit work?',
    a: 'Upload a PDF or DOCX resume to receive an ATS parser and formatting audit, target-role keyword alignment, and impact-ranked bullet rewrite suggestions.',
  },
  {
    q: 'Is DevTrack free to start?',
    a: 'Yes. Create your Studio workspace for free to track your DSA V2 curriculum, chat with Pluto AI, manage milestone projects, and run resume audits.',
  },
];

export const LandingFaq: React.FC = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section aria-label="Frequently asked questions" className="py-20 sm:py-24 border-t border-[rgba(17,19,21,0.08)] bg-white/50">
      <div className="mx-auto max-w-4xl px-6">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_ONCE}
          transition={{ duration: 0.85, ease: CINEMATIC_EASE }}
          className="text-center mb-10 space-y-2.5"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0F766E]">
            FAQ
          </p>
          <h2 className="text-3xl sm:text-[2.35rem] font-semibold tracking-[-0.025em] text-[#111315]">
            Frequently asked{' '}
            <span className="sd-serif-italic sd-gradient-text font-normal">questions.</span>
          </h2>
        </motion.div>

        <div className="rounded-3xl border border-[rgba(17,19,21,0.08)] bg-[#F6F5F1] p-3 sm:p-4 space-y-2.5">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={item.q}
                className="rounded-2xl border border-[rgba(17,19,21,0.07)] bg-white overflow-hidden transition-colors"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-[14.5px] font-semibold text-[#111315] hover:text-[#0F766E] transition-colors cursor-pointer"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 text-[#5A5E66] transition-transform duration-300 ${
                      isOpen ? 'rotate-180 text-[#0F766E]' : ''
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.32, ease: CINEMATIC_EASE }}
                      className="overflow-hidden"
                    >
                      <p className="px-5 pb-4 text-[13.5px] leading-relaxed text-[#5A5E66]">
                        {item.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
