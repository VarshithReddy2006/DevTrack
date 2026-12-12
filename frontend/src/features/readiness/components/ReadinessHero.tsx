import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useInRouterContext } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  TrendingDown,
  TrendingUp,
  Minus,
} from 'lucide-react';
import type { ReadinessSnapshot } from '../../../services/readinessService';
import type { PlacementRadarReport } from '../placementRadar';

interface Props {
  data: ReadinessSnapshot;
  radar?: PlacementRadarReport | null;
}

function resolveNextAction(
  data: ReadinessSnapshot,
  radar?: PlacementRadarReport | null
): { label: string; to: string; hint?: string } {
  const topAction = data.nextBestActions?.[0];
  if (topAction) {
    const fallbackByCategory: Record<string, string> = {
      dsa: '/readiness/dsa',
      project: '/projects',
      core: '/readiness/concepts',
    };
    const to =
      topAction.actionUrl && topAction.actionUrl.startsWith('/')
        ? topAction.actionUrl
        : fallbackByCategory[topAction.category] || '/readiness/dsa';
    return {
      label: topAction.title,
      to,
      hint: topAction.why || topAction.description,
    };
  }

  if (radar?.axes?.length) {
    const weakest = [...radar.axes].sort(
      (a, b) => (a.score ?? -1) - (b.score ?? -1)
    )[0];
    if (weakest) {
      if (weakest.key === 'architecture') {
        return { label: 'Start System Design', to: '/readiness/concepts/system-design' };
      }
      if (weakest.key === 'coreCs') {
        return { label: 'Practice Core CS', to: '/readiness/concepts' };
      }
      if (weakest.key === 'behavioral') {
        return { label: 'Practice Behavioral', to: '/interview' };
      }
      return { label: `Focus ${weakest.label}`, to: '/readiness/dsa' };
    }
  }

  return { label: 'Open Concept Flow', to: '/readiness/concepts' };
}

