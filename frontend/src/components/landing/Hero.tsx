import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  FolderKanban,
  MousePointer2,
  Sparkles,
} from 'lucide-react';
import { CINEMATIC_EASE } from './landingMotion';

interface OutcomeFrame {
  id: 'learn' | 'pluto' | 'ship' | 'prove';
  keyword: string;
  step: string;
  label: string;
  caption: string;
  statusTag: string;
}

const OUTCOME_FRAMES: OutcomeFrame[] = [
  {
    id: 'learn',
    keyword: 'System Fluency.',
    step: '01',
    label: 'Learn',
    caption: 'DSA V2 & Linear Concept Flows · 24 Topics',
    statusTag: 'Stage 03 · Active',
  },
  {
    id: 'pluto',
    keyword: 'Pluto Guidance.',
    step: '02',
    label: 'Pluto AI',
    caption: 'All-in-One Engineering AI · Non-Spoiler Hints & Notes',
    statusTag: 'Pluto · Grounded',
  },
  {
    id: 'ship',
    keyword: 'Shipped Proof.',
    step: '03',
    label: 'Ship',
    caption: 'Milestone-Tracked Builds · Verifiable Repositories',
    statusTag: '3 / 3 Gates Verified',
  },
  {
    id: 'prove',
    keyword: 'Career Readiness.',
    step: '04',
    label: 'Prove',
    caption: '5-Axis Readiness & ATS-Calibrated Impact',
    statusTag: 'ATS Calibrated',
  },
];

const PLUTO_HINTS = [
  {
    label: 'Validate BST',
    prompt: 'Give me a hint for Validate Binary Search Tree',
    hint: 'Checking only immediate children isn’t enough—pass strict (minBound, maxBound) intervals down recursively so every descendant stays valid.',
    source: 'Cited: DSA V2 · Trees & BSTs',
  },
  {
    label: 'Trapping Rain Water',
    prompt: 'Hint for Trapping Rain Water without code',
    hint: 'Water above bar i depends on min(maxLeft, maxRight) − height[i]. Move two pointers inward from the shorter wall so the limiting bound is always known.',
    source: 'Cited: DSA V2 · Arrays & Two Pointers',
  },
  {
    label: 'LRU Cache',
    prompt: 'How do I achieve O(1) get and put in LRU Cache?',
    hint: 'Combine a Hash Map (key -> node pointer) for O(1) lookup with a Doubly Linked List to promote recently used nodes and evict the tail in O(1).',
    source: 'Cited: DSA V2 · Linked Lists & Design',
  },
];

