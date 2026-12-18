import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { CINEMATIC_EASE, VIEWPORT_ONCE } from './landingMotion';

const FAQ_ITEMS = [
  {
    q: 'Can I import my existing LeetCode, Codeforces, or CodeChef history?',
    a: 'Yes. Connect your handles in Profile to pull in your solved problems and contest history automatically. Codeforces syncs every 24 hours with full-history backfill and instant row-level checks across the CP-31 Practice Sheet (800–1900), marking accepted solves as Solved and remaining problems as To do while preserving manual curriculum progress.',
  },
  {
    q: 'Does DevTrack cover System Design and Core CS alongside DSA?',
    a: 'Yes. Beyond the 24-topic DSA curriculum, DevTrack includes structured modules and revision notes for System Design, Operating Systems, DBMS, Computer Networks, and OOPs.',
  },
  {
    q: 'Can I switch my target engineering role later?',
    a: 'Anytime. Switching between Backend, Full Stack, Frontend, or DevOps updates your roadmap priorities, readiness weights, and target-role resume benchmarks without resetting your progress.',
  },
  {
    q: 'Is my resume or repository data kept private?',
    a: 'Yes. Uploaded resumes, ATS audit scores, and Pluto AI chats remain private to your workspace. Nothing is published unless you explicitly export or share a portfolio link.',
  },
  {
    q: 'Is DevTrack free to use?',
    a: 'Yes. You can create a Studio account for free with full access to the DSA & CS tracks, Pluto AI guidance, project milestone boards, and resume audits.',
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