export const ReadinessHero: React.FC<Props> = ({ data, radar }) => {
  const [breakdownOpen, setBreakdownOpen] = useState(false);
  const inRouter = useInRouterContext();
  const { dynamicState, rawMetrics } = data;
  const isStale = rawMetrics?.core?.isDegraded || false;
  const score = dynamicState?.overallScore || 0;
  const momentum = dynamicState?.momentumTrend || 'stagnating';
  const confidence = dynamicState?.confidence || 0;
  const matchScore = dynamicState?.roleAlignment?.matchScore || 0;
  const targetRole = dynamicState?.roleAlignment?.role || 'Software Engineer';

  const dsaTotal = rawMetrics?.dsa?.totalSolved ?? rawMetrics?.dsa?.totalSolves ?? 0;
  const dsaConsistency =
    rawMetrics?.dsa?.consistencyScore ?? rawMetrics?.dsa?.solveConsistency ?? 0;
  const radarCoverage = radar?.coverage;
  const nextCta = resolveNextAction(data, radar);

  const getMomentumConfig = () => {
    switch (momentum) {
      case 'improving':
        return { icon: <TrendingUp size={16} />, label: 'Accelerating', color: 'text-emerald-300', glow: 'from-emerald-500/20' };
      case 'declining':
        return { icon: <TrendingDown size={16} />, label: 'Declining', color: 'text-rose-300', glow: 'from-rose-500/20' };
      default:
        return { icon: <Minus size={16} />, label: 'Steady', color: 'text-amber-300', glow: 'from-amber-500/20' };
    }
  };

  const momCfg = getMomentumConfig();

  // Score ring geometry
  const ringSize = 100;
  const strokeWidth = 6;
  const radius = (ringSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const scoreColor = score >= 70 ? '#10B981' : score >= 40 ? '#F59E0B' : '#EF4444';

  const confidenceExplanation =
    confidence >= 70
      ? 'High telemetry freshness across connected coding platforms and concept tracks.'
      : 'Lower confidence reflects missing recent activity, unreviewed flashcards, or uncovered CS/architecture axes.';

  const ctaContent = (
    <>
      <span className="truncate max-w-[200px]">{nextCta.label}</span>
      <ArrowRight size={14} className="shrink-0" aria-hidden="true" />
    </>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="relative overflow-hidden rounded-3xl border border-[rgba(17,19,21,0.08)] bg-white text-slate-900 shadow-xs dark:border-white/10 dark:bg-[#13181E] dark:text-white"
    >
      {/* Subtle Studio Daylight emerald wash */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#0F766E]/[0.05] via-transparent to-transparent dark:from-emerald-500/10" />

      <div className="relative z-10 flex flex-col gap-5 p-6 md:p-7">
        <div className="flex flex-col gap-6 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex min-w-0 flex-1 flex-col items-center gap-5 md:flex-row md:gap-7">
            {/* Interactive Score Ring */}
            <button
              type="button"
              onClick={() => setBreakdownOpen((prev) => !prev)}
              aria-expanded={breakdownOpen}
              aria-label="Toggle readiness score breakdown"
              className="group relative shrink-0 rounded-full p-1 transition-colors hover:bg-slate-100/80 dark:hover:bg-white/5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            >
              <svg width={ringSize} height={ringSize} className="-rotate-90">
                <circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  className="text-slate-200/80 dark:text-white/10"
                  strokeWidth={strokeWidth}
                />
                <motion.circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={radius}
                  fill="none"
                  stroke={scoreColor}
                  strokeWidth={strokeWidth}
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  initial={{ strokeDashoffset: circumference }}
                  animate={{ strokeDashoffset: offset }}
                  transition={{ delay: 0.2, duration: 1, ease: [0.16, 1, 0.3, 1] }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <motion.span
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.3 }}
                  className="text-3xl font-black text-slate-900 dark:text-white tabular-nums"
                >
                  {score}
                </motion.span>
              </div>
            </button>

            {/* Clean Stage & Role Info */}
            <div className="min-w-0 flex-1 text-center md:text-left">
              <div className="mb-1.5 flex flex-wrap items-center justify-center gap-2 md:justify-start">
                <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#0F766E] dark:bg-emerald-500/15 dark:text-emerald-300">
                  Readiness Score
                </span>
                <span className="rounded-full border border-slate-200/80 bg-[#FAF9F6] px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300">
                  Target: {targetRole}
                </span>
              </div>

              <h2 className="text-xl font-bold tracking-tight text-slate-950 md:text-2xl dark:text-white break-words">
                {dynamicState?.progressionState || 'Discovery & Foundation'}
              </h2>

              <div className="mt-3 flex flex-wrap items-center justify-center gap-2 md:justify-start">
                <button
                  type="button"
                  onClick={() => setBreakdownOpen((prev) => !prev)}
                  aria-expanded={breakdownOpen}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-[#FAF9F6] px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-teal-400 hover:text-teal-800 cursor-pointer dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                >
                  <span>Score Breakdown</span>
                  {breakdownOpen ? (
                    <ChevronUp size={13} aria-hidden="true" />
                  ) : (
                    <ChevronDown size={13} aria-hidden="true" />
                  )}
                </button>
                {isStale && (
                  <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                    Sync platforms to refresh telemetry
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right Action Panel */}
          <div className="flex w-full shrink-0 flex-col items-stretch gap-2 xl:w-auto xl:items-end">
            {inRouter ? (
              <Link
                to={nextCta.to}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0D3532] px-5 py-3 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#0F766E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:bg-teal-600 dark:hover:bg-teal-500"
              >
                {ctaContent}
              </Link>
            ) : (
              <a
                href={nextCta.to}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0D3532] px-5 py-3 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#0F766E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:bg-teal-600 dark:hover:bg-teal-500"
              >
                {ctaContent}
              </a>
            )}
            <span className="text-center text-[11px] text-slate-500 xl:text-right dark:text-slate-400">
              Recommended next step · {momCfg.label}
            </span>
          </div>
        </div>

        {/* Inline Collapsible Score Breakdown */}
        {breakdownOpen && (
          <div
            data-testid="score-breakdown-panel"
            className="grid grid-cols-1 gap-3 border-t border-slate-200/80 pt-4 text-xs sm:grid-cols-2 lg:grid-cols-4 dark:border-white/10"
          >
            <div className="rounded-xl border border-slate-200/70 bg-[#FAF9F6] px-4 py-3 dark:border-white/10 dark:bg-white/[0.04]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                DSA Solve Volume
              </div>
              <div className="mt-0.5 text-sm font-black text-slate-900 dark:text-white tabular-nums">
                {dsaTotal} solved
              </div>
              <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                {dsaConsistency}% solve consistency
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/70 bg-[#FAF9F6] px-4 py-3 dark:border-white/10 dark:bg-white/[0.04]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Role Alignment
              </div>
              <div className="mt-0.5 text-sm font-black text-slate-900 dark:text-white tabular-nums">
                {matchScore}% match
              </div>
              <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                Target: {targetRole}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/70 bg-[#FAF9F6] px-4 py-3 dark:border-white/10 dark:bg-white/[0.04]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Radar Axis Coverage
              </div>
              <div className="mt-0.5 text-sm font-black text-slate-900 dark:text-white tabular-nums">
                {radarCoverage !== undefined ? `${radarCoverage}/5 axes active` : '5-axis model'}
              </div>
              <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                Combines DSA, Architecture, Core CS &amp; Behavioral
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/70 bg-[#FAF9F6] px-4 py-3 dark:border-white/10 dark:bg-white/[0.04]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Signal Confidence ({confidence}%)
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                {confidenceExplanation}
              </p>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
};
