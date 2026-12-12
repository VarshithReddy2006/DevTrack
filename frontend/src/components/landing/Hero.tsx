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

const StageWorkspacePane: React.FC<{ frameId: OutcomeFrame['id']; frameIndex: number }> = ({
  frameId,
  frameIndex,
}) => {
  if (frameId === 'learn') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between text-[11px] font-mono text-[#5A5E66]">
          <span>CONCEPT SPINE · DISTRIBUTED CACHING</span>
          <span className="text-[#0F766E] font-semibold">STEP 02 / 04</span>
        </div>
        <div className="relative rounded-2xl bg-white border border-[rgba(17,19,21,0.08)] p-4 overflow-hidden">
          <svg viewBox="0 0 360 112" className="w-full h-28" aria-label="Guided engineering topology path">
            <path d="M 36 56 C 95 56, 105 22, 180 22 C 255 22, 265 56, 324 56" fill="none" stroke="rgba(17,19,21,0.12)" strokeWidth="1.5" />
            <path d="M 36 56 C 95 56, 105 90, 180 90 C 255 90, 265 56, 324 56" fill="none" stroke="rgba(17,19,21,0.12)" strokeWidth="1.5" />
            <motion.path
              d="M 36 56 L 324 56"
              fill="none"
              stroke="#0F766E"
              strokeWidth="2"
              strokeDasharray="6 6"
              animate={{ strokeDashoffset: [0, -24] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'linear' }}
            />
            <circle r="3.5" fill="#10B981">
              <animateMotion dur="3s" repeatCount="indefinite" path="M 36 56 C 95 56, 105 22, 180 22 C 255 22, 265 56, 324 56" />
            </circle>
            {[36, 132, 228, 324].map((x, idx) => (
              <g key={x}>
                {idx === frameIndex && (
                  <motion.circle
                    cx={x}
                    cy={56}
                    r={13}
                    fill="none"
                    stroke="#10B981"
                    strokeWidth="1.5"
                    initial={{ scale: 0.7, opacity: 0.85 }}
                    animate={{ scale: 1.5, opacity: 0 }}
                    transition={{ duration: 1.3, repeat: Infinity }}
                  />
                )}
                <circle
                  cx={x}
                  cy={56}
                  r={idx === frameIndex ? 7 : 5}
                  fill={idx <= frameIndex ? '#10B981' : '#FFFFFF'}
                  stroke="#0F766E"
                  strokeWidth="2"
                />
              </g>
            ))}
          </svg>
        </div>
        <div className="grid grid-cols-3 gap-2.5 text-[11.5px]">
          {['Mental Model', 'Architecture SVG', 'Active Recall'].map((item) => (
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
    return (
      <div className="space-y-3 rounded-2xl bg-white border border-[rgba(17,19,21,0.08)] p-4 sm:p-5">
        <div className="flex items-center justify-between text-[11px] font-mono text-[#5A5E66]">
          <span>PLUTO AI · NO-SPOILER HINT MODE</span>
          <span className="text-[#0F766E] font-semibold">DSA V2 GROUNDED</span>
        </div>
        <div className="flex justify-end">
          <div className="rounded-2xl rounded-br-sm bg-[#111315] px-3.5 py-2 text-[12px] text-white">
            Give me a hint for Validate Binary Search Tree
          </div>
        </div>
        <div className="rounded-2xl bg-[#F6F5F1] border border-[rgba(17,19,21,0.08)] p-3.5 space-y-2">
          <p className="text-[12.5px] leading-relaxed text-[#111315]">
            Checking only immediate children isn&apos;t enough—pass strict{' '}
            <code className="rounded bg-white px-1 py-0.5 font-mono text-[11px] text-[#0F766E]">(minBound, maxBound)</code>{' '}
            intervals down recursively so every descendant stays valid.
          </p>
          <div className="flex items-center gap-2 text-[11px] font-medium text-[#0F766E]">
            <Sparkles className="w-3 h-3" />
            <span>Cited: DSA V2 · Trees &amp; BSTs</span>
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
                <div className="h-full sd-gradient-bg rounded-full" style={{ width: proj.pct }} />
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
  const [autoPlay, setAutoPlay] = useState(true);
  const [targetRole, setTargetRole] = useState('Backend Engineer');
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
    }, 4000);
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
            <span className="relative inline-flex items-center px-3.5 py-0.5 rounded-2xl bg-white/90 border border-[rgba(17,19,21,0.08)] shadow-[0_12px_30px_-14px_rgba(15,118,110,0.28)] align-baseline">
              <AnimatePresence mode="wait">
                <motion.span
                  key={active.keyword}
                  initial={{ opacity: 0, y: 14, filter: 'blur(6px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, y: -14, filter: 'blur(6px)' }}
                  transition={{ duration: 0.52, ease: CINEMATIC_EASE }}
                  className="sd-serif-italic sd-gradient-text font-normal"
                >
                  {active.keyword}
                </motion.span>
              </AnimatePresence>
            </span>
          </h1>

          <p className="mt-4 text-[16px] sm:text-[17.5px] leading-[1.55] text-[#5A5E66] max-w-2xl mx-auto">
            Structured DSA &amp; CS concepts, Pluto AI guidance, milestone builds, and calibrated resumes—in one flow.
          </p>

          {/* Target Role Quick-Start Bar */}
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-2.5">
            <div className="inline-flex items-center rounded-full border border-[rgba(17,19,21,0.1)] bg-white/95 p-1.5 shadow-[0_10px_28px_-14px_rgba(17,19,21,0.15)]">
              <label htmlFor="hero-role-select" className="sr-only">
                Select target engineering role
              </label>
              <select
                id="hero-role-select"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                className="bg-transparent pl-3.5 pr-2 py-1.5 text-[13px] font-medium text-[#111315] focus:outline-none cursor-pointer"
              >
                <option value="Backend Engineer">Backend Engineer</option>
                <option value="Full Stack Developer">Full Stack Developer</option>
                <option value="Frontend Engineer">Frontend Engineer</option>
                <option value="DevOps Engineer">DevOps Engineer</option>
              </select>
              <Link
                to={`/signup?role=${encodeURIComponent(targetRole)}`}
                className="sd-gradient-bg sd-shimmer-btn inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-full text-[13px] font-medium text-white shadow-[0_10px_24px_-8px_rgba(15,118,110,0.55)] hover:opacity-95 transition-opacity whitespace-nowrap"
              >
                <span>Enter the Studio</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </motion.div>

        {/* Elevated Studio Mini-Dashboard Window — Positioned Above the Fold */}
        <motion.div
          ref={windowRef}
          style={{ y: windowY, scale: windowScale }}
          initial={{ opacity: 0, y: 28, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.95, delay: 0.16, ease: CINEMATIC_EASE }}
          className="mt-8 sm:mt-10 sd-glass-panel rounded-[26px] overflow-hidden text-left"
        >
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
              <AnimatePresence mode="wait">
                <motion.div
                  key={active.id}
                  initial={{ opacity: 0, x: 18, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, x: -14, filter: 'blur(4px)' }}
                  transition={{ duration: 0.48, ease: CINEMATIC_EASE }}
                >
                  <StageWorkspacePane frameId={active.id} frameIndex={frameIndex} />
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
