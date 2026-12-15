import React from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, Check, Loader2, RefreshCw, Sparkles, Upload } from 'lucide-react';
import { useResumeScan } from './useResumeScan';

const SCAN_STAGES = [
  { label: 'Uploading Document', detail: 'Securing file and initializing session' },
  { label: 'Parsing Document Structure', detail: 'Extracting layout, sections, and headings' },
  { label: 'Extracting Engineering Signals', detail: 'Identifying projects, impact, and stack' },
  { label: 'Running ATS Simulation', detail: 'Checking parser survivability and formatting' },
  { label: 'Analyzing Recruiter Readability', detail: 'Measuring clarity and bullet density' },
  { label: 'Generating Semantic Alignment', detail: 'Mapping skills against target roles' },
  { label: 'Building Credibility Graph', detail: 'Cross-checking technical depth signals' },
  { label: 'Finalizing Intelligence Report', detail: 'Assembling dossier and recommendations' },
];

interface ATSScanTransitionProps {
  sessionId: string;
  onComplete: () => void;
}

export const ATSScanTransition: React.FC<ATSScanTransitionProps> = ({ sessionId, onComplete }) => {
  const { currentStageIdx, errorMsg, retry } = useResumeScan(sessionId, onComplete);
  const clampedIdx = Math.min(Math.max(currentStageIdx, 0), SCAN_STAGES.length);
  const progressPct = Math.round((clampedIdx / SCAN_STAGES.length) * 100);

  if (errorMsg) {
    return (
      <div className="w-full max-w-xl mx-auto">
        <div className="rounded-[28px] bg-white dark:bg-[#14191F] border border-[rgba(17,19,21,0.09)] dark:border-white/12 p-6 sm:p-8 shadow-[0_18px_46px_-28px_rgba(17,19,21,0.22)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_20px_50px_-28px_rgba(0,0,0,0.7)] space-y-6">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200/80 dark:border-rose-400/30 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-rose-600 dark:text-rose-400">
                Scan Interrupted
              </p>
              <h1 className="mt-1 text-xl sm:text-2xl font-bold text-[#111315] dark:text-[#F3F5F7] tracking-tight">
                We couldn&apos;t finish analyzing this resume
              </h1>
              <p className="mt-1 text-[13px] text-[#5A5E66] dark:text-[#A6B0BD] leading-relaxed">
                You can re-check the session status or upload another PDF/DOCX file.
              </p>
            </div>
          </div>

          <div
            role="alert"
            className="rounded-2xl bg-[#F6F5F1] dark:bg-[#1B222A] border border-[rgba(17,19,21,0.08)] dark:border-white/10 p-4"
          >
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#5A5E66] dark:text-[#8C98A8]">
              Diagnostic Detail
            </p>
            <p className="mt-1.5 font-mono text-xs text-[#111315] dark:text-[#D5DCE4] leading-relaxed break-words">
              {errorMsg}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#F6F5F1] dark:bg-[#1B222A] border border-[rgba(17,19,21,0.1)] dark:border-white/12 text-xs font-semibold text-[#111315] dark:text-[#F3F5F7] hover:border-[#0F766E]/40 transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload another</span>
            </button>
            <button
              type="button"
              onClick={retry}
              className="sd-gradient-bg inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-semibold text-white shadow-[0_10px_24px_-10px_rgba(15,118,110,0.6)] hover:opacity-95 transition-opacity cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Check status again</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-xl mx-auto">
      <div className="rounded-[28px] bg-white dark:bg-[#14191F] border border-[rgba(17,19,21,0.09)] dark:border-white/12 p-6 sm:p-8 shadow-[0_18px_46px_-28px_rgba(17,19,21,0.22)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_20px_50px_-28px_rgba(0,0,0,0.7)] space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#0F766E] dark:text-[#34D399]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Resume Intelligence</span>
            </p>
            <h1 className="mt-1.5 text-xl sm:text-2xl font-bold text-[#111315] dark:text-[#F3F5F7] tracking-tight">
              Analyzing your resume
            </h1>
            <p className="mt-1 text-[13px] text-[#5A5E66] dark:text-[#A6B0BD]">
              Running structured parsing, ATS checks, and signal extraction.
            </p>
          </div>
          <span className="font-mono text-sm font-bold text-[#0F766E] dark:text-[#34D399] bg-[#ECFDF5] dark:bg-[#10B981]/16 border border-[#0F766E]/20 dark:border-emerald-400/30 px-2.5 py-1 rounded-full shrink-0">
            {progressPct}%
          </span>
        </div>

        {/* Smooth Progress Bar */}
        <div className="h-2 w-full rounded-full bg-[#F6F5F1] dark:bg-[#1B222A] overflow-hidden">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-[#0F766E] to-[#10B981] dark:from-[#10B981] dark:to-[#34D399]"
            initial={{ width: '8%' }}
            animate={{ width: `${Math.max(progressPct, 8)}%` }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
          />
        </div>

        {/* Clean Stage List */}
        <div className="divide-y divide-[rgba(17,19,21,0.06)] dark:divide-white/8">
          {SCAN_STAGES.map((stage, idx) => {
            const isCompleted = idx < currentStageIdx;
            const isCurrent = idx === currentStageIdx;
            const isUpcoming = idx > currentStageIdx;

            return (
              <motion.div
                key={stage.label}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: isUpcoming ? 0.45 : 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className="py-2.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {isCompleted ? (
                    <span className="w-5 h-5 rounded-full bg-[#0F766E] dark:bg-[#10B981] text-white dark:text-[#052E16] flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3 stroke-[3]" />
                    </span>
                  ) : isCurrent ? (
                    <span className="w-5 h-5 rounded-full bg-[#ECFDF5] dark:bg-[#10B981]/20 text-[#0F766E] dark:text-[#34D399] flex items-center justify-center shrink-0">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    </span>
                  ) : (
                    <span className="w-5 h-5 rounded-full border border-[rgba(17,19,21,0.16)] dark:border-white/18 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p
                      className={`text-[12.5px] font-semibold truncate ${
                        isCurrent
                          ? 'text-[#0F766E] dark:text-[#34D399]'
                          : isCompleted
                            ? 'text-[#111315] dark:text-[#F3F5F7]'
                            : 'text-[#5A5E66] dark:text-[#8C98A8]'
                      }`}
                    >
                      {stage.label}
                    </p>
                    {isCurrent && (
                      <p className="text-[11px] text-[#5A5E66] dark:text-[#A6B0BD] truncate">
                        {stage.detail}
                      </p>
                    )}
                  </div>
                </div>

                <span className="text-[10.5px] font-semibold shrink-0">
                  {isCompleted ? (
                    <span className="text-[#0F766E] dark:text-[#34D399]">Done</span>
                  ) : isCurrent ? (
                    <span className="text-[#0F766E] dark:text-[#34D399]">Running</span>
                  ) : (
                    <span className="text-[#5A5E66] dark:text-[#8C98A8]">Queued</span>
                  )}
                </span>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
