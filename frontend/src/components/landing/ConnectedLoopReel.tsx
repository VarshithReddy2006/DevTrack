import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, Award, BookOpen, CheckCircle2, FileText, FolderKanban, Timer } from 'lucide-react';

interface ReelStage {
  id: 'concepts' | 'focus' | 'projects' | 'career';
  step: string;
  label: string;
  title: string;
  caption: string;
  linkLabel: string;
  linkTo: string;
}

const REEL_STAGES: ReelStage[] = [
  {
    id: 'concepts',
    step: '01',
    label: 'Concept Flows',
    title: 'Linear architecture modules paired with PDF handbooks.',
    caption: 'Master System Design, OS, DBMS, Networking, and LLD in sequential steps.',
    linkLabel: 'Explore architecture',
    linkTo: '/architecture',
  },
  {
    id: 'focus',
    step: '02',
    label: 'Focus Studio',
    title: 'Distraction-free sprint cycles with ambient audio.',
    caption: 'Protect 15–90 minute deep blocks with synthesized acoustics and checklists.',
    linkLabel: 'Read studio guide',
    linkTo: '/docs#focus-studio',
  },
  {
    id: 'projects',
    step: '03',
    label: 'Projects',
    title: 'Milestone boards turning builds into portfolio proof.',
    caption: 'Track priority workstreams, specs, and live repository progress cleanly.',
    linkLabel: 'See project workflow',
    linkTo: '/docs#projects-and-readiness',
  },
  {
    id: 'career',
    step: '04',
    label: 'Readiness & Resume',
    title: 'Domain gap diagnostics mapped straight to your resume.',
    caption: 'Pinpoint weak areas and distill finished builds into ATS-clear bullets.',
    linkLabel: 'Enter the studio',
    linkTo: '/signup',
  },
];

