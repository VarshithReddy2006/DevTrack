import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useInRouterContext } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Shield,
  Target,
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
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="relative overflow-hidden rounded-[24px] bg-slate-900 text-white shadow-xl"
    >
      {/* Subtle radial gradient background */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-indigo-500/20 via-slate-900 to-slate-900" />
      <div className={`absolute inset-0 bg-gradient-to-bl ${momCfg.glow} via-transparent to-transparent opacity-60`} />

      <div className="relative z-10 p-6 md:p-8 flex flex-col gap-5">
        <div className="flex flex-col xl:flex-row xl:items-center gap-6 xl:gap-8">
          <div className="flex flex-col md:flex-row items-center gap-6 md:gap-8 flex-1 min-w-0">
            {/* Interactive Score Ring */}
            <button
              type="button"
              onClick={() => setBreakdownOpen((prev) => !prev)}
              aria-expanded={breakdownOpen}
              aria-label="Toggle readiness score breakdown"
              className="group relative shrink-0 rounded-full p-1 hover:bg-white/5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
            >
              <svg width={ringSize} height={ringSize} className="-rotate-90">
                <circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={radius}
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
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
                  transition={{ delay: 0.3, duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <motion.span
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.5 }}
                  className="text-3xl font-black bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-300 tabular-nums"
                >
                  {score}
                </motion.span>
              </div>
            </button>

            {/* Info & Interactive Pills */}
            <div className="flex-1 text-center md:text-left min-w-0 w-full">
              <div className="flex flex-wrap items-center gap-2 justify-center md:justify-start mb-1">
                <span className="px-2.5 py-1 text-[9px] font-black uppercase tracking-widest rounded-md bg-indigo-500/20 text-indigo-300 border border-indigo-500/20">
                  Readiness Score
                </span>
                {isStale && (
                  <span className="px-2.5 py-1 text-[9px] font-black uppercase tracking-widest rounded-md bg-amber-500/20 text-amber-400 border border-amber-500/20">
                    Reduced Confidence
                  </span>
                )}
              </div>

              <h2 className="text-xl md:text-2xl font-bold text-white mt-2 mb-3 break-words">
                {dynamicState?.progressionState || 'Discovery & Foundation'}
              </h2>

              {/* Interactive Metric Strip */}
              <div className="flex flex-wrap items-center gap-2.5 justify-center md:justify-start">
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10">
                  <span className={momCfg.color}>{momCfg.icon}</span>
                  <span className="text-xs font-semibold text-slate-200">{momCfg.label}</span>
                </div>

                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10">
                  <Target size={12} className="text-indigo-300" aria-hidden="true" />
                  <span className="text-xs font-semibold text-slate-200 tabular-nums">{matchScore}% Match</span>
                </div>

                <button
                  type="button"
                  onClick={() => setBreakdownOpen((prev) => !prev)}
                  aria-expanded={breakdownOpen}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                >
                  <Shield size={12} className="text-cyan-300" aria-hidden="true" />
                  <span className="text-xs font-semibold text-slate-200 tabular-nums">
                    {confidence}% Confidence
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setBreakdownOpen((prev) => !prev)}
                  aria-expanded={breakdownOpen}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-500/20 border border-indigo-400/30 hover:bg-indigo-500/30 text-xs font-semibold text-indigo-100 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                >
                  <span>Score Breakdown</span>
                  {breakdownOpen ? (
                    <ChevronUp size={13} aria-hidden="true" />
                  ) : (
                    <ChevronDown size={13} aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Right Action Panel: Target Role + Primary Next Best Action CTA */}
          <div className="shrink-0 w-full xl:w-auto xl:max-w-[260px] flex flex-col items-stretch xl:items-end gap-2.5">
            <div className="flex flex-wrap items-center justify-between xl:justify-end gap-2 px-3.5 py-2 rounded-xl bg-white/5 border border-white/10">
              <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400 shrink-0">
                Target Role
              </span>
              <span className="text-xs font-bold text-white text-right break-words">{targetRole}</span>
            </div>

            {inRouter ? (
              <Link
                to={nextCta.to}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
              >
                {ctaContent}
              </Link>
            ) : (
              <a
                href={nextCta.to}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
              >
                {ctaContent}
              </a>
            )}
          </div>
        </div>

        {/* Inline Collapsible Score Breakdown */}
        {breakdownOpen && (
          <div
            data-testid="score-breakdown-panel"
            className="pt-4 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs"
          >
            <div className="rounded-xl bg-white/5 border border-white/10 px-4 py-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                DSA Solve Volume
              </div>
              <div className="text-sm font-black text-white mt-0.5 tabular-nums">
                {dsaTotal} solved
              </div>
              <p className="text-[11px] text-slate-300 mt-1">
                {dsaConsistency}% solve consistency
              </p>
            </div>

            <div className="rounded-xl bg-white/5 border border-white/10 px-4 py-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Role Alignment
              </div>
              <div className="text-sm font-black text-white mt-0.5 tabular-nums">
                {matchScore}% match
              </div>
              <p className="text-[11px] text-slate-300 mt-1">
                Target: {targetRole}
              </p>
            </div>

            <div className="rounded-xl bg-white/5 border border-white/10 px-4 py-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Radar Axis Coverage
              </div>
              <div className="text-sm font-black text-white mt-0.5 tabular-nums">
                {radarCoverage !== undefined ? `${radarCoverage}/5 axes active` : '5-axis model'}
              </div>
              <p className="text-[11px] text-slate-300 mt-1">
                Combines DSA, Architecture, Core CS &amp; Behavioral
              </p>
            </div>

            <div className="rounded-xl bg-white/5 border border-white/10 px-4 py-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Signal Confidence ({confidence}%)
              </div>
              <p className="text-[11px] text-slate-200 mt-1 leading-relaxed">
                {confidenceExplanation}
              </p>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
};
