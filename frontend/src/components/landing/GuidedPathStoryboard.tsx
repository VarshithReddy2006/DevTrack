import React, { useEffect, useRef, useState } from 'react';
import { motion, useScroll, useSpring, useTransform } from 'framer-motion';
import { Check, CheckCircle2, MousePointer2 } from 'lucide-react';

function handleSpotlightMove(e: React.MouseEvent<HTMLDivElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
}

const FrameVisualLearn: React.FC = () => {
  const [aligned, setAligned] = useState(true);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setAligned((prev) => !prev);
    }, 2800);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <div
      onMouseMove={handleSpotlightMove}
      className="relative sd-glass-panel sd-spotlight-card rounded-[24px] p-6 sm:p-8 overflow-hidden bg-white/95"
    >
      <div className="relative flex flex-col items-center justify-center gap-6 py-2">
        <div className="flex items-center justify-center gap-2 sm:gap-3 w-full">
          {['Mental Model', 'Diagram', 'Recall'].map((node, idx) => (
            <React.Fragment key={node}>
              <motion.div
                animate={
                  aligned
                    ? { x: 0, y: 0, rotate: 0, scale: 1 }
                    : {
                        x: idx === 0 ? -10 : idx === 2 ? 10 : 0,
                        y: idx === 1 ? -7 : 6,
                        rotate: idx === 0 ? -5 : idx === 2 ? 5 : -2,
                        scale: 0.96,
                      }
                }
                transition={{ type: 'spring', stiffness: 200, damping: 20 }}
                className={`px-3.5 py-2.5 rounded-xl border text-[12.5px] font-semibold tracking-tight transition-colors ${
                  idx === 1 || aligned
                    ? 'border-[#0F766E]/45 bg-[rgba(15,118,110,0.08)] text-[#0F766E]'
                    : 'border-[rgba(17,19,21,0.14)] bg-white text-[#111315]'
                }`}
              >
                {node}
              </motion.div>
              {idx < 2 && (
                <motion.span
                  animate={{ scaleX: aligned ? 1 : 0.45, opacity: aligned ? 1 : 0.35 }}
                  transition={{ duration: 0.4 }}
                  className="h-[2px] w-5 sm:w-8 sd-gradient-bg rounded-full shrink-0"
                  aria-hidden="true"
                />
              )}
            </React.Fragment>
          ))}
        </div>

        <motion.div
          animate={{ scale: aligned ? [1, 1.05, 1] : 0.96 }}
          transition={{ duration: 0.5 }}
          className="relative inline-flex items-center gap-2 px-5 py-2 rounded-full sd-gradient-bg text-white text-[13px] font-medium shadow-[0_10px_24px_-8px_rgba(15,118,110,0.62)]"
        >
          {aligned && (
            <motion.span
              initial={{ scale: 0.8, opacity: 0.7 }}
              animate={{ scale: 1.55, opacity: 0 }}
              transition={{ duration: 1.2, repeat: Infinity }}
              aria-hidden="true"
              className="absolute inset-0 rounded-full border border-[#10B981]"
            />
          )}
          <Check className="w-3.5 h-3.5" />
          <span>Done</span>
          <MousePointer2 className="w-3.5 h-3.5 fill-white ml-0.5" aria-hidden="true" />
        </motion.div>
      </div>
    </div>
  );
};