const ReelWorkspaceSnapshot: React.FC<{ stageId: ReelStage['id'] }> = ({ stageId }) => {
  if (stageId === 'concepts') {
    return (
      <div className="rounded-2xl bg-[#F6F5F1] border border-[rgba(17,19,21,0.08)] p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between text-[11px] font-mono text-[#5A5E66]">
          <span>CONCEPT FLOW · STORAGE INTERNALS</span>
          <span className="inline-flex items-center gap-1 text-[#0F766E] font-semibold">
            <FileText className="w-3 h-3" />
            <span>PDF Handbook Ready</span>
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {[
            { num: '01', name: 'B+Tree Indexing', state: 'Verified' },
            { num: '02', name: 'LSM Compaction', state: 'Active' },
            { num: '03', name: 'WAL Crash Replay', state: 'Queued' },
          ].map((lesson, idx) => (
            <div
              key={lesson.num}
              className={`rounded-xl p-3 border text-[12.5px] ${
                idx === 1
                  ? 'bg-white border-[rgba(15,118,110,0.38)]'
                  : 'bg-white/75 border-[rgba(17,19,21,0.07)]'
              }`}
            >
              <div className="flex items-center justify-between font-mono text-[10.5px] text-[#0F766E]">
                <span>{lesson.num}</span>
                <span>{lesson.state}</span>
              </div>
              <div className="mt-1 font-semibold text-[#111315]">{lesson.name}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (stageId === 'focus') {
    return (
      <div className="sd-obsidian-stage rounded-2xl p-5 flex items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="font-mono text-[10.5px] uppercase tracking-widest text-[#10B981]">
            ZEN SPRINT · KEYBOARD FIRST
          </div>
          <div className="font-mono text-3xl font-semibold text-white">50:00</div>
          <div className="text-[12px] text-white/70">Brown Noise · Rain · Lo-Fi · Space / F / M</div>
        </div>
        <div className="flex items-end gap-1.5 h-12 w-28 shrink-0" aria-hidden="true">
          {[36, 78, 54, 92, 64, 86, 48, 72].map((h, i) => (
            <span
              key={i}
              className="flex-1 rounded-full bg-gradient-to-t from-[#0F766E] to-[#10B981]"
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
      </div>
    );
  }

  if (stageId === 'projects') {
    return (
      <div className="rounded-2xl bg-[#F6F5F1] border border-[rgba(17,19,21,0.08)] p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {[
          { lane: 'PLANNING', title: 'Rate Limiter Middleware', tag: 'High Priority' },
          { lane: 'IN EXECUTION', title: 'Lock Coordinator', tag: 'Milestone 2 / 3' },
          { lane: 'COMPLETED', title: 'Telemetry Gateway', tag: 'Portfolio Live' },
        ].map((card) => (
          <div key={card.title} className="rounded-xl bg-white border border-[rgba(17,19,21,0.07)] p-3 space-y-1.5">
            <span className="font-mono text-[10px] font-semibold text-[#0F766E]">{card.lane}</span>
            <div className="text-[13px] font-semibold text-[#111315]">{card.title}</div>
            <div className="text-[11.5px] text-[#5A5E66]">{card.tag}</div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-[#F6F5F1] border border-[rgba(17,19,21,0.08)] p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap gap-2">
        {['Systems 86', 'LLD 82', 'Concurrency 78', 'Database 88', 'Networking 80'].map((tag) => (
          <span
            key={tag}
            className="px-2.5 py-1 rounded-full bg-white border border-[rgba(17,19,21,0.07)] font-mono text-[11px] font-medium text-[#111315]"
          >
            {tag}
          </span>
        ))}
      </div>
      <div className="rounded-xl bg-white border border-[rgba(15,118,110,0.28)] px-4 py-3 flex items-start gap-2.5 text-[12.5px] text-[#111315]">
        <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
        <span>“Engineered a fencing-token lock coordinator eliminating stale write divergence across partitions.”</span>
      </div>
    </div>
  );
};

function handleSpotlightMove(e: React.MouseEvent<HTMLDivElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
}

export const ConnectedLoopReel: React.FC = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [autoAdvance, setAutoAdvance] = useState(true);

  useEffect(() => {
    if (!autoAdvance) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % REEL_STAGES.length);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [autoAdvance]);

  const active = REEL_STAGES[activeIndex] ?? REEL_STAGES[0];

  const handleSelect = (idx: number) => {
    setAutoAdvance(false);
    setActiveIndex(idx);
  };

  return (
    <section id="loop" className="py-20 sm:py-28 border-t border-[rgba(17,19,21,0.08)] bg-white/55">
      <div className="mx-auto max-w-5xl px-6">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.5 }}
          className="max-w-xl mb-12 space-y-2.5"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0F766E]">
            STUDIO TOUR
          </p>
          <h2 className="text-3xl sm:text-[2.5rem] font-semibold tracking-[-0.025em] text-[#111315]">
            Everything in{' '}
            <span className="sd-serif-italic sd-gradient-text font-normal">one connected loop.</span>
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left Vertical Reel Tabs */}
          <div className="lg:col-span-4 flex flex-col gap-2.5" role="tablist" aria-label="Studio feature reel">
            {REEL_STAGES.map((stage, idx) => {
              const selected = idx === activeIndex;
              return (
                <motion.button
                  key={stage.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  whileHover={{ x: 4 }}
                  whileTap={{ scale: 0.99 }}
                  onClick={() => handleSelect(idx)}
                  className={`relative text-left rounded-2xl px-5 py-4 border transition-colors cursor-pointer overflow-hidden ${
                    selected
                      ? 'bg-white border-[rgba(15,118,110,0.35)] shadow-[0_14px_34px_-22px_rgba(15,118,110,0.38)]'
                      : 'bg-white/60 border-[rgba(17,19,21,0.08)] hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[14.5px] font-semibold text-[#111315]">
                      <span className="font-mono text-[12px] text-[#0F766E] mr-2.5">{stage.step}</span>
                      {stage.label}
                    </span>
                    {selected && (
                      <span className="w-2 h-2 rounded-full bg-[#10B981]" aria-hidden="true" />
                    )}
                  </div>
                  {selected && (
                    <motion.span
                      key={`bar-${stage.id}-${autoAdvance}`}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: autoAdvance ? 4 : 0.3, ease: 'linear' }}
                      style={{ transformOrigin: 'left' }}
                      className="absolute bottom-0 inset-x-0 h-[2.5px] sd-gradient-bg"
                    />
                  )}
                </motion.button>
              );
            })}
          </div>

          {/* Right Spacious Showcase Card With Tailored Workspace UI Snapshot */}
          <div className="lg:col-span-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={active.id}
                onMouseMove={handleSpotlightMove}
                initial={{ opacity: 0, y: 12, filter: 'blur(4px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: -10, filter: 'blur(4px)' }}
                transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
                className="sd-glass-panel sd-spotlight-card rounded-[26px] p-7 sm:p-9 h-full flex flex-col justify-between gap-6 bg-white/95"
              >
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0F766E]">
                    {active.id === 'concepts' && <BookOpen className="w-3.5 h-3.5" />}
                    {active.id === 'focus' && <Timer className="w-3.5 h-3.5" />}
                    {active.id === 'projects' && <FolderKanban className="w-3.5 h-3.5" />}
                    {active.id === 'career' && <Award className="w-3.5 h-3.5" />}
                    <span>STAGE {active.step} — {active.label}</span>
                  </div>
                  <h3 className="text-2xl sm:text-[26px] font-semibold tracking-tight text-[#111315] leading-snug">
                    {active.title}
                  </h3>
                  <p className="text-[15px] leading-relaxed text-[#5A5E66] max-w-xl">
                    {active.caption}
                  </p>
                </div>

                <ReelWorkspaceSnapshot stageId={active.id} />

                <div>
                  <Link
                    to={active.linkTo}
                    className="group inline-flex items-center gap-1.5 text-[14px] font-medium text-[#0F766E] hover:opacity-85 transition-opacity"
                  >
                    <span>{active.linkLabel}</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                  </Link>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ConnectedLoopReel;
