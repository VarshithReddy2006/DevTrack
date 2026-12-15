import React from 'react';
import { Link } from 'react-router-dom';
import { useSessionState } from '../state/useSessionState';
import { AlertTriangle, ArrowRight, BarChart3, Brain, FileEdit, Shield, Target } from 'lucide-react';
import { motion } from 'framer-motion';

const fadeUp = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } };

function normalizePercent(value: unknown, fallback = 85): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  const pct = value <= 1 && value > 0 ? value * 100 : value;
  return Math.min(100, Math.max(0, Math.round(pct)));
}

const Card = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => (
  <motion.div
    variants={fadeUp}
    className={`bg-white dark:bg-[#14191F] rounded-2xl border border-[rgba(17,19,21,0.08)] dark:border-white/10 shadow-[0_2px_12px_rgba(0,0,0,0.02)] p-6 ${className}`}
  >
    {children}
  </motion.div>
);

export const OverviewSection: React.FC = () => {
  const { currentSession } = useSessionState();
  const report = currentSession?.reportData;

  if (!report) return null;

  const atsScore = report.atsAnalysis?.atsScore ?? 0;
  const recommendations = report.recommendations || [];
  const exec = report.executiveSummary;
  const credibility = report.credibilityAnalysis;
  const confidence = report.confidenceReport;
  const diagnostics = currentSession?.parsedContent?.parsingDiagnostics;

  const potentialGain = recommendations.reduce((sum: number, rec: any) => {
    return sum + (rec.impact?.scoreImprovement ?? rec.atsImpact ?? 0);
  }, 0);

  const credScore = credibility?.overallScore ?? 0;
  const recruiterTrust = exec?.recruiterTrustLevel || 'Moderate';

  const interviewProbability = Math.min(
    100,
    Math.round((atsScore * 0.4) + (credScore * 0.3) + ((exec?.operationalReadiness ?? 60) * 0.3)),
  );

  const parsingConfidence = diagnostics?.confidence !== undefined
    ? normalizePercent(diagnostics.confidence, 85)
    : normalizePercent(confidence?.parsingConfidence, 85);

  const quickSummary = exec?.narrative
    || report.finalVerdict
    || `Your resume scored ${atsScore}/100 on ATS survivability.${potentialGain > 0 ? ` Up to +${potentialGain} points of improvement are available.` : ''}`;

  const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } };

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="flex flex-col gap-5">
      {/* Row 1: Recruiter Readiness + Interview Probability + Analysis Confidence */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <p className="text-section-label mb-3">Recruiter Readiness</p>
          <div className="flex items-end gap-2">
            <span className={`text-2xl font-bold leading-none ${credScore >= 80 ? 'text-[#0F766E]' : credScore >= 50 ? 'text-[#B45309]' : 'text-[#BE123C]'}`}>
              {credScore}
            </span>
            <span className="text-[11px] font-semibold text-dt-textMuted mb-0.5">/ 100</span>
          </div>
          <p className="text-[12px] text-dt-textMuted font-medium mt-2 capitalize flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-dt-textMuted" /> {recruiterTrust} trust
          </p>
        </Card>

        <Card>
          <p className="text-section-label mb-3">Interview Probability</p>
          <div className="flex items-end gap-2">
            <span className={`text-2xl font-bold leading-none ${interviewProbability >= 75 ? 'text-[#0F766E]' : interviewProbability >= 50 ? 'text-[#B45309]' : 'text-[#BE123C]'}`}>
              {interviewProbability}%
            </span>
          </div>
          <p className="text-[12px] text-dt-textMuted font-medium mt-2 flex items-center gap-1.5">
            <BarChart3 className="w-3.5 h-3.5 text-dt-textMuted" />
            {interviewProbability >= 75 ? 'Likely to pass screening' : interviewProbability >= 50 ? 'May need improvements' : 'Needs targeted revisions'}
          </p>
        </Card>

        <Card>
          <p className="text-section-label mb-3">Analysis Confidence</p>
          <div className="flex items-end gap-2">
            <span className={`text-2xl font-bold leading-none ${parsingConfidence >= 80 ? 'text-[#0F766E]' : 'text-[#B45309]'}`}>
              {parsingConfidence}%
            </span>
          </div>
          <p className="text-[12px] text-dt-textMuted font-medium mt-2 flex items-center gap-1.5">
            <Brain className="w-3.5 h-3.5 text-dt-textMuted" />
            {parsingConfidence >= 80 ? 'High extraction accuracy' : 'Moderate — some data gaps'}
          </p>
        </Card>
      </div>

      {/* Row 2: Executive Assessment */}
      <Card>
        <p className="text-section-label mb-3">Executive Assessment</p>
        <div className="p-4 rounded-xl bg-[#F6F5F1] dark:bg-[#1B222A] border border-[rgba(17,19,21,0.06)] dark:border-white/10">
          <p className="text-[14px] text-dt-text leading-relaxed font-medium">
            {quickSummary}
          </p>
        </div>
      </Card>

      {/* Row 2.5: Missing Skills Snapshot */}
      {(() => {
        const gapAnalysis = report.roleGapAnalysis;
        const targetProfile = gapAnalysis?.roles?.find(
          (r) => r.role === (gapAnalysis.selectedTargetRole || gapAnalysis.detectedBestRole),
        ) ?? gapAnalysis?.roles?.[0];
        const criticalMissing = targetProfile?.missingSkills?.critical ?? [];
        const recommendedMissing = targetProfile?.missingSkills?.recommended ?? [];
        const combinedMissing = [...criticalMissing, ...recommendedMissing].slice(0, 8);
        if (!targetProfile || combinedMissing.length === 0) return null;

        return (
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <p className="text-section-label">Missing Skills in Your Resume</p>
                <p className="text-xs text-dt-textSecondary mt-0.5">
                  Top gaps for <strong className="text-dt-text">{targetProfile.role}</strong> ({targetProfile.matchScore}% match)
                </p>
              </div>
              <Link
                to="?tab=missing-skills"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] dark:text-[#34D399] hover:underline"
              >
                <span>View all gaps</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="flex flex-wrap gap-2">
              {combinedMissing.map((item) => {
                const isCritical = criticalMissing.some((c) => c.skill === item.skill);
                return (
                  <span
                    key={item.skill}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                      isCritical
                        ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/25 dark:bg-rose-950/30 dark:text-rose-300'
                        : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/25 dark:bg-amber-950/30 dark:text-amber-300'
                    }`}
                  >
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                    {item.skill}
                  </span>
                );
              })}
            </div>
          </Card>
        );
      })()}

      {/* Row 3: Next Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link
          to="/resume/editor"
          className="group rounded-2xl bg-white dark:bg-[#14191F] border border-[rgba(17,19,21,0.08)] dark:border-white/10 p-5 flex items-center justify-between gap-4 hover:border-[#0F766E]/40 transition-colors"
        >
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#ECFDF5] dark:bg-[#10B981]/15 text-[#0F766E] dark:text-[#34D399] flex items-center justify-center shrink-0">
              <FileEdit className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[13.5px] font-semibold text-dt-text">Open Live Bullet Editor</p>
              <p className="text-[12px] text-dt-textMuted mt-0.5">Rewrite weak bullets, track revisions, and compile PDF.</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-dt-textMuted group-hover:text-[#0F766E] shrink-0 transition-colors" />
        </Link>

        <Link
          to="/resume/targets"
          className="group rounded-2xl bg-white dark:bg-[#14191F] border border-[rgba(17,19,21,0.08)] dark:border-white/10 p-5 flex items-center justify-between gap-4 hover:border-[#0F766E]/40 transition-colors"
        >
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#ECFDF5] dark:bg-[#10B981]/15 text-[#0F766E] dark:text-[#34D399] flex items-center justify-center shrink-0">
              <Target className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[13.5px] font-semibold text-dt-text">Match Against a Job Description</p>
              <p className="text-[12px] text-dt-textMuted mt-0.5">Paste a target JD to score stack fit and missing skills.</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-dt-textMuted group-hover:text-[#0F766E] shrink-0 transition-colors" />
        </Link>
      </div>
    </motion.div>
  );
};
