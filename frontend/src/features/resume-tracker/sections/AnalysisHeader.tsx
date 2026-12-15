import React, { useState } from 'react';
import { useSessionState } from '../state/useSessionState';
import { CheckCircle2, AlertTriangle, XCircle, TrendingUp, Zap, Download, Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { downloadDossierPdf } from '../../../services/resumeExportService';
import { useUIStore } from '../../../store/uiStore';

interface AnalysisHeaderProps {
  onOpenDiagnostics: () => void;
}

export const AnalysisHeader: React.FC<AnalysisHeaderProps> = ({ onOpenDiagnostics }) => {
  const { currentSession } = useSessionState();
  const addToast = useUIStore((s) => s.addToast);
  const [exporting, setExporting] = useState(false);
  const report = currentSession?.reportData;
  const exec = report?.executiveSummary;
  const ats = report?.atsAnalysis;
  const recommendations = report?.recommendations || [];

  const handleExportDossier = async () => {
    if (!currentSession?.sessionId || exporting) return;
    setExporting(true);
    try {
      await downloadDossierPdf(currentSession.sessionId);
      addToast({ type: 'success', title: 'PDF Downloaded', message: 'Your analysis dossier PDF has been downloaded.' });
    } catch {
      addToast({ type: 'error', title: 'Export Unavailable', message: 'Could not generate PDF right now (requires backend PDF renderer).' });
    } finally {
      setExporting(false);
    }
  };

  if (!report || !exec || !ats) {
    // Minimal header when report data isn't available yet
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="w-full bg-white dark:bg-[#14191F] rounded-[28px] border border-[rgba(17,19,21,0.08)] dark:border-white/10 shadow-[0_18px_46px_-28px_rgba(17,19,21,0.18)] p-6 lg:p-8"
      >
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl lg:text-2xl font-bold tracking-tight text-dt-text leading-tight">
              Resume Analysis
            </h1>
            <p className="text-[13px] text-dt-textSecondary font-medium mt-1">
              {currentSession?.fileInfo.fileName || 'Processing...'}
            </p>
          </div>
          <button
            onClick={onOpenDiagnostics}
            className="text-[11px] font-semibold text-dt-textMuted hover:text-dt-primary transition-colors uppercase tracking-wider"
          >
            View Diagnostics
          </button>
        </div>
      </motion.div>
    );
  }

  const atsScore = ats.atsScore ?? 0;

  // Compute potential score from recommendations
  const potentialGain = recommendations.reduce((sum: number, rec: any) => {
    const gain = rec.impact?.scoreImprovement ?? rec.atsImpact ?? 0;
    return sum + gain;
  }, 0);
  const potentialScore = Math.min(100, atsScore + potentialGain);

  // Top opportunity
  const topRec = recommendations[0];
  const topGain = topRec?.impact?.scoreImprovement ?? topRec?.atsImpact ?? 0;

  // Resume health indicators
  const hasFormattingIssues = (ats.parserWarnings?.length ?? 0) > 0;
  const hasKeywordGaps = recommendations.some((r: any) => r.category === 'ats' || r.category === 'role_alignment');
  const credScore = report.credibilityAnalysis?.overallScore ?? 0;
  const recruiterReady = credScore >= 70;
  const structureOk = (report.confidenceReport?.parsedSections?.length ?? Object.keys(currentSession?.parsedContent?.sections || {}).length ?? 0) >= 3;

  const healthItems = [
    { label: 'ATS Ready', ok: atsScore >= 60, warn: atsScore >= 40 && atsScore < 60 },
    { label: 'Recruiter Ready', ok: recruiterReady, warn: credScore >= 50 && credScore < 70 },
    { label: 'Formatting', ok: !hasFormattingIssues, warn: false },
    { label: 'Keyword Coverage', ok: !hasKeywordGaps, warn: hasKeywordGaps },
    { label: 'Structure', ok: structureOk, warn: false },
  ];

  const getHealthIcon = (item: { ok: boolean; warn: boolean }) => {
    if (item.ok) return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />;
    if (item.warn) return <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />;
    return <XCircle className="w-3.5 h-3.5 text-rose-400" />;
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-emerald-600';
    if (score >= 60) return 'text-amber-600';
    return 'text-rose-500';
  };

  // SVG circular progress
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - atsScore / 100);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className="w-full bg-white dark:bg-[#14191F] rounded-[28px] border border-[rgba(17,19,21,0.08)] dark:border-white/10 shadow-[0_18px_46px_-28px_rgba(17,19,21,0.18)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_20px_50px_-28px_rgba(0,0,0,0.65)] p-6 lg:p-8"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-5 border-b border-[rgba(17,19,21,0.07)] dark:border-white/10">
        <div>
          <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#0F766E] dark:text-[#34D399]">
            Intelligence Dossier
          </p>
          <h1 className="mt-1 text-xl lg:text-2xl font-bold tracking-tight text-[#111315] dark:text-[#F3F5F7] leading-tight">
            Resume Analysis Complete
          </h1>
          <p className="text-[13px] text-[#5A5E66] dark:text-[#A6B0BD] font-medium mt-0.5">
            {currentSession?.fileInfo.fileName}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void handleExportDossier()}
            disabled={exporting || !currentSession?.sessionId}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#F6F5F1] dark:bg-[#1B222A] border border-[rgba(17,19,21,0.1)] dark:border-white/12 px-3.5 py-2 text-xs font-semibold text-[#111315] dark:text-[#F3F5F7] hover:border-[#0F766E]/40 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            <span>{exporting ? 'Exporting...' : 'Export PDF'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenDiagnostics}
            className="rounded-full border border-[rgba(17,19,21,0.1)] dark:border-white/12 px-3.5 py-2 text-xs font-semibold text-[#5A5E66] dark:text-[#A6B0BD] hover:text-[#111315] dark:hover:text-[#F3F5F7] hover:border-[#0F766E]/40 transition-colors cursor-pointer"
          >
            Diagnostics
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

        {/* ATS Score */}
        <div className="flex items-center gap-4 p-4 rounded-2xl bg-[#F6F5F1]/70 dark:bg-[#1B222A] border border-[rgba(17,19,21,0.06)] dark:border-white/10">
          <div className="relative w-[84px] h-[84px] shrink-0">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 88 88">
              <circle cx="44" cy="44" r={radius} stroke="rgba(15,118,110,0.12)" strokeWidth="6" fill="transparent" />
              <motion.circle
                cx="44" cy="44" r={radius}
                stroke="url(#atsGrad)"
                strokeWidth="6"
                fill="transparent"
                strokeLinecap="round"
                strokeDasharray={circumference}
                initial={{ strokeDashoffset: circumference }}
                animate={{ strokeDashoffset: offset }}
                transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
              />
              <defs>
                <linearGradient id="atsGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#0F766E" />
                  <stop offset="100%" stopColor="#10B981" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className={`text-2xl font-bold leading-none ${getScoreColor(atsScore)}`}>{atsScore}</span>
              <span className="text-[9px] font-semibold text-[#5A5E66] dark:text-[#8C98A8] uppercase tracking-wider mt-0.5">/100</span>
            </div>
          </div>
          <div>
            <p className="text-section-label">Current ATS</p>
            <p className="text-[13px] font-semibold text-[#111315] dark:text-[#F3F5F7] mt-1 capitalize">{exec.atsSurvivability} fit</p>
          </div>
        </div>

        {/* Potential Score */}
        <div className="flex flex-col justify-center gap-1.5 p-4 rounded-2xl bg-[#F6F5F1]/70 dark:bg-[#1B222A] border border-[rgba(17,19,21,0.06)] dark:border-white/10">
          <p className="text-section-label">Potential ATS Score</p>
          <div className="flex items-end gap-2">
            <span className="text-2xl font-bold text-[#0F766E] dark:text-[#34D399] leading-none">{potentialScore}</span>
            <span className="text-[11px] font-semibold text-[#5A5E66] dark:text-[#8C98A8] mb-0.5">/100</span>
          </div>
          {potentialGain > 0 ? (
            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <TrendingUp className="w-3 h-3" />
              +{potentialGain} Available
            </span>
          ) : (
            <span className="text-[11px] font-medium text-[#5A5E66] dark:text-[#A6B0BD]">
              Ready for job targeting
            </span>
          )}
        </div>

        {/* Resume Health */}
        <div className="flex flex-col justify-center gap-2 p-4 rounded-2xl bg-[#F6F5F1]/70 dark:bg-[#1B222A] border border-[rgba(17,19,21,0.06)] dark:border-white/10">
          <p className="text-section-label">Resume Health</p>
          <div className="flex flex-col gap-1.5">
            {healthItems.map((item) => (
              <div key={item.label} className="flex items-center gap-2">
                {getHealthIcon(item)}
                <span className="text-[12px] font-medium text-[#5A5E66] dark:text-[#D5DCE4]">{item.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Top Opportunity */}
        {topRec && (
          <div className="flex flex-col justify-center gap-2 p-4 rounded-2xl bg-[#ECFDF5] dark:bg-[#10B981]/14 border border-[#0F766E]/20 dark:border-emerald-400/30">
            <p className="text-section-label text-[#0F766E] dark:text-[#34D399]">Top Opportunity</p>
            <p className="text-[12.5px] font-semibold text-[#111315] dark:text-[#F3F5F7] leading-snug line-clamp-3">
              {topRec.suggestion || topRec.title || 'Improve resume structure'}
            </p>
            {topGain > 0 && (
              <span className="text-[11.5px] font-bold text-[#0F766E] dark:text-[#34D399] flex items-center gap-1">
                <Zap className="w-3 h-3" />
                +{topGain} ATS Points
              </span>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
};
