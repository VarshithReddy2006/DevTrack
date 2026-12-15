import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  PenLine,
  Sparkles,
  Target,
} from 'lucide-react';
import { IntelligenceDropzone } from '../upload/IntelligenceDropzone';
import { ATSScanTransition } from '../upload/ATSScanTransition';
import { useSessionState, getRecentResumeSessions } from '../state/useSessionState';
import { useUIStore } from '../../../store/uiStore';
import { analyticsService } from '../../../services/analyticsService';
import { useFeatureFlags } from '../../flags/hooks/useFeatureFlags';
import { JOB_TARGET_FLAG } from '../jobTargets';
import { ATS_LIVE_EDITOR_FLAG } from '../../../services/resumeEditorService';

const AUDIT_HIGHLIGHTS = [
  {
    title: 'ATS Parser & Formatting Check',
    detail: 'Flags layout traps, missing sections, and keyword gaps before screening.',
  },
  {
    title: 'Role & Credibility Alignment',
    detail: 'Matches your stack and project depth against your target engineering role.',
  },
  {
    title: 'Actionable Bullet Rewrites',
    detail: 'Concrete, metric-backed improvements ranked by hiring impact.',
  },
];

export const ResumeEntryWorkspace: React.FC = () => {
  const [isScanning, setIsScanning] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const navigate = useNavigate();
  const { isEnabled } = useFeatureFlags();
  const { currentSession } = useSessionState();
  const { addToast } = useUIStore();

  const handleFileSelect = (_file: File) => {
    // Analytics or pre-upload hooks here
  };

  const handleUploadComplete = (id: string) => {
    analyticsService.trackEvent('resume_upload_completed', { sessionId: id });
    setSessionId(id);
    setIsScanning(true);
  };

  const handleUploadError = (error: string) => {
    console.error(error);
    addToast({
      type: 'error',
      title: 'Resume Upload Failed',
      message: error || 'An error occurred while uploading your resume.',
      duration: 6000,
    });
  };

  const handleScanComplete = () => {
    if (sessionId) {
      navigate(`/resume/analysis/${sessionId}`);
    }
  };

  const hasJobTargets = isEnabled(JOB_TARGET_FLAG);
  const hasLiveEditor = isEnabled(ATS_LIVE_EDITOR_FLAG);

  const savedSessions = getRecentResumeSessions();
  const recentSessions = currentSession?.sessionId
    ? [
        {
          sessionId: currentSession.sessionId,
          fileName: currentSession.fileInfo?.fileName || 'Latest Resume',
          atsScore: currentSession.reportData?.atsAnalysis?.atsScore ?? currentSession.atsState?.atsScore,
          updatedAt: currentSession.updatedAt,
        },
        ...savedSessions.filter((s) => s.sessionId !== currentSession.sessionId),
      ].slice(0, 3)
    : savedSessions;
  const latestSession = recentSessions[0];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      {!isScanning ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="flex flex-col gap-7"
        >
          {/* Studio Header */}
          <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[rgba(17,19,21,0.08)] pb-5 dark:border-white/10">
            <div>
              <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#0F766E] dark:bg-emerald-500/15 dark:text-emerald-300">
                <FileText size={11} /> Resume Studio
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white">
                Resume Intelligence
              </h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Audit ATS compatibility, role alignment, and engineering bullet impact.
              </p>
            </div>

            {(hasJobTargets || hasLiveEditor) && (
              <div className="flex flex-wrap items-center gap-2.5">
                {hasJobTargets && (
                  <Link
                    to="/resume/targets"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[rgba(17,19,21,0.1)] bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-2xs transition-colors hover:border-[#0F766E]/40 hover:text-[#0F766E] dark:border-white/10 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <Target aria-hidden="true" size={14} /> Job targets
                  </Link>
                )}
                {hasLiveEditor && (
                  <Link
                    to="/resume/editor"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D3532] px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#0F766E] dark:bg-teal-700 dark:hover:bg-teal-600"
                  >
                    <PenLine aria-hidden="true" size={14} /> Edit resume bullets
                  </Link>
                )}
              </div>
            )}
          </header>

          {/* Focused 2-Column Workspace */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
            {/* Primary Upload Surface */}
            <div className="lg:col-span-7">
              <IntelligenceDropzone
                onFileSelect={handleFileSelect}
                onUploadComplete={handleUploadComplete}
                onUploadError={handleUploadError}
              />
            </div>

            {/* Right Column: Latest Report + Audit Summary */}
            <div className="flex flex-col gap-4 lg:col-span-5">
              {latestSession && (
                <div className="flex flex-col gap-2.5">
                  <Link
                    to={`/resume/analysis/${latestSession.sessionId}`}
                    className="group flex items-center justify-between gap-3 rounded-2xl border border-[#0F766E]/25 bg-[#ECFDF5]/70 p-4 transition-all hover:border-[#0F766E]/50 hover:bg-[#ECFDF5] dark:border-emerald-500/25 dark:bg-emerald-950/30"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#0F766E] dark:text-emerald-300">
                          Saved Analysis Ready
                        </span>
                        {typeof latestSession.atsScore === 'number' && (
                          <span className="rounded-md bg-white/80 px-1.5 py-0.5 text-[10px] font-bold text-[#0D3532] dark:bg-emerald-900/60 dark:text-emerald-200">
                            ATS {latestSession.atsScore}/100
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-sm font-bold text-slate-900 dark:text-white">
                        Resume Last Analysis — {latestSession.fileName}
                      </p>
                    </div>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0D3532] text-white transition-transform group-hover:translate-x-0.5 dark:bg-emerald-600">
                      <ArrowRight size={15} />
                    </span>
                  </Link>

                  {recentSessions.length > 1 && (
                    <div className="rounded-2xl border border-[rgba(17,19,21,0.08)] bg-white p-3.5 shadow-2xs dark:border-white/10 dark:bg-[#13181E]">
                      <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Previous Audits
                      </p>
                      <div className="flex flex-col gap-1.5">
                        {recentSessions.slice(1).map((item) => (
                          <Link
                            key={item.sessionId}
                            to={`/resume/analysis/${item.sessionId}`}
                            className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-[#F6F5F1] hover:text-[#0F766E] dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-emerald-300"
                          >
                            <span className="truncate">{item.fileName}</span>
                            <span className="shrink-0 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                              {typeof item.atsScore === 'number' ? `${item.atsScore}/100 →` : 'Open →'}
                            </span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="rounded-2xl border border-[rgba(17,19,21,0.08)] bg-white p-5 shadow-2xs dark:border-white/10 dark:bg-[#13181E]">
                <div className="mb-4 flex items-center gap-2">
                  <Sparkles size={15} className="text-[#0F766E] dark:text-emerald-400" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    What the Audit Covers
                  </h2>
                </div>
                <ul className="space-y-4">
                  {AUDIT_HIGHLIGHTS.map((item) => (
                    <li key={item.title} className="flex items-start gap-3">
                      <CheckCircle2
                        size={16}
                        className="mt-0.5 shrink-0 text-[#0F766E] dark:text-emerald-400"
                      />
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                          {item.detail}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </motion.div>
      ) : (
        <div className="mx-auto flex w-full max-w-3xl flex-1 items-center py-8">
          <ATSScanTransition
            sessionId={sessionId || currentSession?.sessionId || ''}
            onComplete={handleScanComplete}
          />
        </div>
      )}
    </div>
  );
};