const FrameVisualFocus: React.FC = () => (
  <div
    onMouseMove={handleSpotlightMove}
    className="sd-glass-panel sd-spotlight-card rounded-[24px] p-6 sm:p-8 bg-white/95 flex flex-col items-center gap-5"
  >
    <div className="relative w-32 h-32 flex items-center justify-center">
      <motion.div
        aria-hidden="true"
        animate={{ scale: [0.95, 1.08, 0.95], opacity: [0.22, 0.42, 0.22] }}
        transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute inset-2 rounded-full bg-[#10B981]/20 blur-md"
      />
      <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90" aria-hidden="true">
        <circle cx="60" cy="60" r="50" fill="none" stroke="rgba(17,19,21,0.08)" strokeWidth="7" />
        <motion.circle
          cx="60"
          cy="60"
          r="50"
          fill="none"
          stroke="url(#path-focus-grad)"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray="314"
          animate={{ strokeDashoffset: [210, 62, 210] }}
          transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
        />
        <defs>
          <linearGradient id="path-focus-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0F766E" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>
        </defs>
      </svg>
      <span className="relative font-mono text-2xl font-semibold tracking-tight text-[#111315]">
        42:15
      </span>
    </div>

    <div className="flex items-center gap-4">
      <div className="flex items-end gap-1 h-8" aria-hidden="true">
        {[42, 85, 58, 96, 68, 90, 50, 76, 62, 88].map((h, i) => (
          <motion.span
            key={i}
            animate={{ scaleY: [0.35, 1, 0.45] }}
            transition={{ duration: 1.1 + (i % 3) * 0.25, repeat: Infinity, delay: i * 0.09, ease: 'easeInOut' }}
            className="w-1.5 rounded-full sd-gradient-bg origin-bottom"
            style={{ height: `${h}%` }}
          />
        ))}
      </div>
      <span className="text-[12.5px] font-medium text-[#5A5E66]">Brown Noise</span>
    </div>

    <div className="w-full max-w-xs rounded-xl bg-[#F6F5F1] border border-[rgba(17,19,21,0.08)] px-4 py-2.5 flex items-center gap-2.5 text-[13px] font-medium text-[#111315]">
      <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0" />
      <span>Draft socket pooler spec</span>
    </div>
  </div>
);

const FrameVisualShip: React.FC = () => {
  const [activeGate, setActiveGate] = useState(2);

  useEffect(() => {
    const t = window.setInterval(() => {
      setActiveGate((prev) => (prev + 1) % 3);
    }, 1800);
    return () => window.clearInterval(t);
  }, []);

  return (
    <div
      onMouseMove={handleSpotlightMove}
      className="sd-glass-panel sd-spotlight-card rounded-[24px] p-6 sm:p-8 bg-white/95 space-y-5"
    >
      <div className="flex items-center justify-between gap-2">
        {['Spec', 'Core Build', 'Verified'].map((gate, idx) => {
          const lit = idx <= activeGate;
          return (
            <React.Fragment key={gate}>
              <motion.div
                animate={{
                  scale: idx === activeGate ? 1.05 : 1,
                  opacity: lit ? 1 : 0.48,
                }}
                transition={{ duration: 0.3 }}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-[11.5px] font-semibold ${
                  lit
                    ? 'bg-[rgba(15,118,110,0.1)] border-[rgba(15,118,110,0.3)] text-[#0F766E]'
                    : 'bg-[#F6F5F1] border-[rgba(17,19,21,0.08)] text-[#5A5E66]'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{gate}</span>
              </motion.div>
              {idx < 2 && (
                <div className="h-[2px] flex-1 bg-[rgba(17,19,21,0.08)] rounded-full overflow-hidden" aria-hidden="true">
                  <motion.div
                    animate={{ width: idx < activeGate ? '100%' : '20%' }}
                    transition={{ duration: 0.45 }}
                    className="h-full sd-gradient-bg"
                  />
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>

      <div className="rounded-2xl bg-[#F6F5F1] border border-[rgba(17,19,21,0.08)] p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13.5px] font-semibold text-[#111315]">
            Event-Driven Telemetry Gateway
          </span>
          <span className="font-mono text-[11.5px] font-semibold text-[#0F766E]">
            {activeGate === 0 ? '40%' : activeGate === 1 ? '75%' : '100%'}
          </span>
        </div>
        <div className="relative h-2 w-full rounded-full bg-white overflow-hidden">
          <motion.div
            animate={{ width: activeGate === 0 ? '40%' : activeGate === 1 ? '75%' : '100%' }}
            transition={{ duration: 0.65, ease: 'easeOut' }}
            className="h-full sd-gradient-bg rounded-full"
          />
        </div>
      </div>
    </div>
  );
};

const FrameVisualProve: React.FC = () => (
  <div
    onMouseMove={handleSpotlightMove}
    className="sd-glass-panel sd-spotlight-card rounded-[24px] p-6 sm:p-7 bg-white/95 space-y-4"
  >
    <div className="flex flex-col sm:flex-row items-center gap-5">
      {/* Compact 5-Axis Readiness Polygon */}
      <svg viewBox="0 0 180 160" className="w-36 h-32 shrink-0" aria-label="Readiness domain radar">
        <defs>
          <linearGradient id="story-poly-fill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0F766E" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#10B981" stopOpacity="0.18" />
          </linearGradient>
        </defs>
        {[1, 0.65, 0.35].map((scale) => {
          const cx = 90;
          const cy = 82;
          const r = 52 * scale;
          const pts = Array.from({ length: 5 }, (_, idx) => {
            const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / 5;
            return `${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`;
          }).join(' ');
          return (
            <polygon
              key={scale}
              points={pts}
              fill="none"
              stroke="rgba(17,19,21,0.12)"
              strokeWidth="1"
            />
          );
        })}
        <motion.polygon
          initial={{ scale: 0.85, opacity: 0.7 }}
          whileInView={{ scale: 1, opacity: 1 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.6 }}
          points="90,34 134,68 116,118 64,120 48,66"
          fill="url(#story-poly-fill)"
          stroke="#0F766E"
          strokeWidth="2"
          style={{ transformOrigin: '90px 82px' }}
        />
        <text x="90" y="18" textAnchor="middle" fill="#111315" fontSize="9" fontWeight="600">Systems</text>
        <text x="155" y="68" textAnchor="middle" fill="#5A5E66" fontSize="9">LLD</text>
        <text x="134" y="144" textAnchor="middle" fill="#5A5E66" fontSize="9">Concurrency</text>
        <text x="46" y="144" textAnchor="middle" fill="#5A5E66" fontSize="9">Database</text>
        <text x="24" y="68" textAnchor="middle" fill="#5A5E66" fontSize="9">Network</text>
      </svg>

      <div className="flex-1 w-full space-y-2.5">
        <div className="flex flex-wrap gap-1.5">
          {['Systems', 'LLD', 'Concurrency', 'Database', 'Networking'].map((domain) => (
            <span
              key={domain}
              className="px-2 py-0.5 rounded-full bg-[#F6F5F1] border border-[rgba(17,19,21,0.08)] text-[11px] font-medium text-[#111315]"
            >
              {domain}
            </span>
          ))}
        </div>
        <div className="rounded-xl bg-[#F6F5F1] border border-[rgba(17,19,21,0.06)] px-3 py-2 text-[11.5px] text-[#5A5E66] line-through">
          Built a distributed lock service in Go
        </div>
      </div>
    </div>

    <motion.div
      animate={{ borderColor: ['rgba(15,118,110,0.22)', 'rgba(16,185,129,0.58)', 'rgba(15,118,110,0.22)'] }}
      transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
      className="rounded-xl bg-[rgba(15,118,110,0.08)] border px-4 py-3 text-[12.5px] font-medium text-[#111315] leading-relaxed"
    >
      “Architected a lease-based lock coordinator bounding tail write contention under replica partitions.”
    </motion.div>
  </div>
);

interface StoryFrame {
  step: string;
  title: string;
  description: string;
  textOnLeft: boolean;
  visual: React.ReactNode;
}

const STORY_FRAMES: StoryFrame[] = [
  {
    step: '01',
    title: 'Learn cleanly.',
    description: 'Follow linear System Design & Core CS paths with diagrams—no scattered tabs.',
    textOnLeft: true,
    visual: <FrameVisualLearn />,
  },
  {
    step: '02',
    title: 'Focus deeply.',
    description: 'Protect 50-minute coding and design sprints with calm ambient sound.',
    textOnLeft: false,
    visual: <FrameVisualFocus />,
  },
  {
    step: '03',
    title: 'Ship proof.',
    description: 'Break projects into clear milestones that become verifiable portfolio work.',
    textOnLeft: true,
    visual: <FrameVisualShip />,
  },
  {
    step: '04',
    title: 'Stand out ready.',
    description: 'Turn finished code and domain scores into ATS-verified resume bullets.',
    textOnLeft: false,
    visual: <FrameVisualProve />,
  },
];

export const GuidedPathStoryboard: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start 70%', 'end 75%'],
  });
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 160, damping: 24 });
  const travelerTop = useTransform(smoothProgress, [0, 1], ['0%', '96%']);

  return (
    <section id="path" ref={containerRef} className="py-20 sm:py-28 relative">
      <div className="mx-auto max-w-6xl px-6">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.5 }}
          className="text-center max-w-xl mx-auto mb-16 sm:mb-24 space-y-3"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#0F766E]">
            THE FOUR-STEP PATH
          </p>
          <h2 className="text-3xl sm:text-[2.6rem] font-semibold tracking-[-0.025em] text-[#111315]">
            Built to move you{' '}
            <span className="sd-serif-italic sd-gradient-text font-normal">forward cleanly.</span>
          </h2>
        </motion.div>

        {/* Continuous Vertical Traveler Track inside Dedicated Center Corridor */}
        <div className="relative">
          <div
            aria-hidden="true"
            className="hidden md:block absolute left-1/2 -translate-x-1/2 top-6 bottom-6 w-[2px] bg-[rgba(17,19,21,0.08)]"
          >
            <motion.div
              style={{ scaleY: smoothProgress, transformOrigin: 'top' }}
              className="w-full h-full sd-gradient-bg"
            />
            <motion.div
              style={{ top: travelerTop }}
              className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2"
            >
              <span className="animate-ping absolute inline-flex h-6 w-6 -inset-1 rounded-full bg-[#10B981] opacity-40" />
              <span className="relative block w-4 h-4 rounded-full bg-[#10B981] shadow-[0_0_0_5px_rgba(16,185,129,0.22)]" />
            </motion.div>
          </div>

          {/* 4 Alternating Rows — Symmetric 3-Track Corridor [Left 1fr | 88px Spine | Right 1fr] */}
          <div className="space-y-16 sm:space-y-24">
            {STORY_FRAMES.map((frame) => {
              const textBlock = (
                <motion.div
                  initial={{ opacity: 0, x: frame.textOnLeft ? -20 : 20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, amount: 0.35 }}
                  transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-3"
                >
                  <span className="inline-block px-2.5 py-0.5 rounded-md border border-[rgba(15,118,110,0.28)] bg-white font-mono text-[11.5px] font-semibold text-[#0F766E]">
                    {frame.step}
                  </span>
                  <h3 className="text-2xl sm:text-[2rem] font-semibold tracking-tight text-[#111315]">
                    {frame.title}
                  </h3>
                  <p className="text-[15.5px] leading-relaxed text-[#5A5E66]">
                    {frame.description}
                  </p>
                </motion.div>
              );

              const visualBlock = (
                <motion.div
                  initial={{ opacity: 0, x: frame.textOnLeft ? 20 : -20, scale: 0.97 }}
                  whileInView={{ opacity: 1, x: 0, scale: 1 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ duration: 0.55, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
                  whileHover={{ y: -4 }}
                >
                  {frame.visual}
                </motion.div>
              );

              return (
                <div
                  key={frame.step}
                  className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_88px_minmax(0,1fr)] gap-6 md:gap-0 items-center"
                >
                  {/* Left Column */}
                  <div className="md:pr-4">
                    {frame.textOnLeft ? textBlock : visualBlock}
                  </div>

                  {/* Clean Center Waypoint Corridor (Zero Card Overlap) */}
                  <div className="hidden md:flex items-center justify-center relative" aria-hidden="true">
                    <span className="w-3.5 h-3.5 rounded-full bg-[#F6F5F1] border-2 border-[#0F766E] z-10" />
                  </div>

                  {/* Right Column */}
                  <div className="md:pl-4">
                    {frame.textOnLeft ? visualBlock : textBlock}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

export default GuidedPathStoryboard;