const StageWorkspacePane: React.FC<{
  frameId: OutcomeFrame['id'];
  plutoIdx: number;
  onSelectPluto: (idx: number) => void;
}> = ({ frameId, plutoIdx, onSelectPluto }) => {
  if (frameId === 'learn') {
    return (
      <div className="space-y-3.5">
        <div className="flex items-center justify-between text-[11px] font-mono text-[#5A5E66]">
          <span>DSA V2 CURRICULUM · 24 TOPICS</span>
          <span className="text-[#0F766E] font-semibold">4 STAGES · STRIVER + LEETCODE</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {[
            { topic: '01 · Arrays & Sliding Window', pct: '92%', stage: 'Foundations' },
            { topic: '07 · Linked Lists & LRU', pct: '84%', stage: 'Core Structures' },
            { topic: '13 · Trees, Views & LCA', pct: '76%', stage: 'Interview Mastery' },
            { topic: '15 · Dynamic Programming', pct: '64%', stage: 'Interview Mastery' },
          ].map((row) => (
            <div
              key={row.topic}
              className="rounded-xl bg-white border border-[rgba(17,19,21,0.08)] p-3 space-y-1.5"
            >
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-semibold text-[#111315] truncate">{row.topic}</span>
                <span className="font-mono text-[11px] font-semibold text-[#0F766E]">{row.pct}</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#F6F5F1] overflow-hidden">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.7, ease: CINEMATIC_EASE }}
                  style={{ width: row.pct, transformOrigin: 'left' }}
                  className="h-full sd-gradient-bg rounded-full"
                />
              </div>
              <span className="block text-[10.5px] text-[#5A5E66]">{row.stage}</span>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2.5 text-[11.5px]">
          {['Mental Model', 'Complexity & Intuition', 'No-Spoiler Hints'].map((item) => (
            <div key={item} className="rounded-xl bg-white border border-[rgba(17,19,21,0.07)] px-3 py-2 font-medium text-[#111315] flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
              <span className="truncate">{item}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (frameId === 'pluto') {
    const activeHint = PLUTO_HINTS[plutoIdx] ?? PLUTO_HINTS[0];
    return (
      <div className="space-y-3 rounded-2xl bg-white border border-[rgba(17,19,21,0.08)] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#5A5E66]">
          <span>PLUTO AI · TRY NO-SPOILER HINT</span>
          <div className="flex flex-wrap gap-1.5">
            {PLUTO_HINTS.map((item, idx) => (
              <button
                key={item.label}
                type="button"
                onClick={() => onSelectPluto(idx)}
                className={`px-2 py-0.5 rounded-full text-[10.5px] font-sans font-medium transition-colors cursor-pointer ${
                  idx === plutoIdx
                    ? 'bg-[#0F766E] text-white'
                    : 'bg-[#F6F5F1] text-[#5A5E66] hover:text-[#111315]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex justify-end">
          <div className="rounded-2xl rounded-br-sm bg-[#111315] px-3.5 py-2 text-[12px] text-white">
            {activeHint.prompt}
          </div>
        </div>
        <div className="rounded-2xl bg-[#F6F5F1] border border-[rgba(17,19,21,0.08)] p-3.5 space-y-2">
          <p className="text-[12.5px] leading-relaxed text-[#111315]">
            {activeHint.hint}
          </p>
          <div className="flex items-center gap-2 text-[11px] font-medium text-[#0F766E]">
            <Sparkles className="w-3 h-3" />
            <span>{activeHint.source}</span>
          </div>
        </div>
      </div>
    );
  }

  if (frameId === 'ship') {
    return (
      <div className="space-y-3.5">
        <div className="flex items-center justify-between text-[11px] font-mono text-[#5A5E66]">
          <span>PROJECT WORKSPACE · MILESTONE GATES</span>
          <span className="text-[#0F766E] font-semibold">100% READY</span>
        </div>
        <div className="space-y-2.5">
          {[
            { name: 'Event-Driven Telemetry Gateway', phase: 'Architecture Spec', pct: '100%' },
            { name: 'Distributed Lock Coordinator', phase: 'Integration Suite', pct: '82%' },
          ].map((proj) => (
            <div key={proj.name} className="rounded-2xl bg-white border border-[rgba(17,19,21,0.08)] p-3.5 space-y-2">
              <div className="flex items-center justify-between text-[13px]">
                <span className="font-semibold text-[#111315]">{proj.name}</span>
                <span className="font-mono text-[11.5px] font-semibold text-[#0F766E]">{proj.pct}</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#F6F5F1] overflow-hidden">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.7, ease: CINEMATIC_EASE }}
                  style={{ width: proj.pct, transformOrigin: 'left' }}
                  className="h-full sd-gradient-bg rounded-full"
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between text-[11px] font-mono text-[#5A5E66]">
        <span>READINESS DIAGNOSTIC · ATS VERIFIED</span>
        <span className="text-[#0F766E] font-semibold">5 AXES BALANCED</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {['Systems 86', 'LLD 82', 'Concurrency 78', 'Database 88', 'Networking 80'].map((tag) => (
          <span
            key={tag}
            className="px-2.5 py-1 rounded-full bg-white border border-[rgba(17,19,21,0.08)] font-mono text-[11px] font-medium text-[#111315]"
          >
            {tag}
          </span>
        ))}
      </div>
      <div className="rounded-2xl bg-[rgba(15,118,110,0.08)] border border-[rgba(15,118,110,0.28)] p-4 text-[12.5px] text-[#111315] leading-relaxed">
        “Architected a lease-based lock coordinator bounding tail write contention under replica partitions.”
      </div>
    </div>
  );
};

export const Hero: React.FC = () => {
  const [frameIndex, setFrameIndex] = useState(0);
  const [plutoIdx, setPlutoIdx] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const reduced = useReducedMotion();
  const windowRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: windowRef,
    offset: ['start end', 'end start'],
  });
  const windowY = useTransform(scrollYProgress, [0, 0.5, 1], reduced ? [0, 0, 0] : [18, 0, -14]);
  const windowScale = useTransform(scrollYProgress, [0, 0.45], reduced ? [1, 1] : [0.975, 1]);

  useEffect(() => {
    if (!autoPlay || reduced) return;
    const timer = window.setInterval(() => {
      setFrameIndex((prev) => (prev + 1) % OUTCOME_FRAMES.length);
    }, 2100);
    return () => window.clearInterval(timer);
  }, [autoPlay, reduced]);

  const active = OUTCOME_FRAMES[frameIndex] ?? OUTCOME_FRAMES[0];

  const selectFrame = (idx: number) => {
    setAutoPlay(false);
    setFrameIndex(idx);
  };

  return (
    <section className="relative pt-24 pb-12 sm:pt-26 sm:pb-16 overflow-hidden sd-hairline-grid">
      {/* Breathing Daylight Aurora Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 w-[1080px] h-[540px] sd-horizon-glow sd-aurora-breathe"
      />

      {/* Slow Counter-Rotating Orbital Arcs */}
      <motion.svg
        aria-hidden="true"
        viewBox="0 0 1000 1000"
        animate={{ rotate: 360 }}
        transition={{ duration: 64, repeat: Infinity, ease: 'linear' }}
        className="pointer-events-none absolute -top-44 left-1/2 -translate-x-1/2 w-[860px] h-[860px] opacity-[0.14]"
      >
        <circle cx="500" cy="500" r="350" fill="none" stroke="#0F766E" strokeWidth="1" strokeDasharray="4 10" />
        <circle cx="500" cy="500" r="450" fill="none" stroke="#111315" strokeWidth="0.75" strokeDasharray="2 14" />
      </motion.svg>

      <div className="relative mx-auto max-w-5xl px-6 text-center">
        <motion.div
          initial={{ opacity: 0, y: 24, filter: 'blur(6px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: 0.9, ease: CINEMATIC_EASE }}
          className="mx-auto max-w-3xl"
        >
          <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/90 border border-[rgba(17,19,21,0.09)] text-[11px] font-semibold tracking-[0.16em] uppercase text-[#0F766E] mb-4">
            <span className="relative flex h-2 w-2" aria-hidden="true">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#10B981] opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#0F766E]" />
            </span>
            <span>THE GUIDED ENGINEERING PATH</span>
          </span>

          <h1 className="text-[2.35rem] sm:text-[3.55rem] lg:text-[4.05rem] leading-[1.07] tracking-[-0.032em] font-semibold text-[#111315]">
            One path from learning <br className="hidden sm:inline" />
            to{' '}
            <span className="relative inline-flex items-center px-3.5 py-0.5 rounded-2xl bg-white/90 border border-[rgba(17,19,21,0.08)] shadow-[0_12px_30px_-14px_rgba(15,118,110,0.28)] align-baseline overflow-hidden">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={active.keyword}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.24, ease: CINEMATIC_EASE }}
                  className="sd-serif-italic sd-gradient-text font-normal whitespace-nowrap"
                >
                  {active.keyword}
                </motion.span>
              </AnimatePresence>
            </span>
          </h1>

          <p className="mt-4 text-[16px] sm:text-[17.5px] leading-[1.55] text-[#5A5E66] max-w-2xl mx-auto">
            Sync LeetCode, Codeforces &amp; GitHub, master 24 DSA topics &amp; System Design, get no-spoiler Pluto AI hints, and audit your ATS resume—free.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.98 }}>
              <Link
                to="/signup"
                className="sd-gradient-bg sd-shimmer-btn inline-flex items-center justify-center gap-2 px-7 py-3 rounded-full text-[14.5px] font-medium text-white shadow-[0_12px_28px_-10px_rgba(15,118,110,0.6)] hover:shadow-[0_16px_34px_-8px_rgba(16,185,129,0.5)] transition-shadow"
              >
                <span>Enter the Studio</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </motion.div>
            <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
              <Link
                to="/docs"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full text-[14.5px] font-medium text-[#111315] bg-white/90 border border-[rgba(17,19,21,0.12)] hover:border-[rgba(15,118,110,0.4)] hover:text-[#0F766E] transition-colors"
              >
                <span>Explore Docs</span>
              </Link>
            </motion.div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[12px] text-[#5A5E66]">
            <span className="font-medium text-[#111315]">Syncs with:</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />LeetCode</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />Codeforces</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />CodeChef</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />GitHub</span>
            <span className="hidden sm:inline text-[rgba(17,19,21,0.2)]">|</span>
            <span className="font-mono text-[11px] text-[#0F766E] font-medium">24 DSA Topics · 5 Core CS Tracks · Free</span>
          </div>
        </motion.div>

        {/* Elevated Studio Mini-Dashboard Window — Positioned Above the Fold */}
        <motion.div
          ref={windowRef}
          style={{ y: windowY, scale: windowScale }}
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.55, delay: 0.08, ease: CINEMATIC_EASE }}
          className="relative mt-8 sm:mt-10 sd-glass-panel rounded-[26px] overflow-hidden text-left"
        >
          {/* Fast 2.1s First-Card Cycle Progress Hairline */}
          {autoPlay && !reduced && (
            <motion.div
              key={`progress-${frameIndex}`}
              aria-hidden="true"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 2.1, ease: 'linear' }}
              style={{ transformOrigin: 'left' }}
              className="h-[2px] w-full sd-gradient-bg"
            />
          )}
          {/* Minimal Workspace Title Bar */}
          <div className="px-5 py-3 border-b border-[rgba(17,19,21,0.07)] bg-white/85 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="w-2.5 h-2.5 rounded-full bg-[rgba(17,19,21,0.16)]" />
                <span className="w-2.5 h-2.5 rounded-full bg-[rgba(17,19,21,0.16)]" />
                <span className="w-2.5 h-2.5 rounded-full bg-[rgba(17,19,21,0.16)]" />
              </div>
              <span className="hidden sm:inline font-mono text-[11px] font-medium text-[#5A5E66]">
                DevTrack Studio · {active.caption}
              </span>
            </div>
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-[rgba(15,118,110,0.08)] font-mono text-[11px] font-semibold text-[#0F766E]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
              <span>{active.statusTag}</span>
            </div>
          </div>

          {/* Mini-Dashboard Interior: Left Navigation Rail + Right Live Stage */}
          <div className="p-5 sm:p-7 bg-[#FBFBFA] grid grid-cols-1 lg:grid-cols-12 gap-6 items-center relative">
            {/* Slim Workspace Sidebar Rail */}
            <div className="lg:col-span-4 grid grid-cols-2 lg:grid-cols-1 gap-2">
              {OUTCOME_FRAMES.map((item, idx) => {
                const isActive = idx === frameIndex;
                return (
                  <motion.button
                    key={item.step}
                    type="button"
                    whileHover={{ x: 2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => selectFrame(idx)}
                    aria-pressed={isActive}
                    className={`relative rounded-xl px-3.5 py-2.5 border text-left transition-colors cursor-pointer flex items-center justify-between ${
                      isActive
                        ? 'bg-white border-[rgba(15,118,110,0.4)] shadow-[0_10px_24px_-16px_rgba(15,118,110,0.45)]'
                        : 'bg-white/60 border-[rgba(17,19,21,0.07)] hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className={`font-mono text-[11px] ${isActive ? 'text-[#0F766E] font-semibold' : 'text-[#5A5E66]'}`}>
                        {item.step}
                      </span>
                      {item.id === 'learn' && <BookOpen className={`w-3.5 h-3.5 ${isActive ? 'text-[#0F766E]' : 'text-[#5A5E66]'}`} />}
                      {item.id === 'pluto' && <Sparkles className={`w-3.5 h-3.5 ${isActive ? 'text-[#0F766E]' : 'text-[#5A5E66]'}`} />}
                      {item.id === 'ship' && <FolderKanban className={`w-3.5 h-3.5 ${isActive ? 'text-[#0F766E]' : 'text-[#5A5E66]'}`} />}
                      {item.id === 'prove' && <Award className={`w-3.5 h-3.5 ${isActive ? 'text-[#0F766E]' : 'text-[#5A5E66]'}`} />}
                      <span className="text-[13.5px] font-semibold text-[#111315]">{item.label}</span>
                    </div>
                    {isActive && (
                      <motion.span
                        layoutId="hero-flow-active-bar"
                        className="w-1.5 h-4 rounded-full sd-gradient-bg"
                      />
                    )}
                  </motion.button>
                );
              })}
            </div>

            {/* Active Workspace View */}
            <div className="lg:col-span-8 relative">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div
                  key={active.id}
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ duration: 0.24, ease: CINEMATIC_EASE }}
                >
                  <StageWorkspacePane
                    frameId={active.id}
                    plutoIdx={plutoIdx}
                    onSelectPluto={(idx) => {
                      setAutoPlay(false);
                      setPlutoIdx(idx);
                    }}
                  />
                </motion.div>
              </AnimatePresence>

              {/* Animated subtle cursor indicator on step switch */}
              <motion.div
                key={`cursor-${frameIndex}`}
                initial={{ opacity: 0, scale: 0.85, right: 24, bottom: 16 }}
                animate={{ opacity: [0, 1, 0], scale: [0.9, 1, 0.95], right: 16, bottom: 12 }}
                transition={{ duration: 1.4 }}
                aria-hidden="true"
                className="pointer-events-none absolute text-[#111315]"
              >
                <MousePointer2 className="w-4 h-4 fill-[#111315]" />
              </motion.div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default Hero;
