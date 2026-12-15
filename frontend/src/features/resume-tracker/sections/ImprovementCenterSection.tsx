import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSessionState } from '../state/useSessionState';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader2, CheckCircle, Zap, ChevronDown, ChevronUp, ArrowRight, Sparkles, PenLine } from 'lucide-react';
import type { IIntelligenceRecommendation } from '../types/recommendation.types';
import api from '../../../utils/axiosClient.js';

export const ImprovementCenterSection: React.FC = () => {
  const { currentSession } = useSessionState();
  const [recommendations, setRecommendations] = useState<IIntelligenceRecommendation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const report = currentSession?.reportData;
  const evolution = report?.evolution;
  const atsScore = report?.atsAnalysis?.atsScore ?? 0;

  const isProcessing = currentSession?.stages.recommendations.status === 'processing';
  const isPending = currentSession?.stages.recommendations.status === 'pending';

  const fetchIntelligence = async () => {
    if (!currentSession?.sessionId) return;
    try {
      setIsLoading(true);
      setLoadError(null);
      const res = await api.get(`/recommendations/intelligence/${currentSession.sessionId}`);
      if (res.data?.success) {
        setRecommendations(res.data.data);
      }
    } catch {
      setLoadError('Could not load recommendation insights. Please retry.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!currentSession?.sessionId || isPending || isProcessing) return;
    void fetchIntelligence();
  }, [currentSession?.sessionId, isPending, isProcessing]);

  const refreshIntelligence = async () => {
    if (!currentSession?.sessionId) return;
    setIsRefreshing(true);
    setRefreshError(null);
    try {
      const res = await api.post(`/recommendations/intelligence/${currentSession.sessionId}/refresh`);
      if (res.data?.success) setRecommendations(res.data.data);
    } catch {
      setRefreshError('Could not refresh insights. Please try again later.');
    } finally {
      setIsRefreshing(false);
    }
  };

  const updateRecommendation = async (id: string, action: 'accept' | 'complete' | 'dismiss') => {
    setPendingAction(id);
    setActionError(null);
    try {
      const { data } = await api.post<{ data: IIntelligenceRecommendation }>(`/recommendations/intelligence/${id}/${action}`);
      setRecommendations(rows => action === 'dismiss'
        ? rows.filter(row => row.id !== id)
        : rows.map(row => row.id === id ? { ...row, state: data.data.state } : row));
    } catch {
      setActionError('Could not update the recommendation. Try again.');
    } finally {
      setPendingAction(null);
    }
  };

  const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } };
  const fadeUp = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } };

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'ats': return 'bg-rose-50 text-rose-600 border-rose-100';
      case 'credibility': return 'bg-amber-50 text-amber-600 border-amber-100';
      case 'semantic':
      case 'infrastructure': return 'bg-teal-50 text-teal-600 border-teal-100';
      case 'role_alignment': return 'bg-blue-50 text-blue-600 border-blue-100';
      default: return 'bg-emerald-50 text-emerald-600 border-emerald-100';
    }
  };

  const getDifficultyLabel = (confidence: number) => {
    if (confidence >= 80) return { label: 'Easy', color: 'text-emerald-600 bg-emerald-50 border-emerald-100' };
    if (confidence >= 50) return { label: 'Medium', color: 'text-amber-600 bg-amber-50 border-amber-100' };
    return { label: 'Hard', color: 'text-rose-600 bg-rose-50 border-rose-100' };
  };

  const Card = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => (
    <motion.div variants={fadeUp} className={`bg-white dark:bg-[#14191F] rounded-2xl border border-[rgba(17,19,21,0.08)] dark:border-white/10 shadow-[0_2px_12px_rgba(0,0,0,0.02)] p-6 ${className}`}>
      {children}
    </motion.div>
  );

  if (isPending) return null;

  if (isProcessing || isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <Loader2 className="w-8 h-8 text-dt-primary animate-spin" />
        <p className="text-[13px] font-semibold text-dt-textMuted">
          {isProcessing ? 'Synthesizing improvements...' : 'Loading improvement center...'}
        </p>
      </div>
    );
  }

  // Report-level recommendations (for before/after rewrites)
  const reportRecs = report?.recommendations || [];

  // Completed vs active
  const activeRecs = recommendations.filter(r => r.state !== 'completed');
  const completedRecs = recommendations.filter(r => r.state === 'completed');

  // Total potential gain
  const totalGain = recommendations.reduce((sum, rec) => sum + (rec.impact?.scoreImprovement ?? 0), 0);

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="flex flex-col gap-5">

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-section-label">Recommendation intelligence</p>
        <button type="button" onClick={() => void refreshIntelligence()} disabled={isRefreshing}
          className="rounded-lg border border-dt-primary/20 px-3 py-1.5 text-xs font-semibold text-dt-primary disabled:opacity-50">
          {isRefreshing ? 'Refreshing...' : 'Refresh insights'}
        </button>
      </div>
      {refreshError && <p role="alert" className="text-xs text-rose-600">{refreshError}</p>}

      {/* Summary bar */}
      {recommendations.length > 0 && (
        <Card className="!p-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-[12px] font-semibold text-dt-textMuted">Active</span>
              <span className="text-[14px] font-bold text-dt-text">{activeRecs.length}</span>
            </div>
            <div className="w-px h-4 bg-[rgba(17,19,21,0.1)] dark:bg-white/10" />
            <div className="flex items-center gap-2">
              <span className="text-[12px] font-semibold text-dt-textMuted">Completed</span>
              <span className="text-[14px] font-bold text-emerald-600">{completedRecs.length}</span>
            </div>
            <div className="w-px h-4 bg-[rgba(17,19,21,0.1)] dark:bg-white/10" />
            <div className="flex items-center gap-2">
              <span className="text-[12px] font-semibold text-dt-textMuted">Potential Gain</span>
              <span className="text-[14px] font-bold text-dt-primary flex items-center gap-1">
                <Zap className="w-3.5 h-3.5" /> +{totalGain} pts
              </span>
            </div>
          </div>
        </Card>
      )}

      {/* Empty or Error State */}
      {recommendations.length === 0 && (
        loadError ? (
          <Card className="flex flex-col items-center gap-3 !py-10">
            <p role="alert" className="text-[14px] font-semibold text-rose-600">{loadError}</p>
            <button
              type="button"
              onClick={() => void fetchIntelligence()}
              className="rounded-full bg-[#0F766E] px-4 py-1.5 text-xs font-semibold text-white hover:opacity-95"
            >
              Retry
            </button>
          </Card>
        ) : (
          <Card className="flex flex-col items-center gap-3 !py-10">
            <CheckCircle className="w-10 h-10 text-emerald-500" />
            <p className="text-[14px] font-semibold text-dt-text">No saved recommendations yet</p>
            <p className="text-[13px] text-dt-textMuted font-medium text-center max-w-md">
              Use Refresh insights to generate a new analysis.
            </p>
          </Card>
        )
      )}

      {/* Recommendation Cards — Expanded details */}
      {recommendations.length > 0 && (
        <div>
          <p className="text-section-label mb-4">Recommendations</p>
          {actionError && <p role="alert" className="mb-3 text-sm text-rose-700">{actionError}</p>}
          <div className="flex flex-col gap-3">
            <AnimatePresence>
              {recommendations.map((rec) => {
                const gain = rec.impact?.scoreImprovement ?? 0;
                const isExpanded = expandedId === rec.id;
                const difficulty = getDifficultyLabel(rec.confidence);

                return (
                  <motion.div
                    key={rec.id}
                    layout
                    className="bg-white dark:bg-[#14191F] rounded-2xl border border-[rgba(17,19,21,0.08)] dark:border-white/10 shadow-[0_2px_12px_rgba(0,0,0,0.02)] overflow-hidden"
                  >
                    <button
                      onClick={() => {
                        setExpandedId(isExpanded ? null : rec.id);
                        if (!isExpanded && rec.state !== 'completed') {
                          void api.post(`/recommendations/intelligence/${rec.id}/view`).catch(() => {});
                        }
                      }}
                      className="w-full flex items-center justify-between p-5 text-left hover:bg-[#F6F5F1]/60 dark:hover:bg-white/[0.02] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border shrink-0 ${getCategoryColor(rec.category)}`}>
                          {rec.category.replace('_', ' ')}
                        </span>
                        <span className="text-[13px] font-semibold text-dt-text truncate">{rec.title}</span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 ml-3">
                        {gain > 0 && (
                          <span className="text-[11px] font-bold text-emerald-600 whitespace-nowrap">+{gain} pts</span>
                        )}
                        {isExpanded ? <ChevronUp className="w-4 h-4 text-dt-textMuted" /> : <ChevronDown className="w-4 h-4 text-dt-textMuted" />}
                      </div>
                    </button>

                    <AnimatePresence>
                      {isExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                          className="overflow-hidden"
                        >
                          <div className="px-5 pb-5 flex flex-col gap-4 border-t border-[rgba(17,19,21,0.08)] dark:border-white/10">
                            {/* Issue */}
                            <div className="pt-4">
                              <p className="text-[12px] font-semibold text-dt-textMuted uppercase tracking-wider mb-1">Suggested Improvement</p>
                              <p className="text-[13px] text-dt-textSecondary leading-relaxed font-medium">{rec.content}</p>
                            </div>

                            {/* Metrics row */}
                            <div className="flex flex-wrap gap-4">
                              {gain > 0 && (
                                <div>
                                  <p className="text-[11px] font-semibold text-dt-textMuted uppercase tracking-wider mb-1">ATS Gain</p>
                                  <p className="text-[14px] font-bold text-emerald-600">+{gain} Points</p>
                                </div>
                              )}
                              <div>
                                <p className="text-[11px] font-semibold text-dt-textMuted uppercase tracking-wider mb-1">Difficulty</p>
                                <span className={`text-[12px] font-bold px-2 py-0.5 rounded-md border ${difficulty.color}`}>
                                  {difficulty.label}
                                </span>
                              </div>
                              <div>
                                <p className="text-[11px] font-semibold text-dt-textMuted uppercase tracking-wider mb-1">Confidence</p>
                                <p className="text-[14px] font-bold text-dt-primary">{rec.confidence}%</p>
                              </div>
                            </div>

                            {/* Evidence */}
                            {rec.evidenceReferences && rec.evidenceReferences.length > 0 && (
                              <div className="p-3 bg-slate-50/80 rounded-xl border border-slate-100">
                                <p className="text-[11px] font-bold text-dt-textMuted uppercase tracking-wider mb-2">Evidence</p>
                                <ul className="flex flex-col gap-1.5">
                                  {rec.evidenceReferences.map((evidence, i) => (
                                    <li key={i} className="text-[12px] text-dt-textSecondary font-medium leading-relaxed">
                                      • {evidence.startsWith('similarity_score_')
                                        ? `Cosine Similarity: ${evidence.split('_').pop()} (below threshold)`
                                        : evidence
                                      }
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                          {rec.state !== 'completed' && (
                            <div className="mt-4 flex flex-wrap items-center gap-3">
                              <Link
                                to={`/pluto?q=${encodeURIComponent(
                                  `Help me apply this resume improvement: ${rec.title}. ${rec.content || ''}`
                                )}`}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#ECFDF5] px-2.5 py-1 text-xs font-semibold text-[#0F766E] transition-colors hover:bg-[#D1FAE5] dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25"
                              >
                                <Sparkles className="h-3 w-3" />
                                Ask Pluto to Draft →
                              </Link>
                              <Link
                                to="/resume/editor"
                                className="inline-flex items-center gap-1 rounded-lg border border-[rgba(17,19,21,0.12)] bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 transition-colors hover:border-[#0F766E]/40 hover:text-[#0F766E] dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                              >
                                <PenLine className="h-3 w-3" />
                                Fix in Live Editor →
                              </Link>
                              {rec.state === 'active' && (
                                <button type="button" disabled={pendingAction !== null}
                                  onClick={() => void updateRecommendation(rec.id, 'accept')}
                                  className="text-sm font-semibold text-dt-primary disabled:opacity-50">
                                  Accept
                                </button>
                              )}
                              <button type="button" disabled={pendingAction !== null}
                                onClick={() => void updateRecommendation(rec.id, 'complete')}
                                className="text-sm font-semibold text-emerald-700 disabled:opacity-50">
                                Mark complete
                              </button>
                              <button type="button" disabled={pendingAction !== null}
                                onClick={() => void updateRecommendation(rec.id, 'dismiss')}
                                className="text-sm font-semibold text-dt-textMuted disabled:opacity-50">
                                Dismiss
                              </button>
                              {rec.state === 'accepted' && <span className="text-sm text-dt-textMuted">Accepted</span>}
                            </div>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </div>
      )}

      {/* Before/After Rewrites from report recommendations (only shown if no active intelligence cards) */}
      {activeRecs.length === 0 && reportRecs.some((r: any) => r.beforeText || r.afterText || r.suggestion) && (
        <Card>
          <p className="text-section-label mb-4">Suggested Rewrites</p>
          <div className="flex flex-col gap-4">
            {reportRecs.filter((r: any) => r.suggestion).slice(0, 5).map((rec: any, idx: number) => (
              <div key={idx} className="p-4 rounded-xl bg-[#F6F5F1] border border-[rgba(17,19,21,0.07)]">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#0F766E] bg-white px-2 py-0.5 rounded-md border border-[rgba(15,118,110,0.2)]">
                    {rec.category || 'general'}
                  </span>
                  {rec.progressionDependency && (
                    <span className="text-[10px] font-medium text-dt-textMuted">Depends on: {rec.progressionDependency}</span>
                  )}
                </div>
                <p className="text-[13px] font-medium text-dt-text leading-relaxed">{rec.suggestion}</p>
                {rec.evidenceTraceability && (
                  <p className="text-[11px] text-dt-textMuted mt-2 italic">Source: {rec.evidenceTraceability}</p>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Historical Improvements — Score evolution metrics */}
      <Card>
        <p className="text-section-label mb-4">Improvement History</p>
        {evolution ? (
          <>
            <div className="flex flex-wrap items-center gap-4 mb-4">
              <div className="flex flex-col items-center">
                <span className="text-2xl font-bold text-dt-textMuted">{Math.max(0, atsScore - evolution.atsDelta)}</span>
                <span className="text-[10px] font-semibold text-dt-textMuted uppercase mt-1">Previous</span>
              </div>
              <ArrowRight className="w-5 h-5 text-dt-textMuted" />
              <div className="flex flex-col items-center">
                <span className="text-2xl font-bold text-dt-text">{atsScore}</span>
                <span className="text-[10px] font-semibold text-dt-textMuted uppercase mt-1">Current</span>
              </div>
              <div
                className={`flex flex-col items-center ml-2 p-3 rounded-xl border ${
                  evolution.atsDelta >= 0
                    ? 'bg-[rgba(15,118,110,0.08)] border-[rgba(15,118,110,0.2)] text-[#0F766E]'
                    : 'bg-rose-50 border-rose-200 text-[#BE123C]'
                }`}
              >
                <span className="text-xl font-bold">
                  {evolution.atsDelta >= 0 ? `+${evolution.atsDelta}` : evolution.atsDelta}
                </span>
                <span className="text-[10px] font-semibold opacity-80 uppercase">Delta</span>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-[#F6F5F1] border border-[rgba(17,19,21,0.07)] text-center">
                <p className="text-[11px] font-semibold text-dt-textMuted uppercase tracking-wider mb-1">ATS Score</p>
                <p className={`text-lg font-bold ${evolution.atsDelta >= 0 ? 'text-[#0F766E]' : 'text-[#BE123C]'}`}>
                  {evolution.atsDelta >= 0 ? `+${evolution.atsDelta}` : evolution.atsDelta}
                </p>
              </div>
              {evolution.credibilityDelta != null && (
                <div className="p-3 rounded-xl bg-[#F6F5F1] border border-[rgba(17,19,21,0.07)] text-center">
                  <p className="text-[11px] font-semibold text-dt-textMuted uppercase tracking-wider mb-1">Credibility</p>
                  <p className={`text-lg font-bold ${evolution.credibilityDelta >= 0 ? 'text-[#0F766E]' : 'text-[#BE123C]'}`}>
                    {evolution.credibilityDelta >= 0 ? `+${evolution.credibilityDelta}` : evolution.credibilityDelta}
                  </p>
                </div>
              )}
              {evolution.infraDelta != null && evolution.infraDelta !== 0 && (
                <div className="p-3 rounded-xl bg-[#F6F5F1] border border-[rgba(17,19,21,0.07)] text-center">
                  <p className="text-[11px] font-semibold text-dt-textMuted uppercase tracking-wider mb-1">Infra Modules</p>
                  <p className={`text-lg font-bold ${evolution.infraDelta >= 0 ? 'text-[#0F766E]' : 'text-[#BE123C]'}`}>
                    {evolution.infraDelta >= 0 ? `+${evolution.infraDelta}` : evolution.infraDelta}
                  </p>
                </div>
              )}
            </div>
          </>
        ) : (
          <p className="text-[13px] text-dt-textMuted">
            Baseline snapshot recorded (ATS {atsScore}). Upload an updated resume to track score deltas over time.
          </p>
        )}
      </Card>
    </motion.div>
  );
};
