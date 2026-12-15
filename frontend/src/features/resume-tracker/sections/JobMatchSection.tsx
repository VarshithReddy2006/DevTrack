import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSessionState } from '../state/useSessionState';
import { motion } from 'framer-motion';
import { AlertTriangle, ArrowRight, CheckCircle2, PenLine, Sparkles, Target, XCircle } from 'lucide-react';
import type { RoleGapProfile } from '../types/resumeContracts';

export const JobMatchSection: React.FC = () => {
  const { currentSession } = useSessionState();
  const report = currentSession?.reportData;
  const roleGapAnalysis = report?.roleGapAnalysis;
  const [selectedRoleName, setSelectedRoleName] = useState<string>('');

  useEffect(() => {
    if (roleGapAnalysis?.selectedTargetRole) {
      setSelectedRoleName(roleGapAnalysis.selectedTargetRole);
    } else if (roleGapAnalysis?.detectedBestRole) {
      setSelectedRoleName(roleGapAnalysis.detectedBestRole);
    }
  }, [roleGapAnalysis?.selectedTargetRole, roleGapAnalysis?.detectedBestRole]);

  if (!report) return null;

  const ats = report.atsAnalysis;
  const roleAlignment = report.roleAlignment;
  const recommendations = report.recommendations || [];
  const credibility = report.credibilityAnalysis;

  const sortedBranchProfiles: RoleGapProfile[] = roleGapAnalysis?.roles
    ? [...roleGapAnalysis.roles].sort((a, b) => b.matchScore - a.matchScore)
    : [];

  const activeBranch: RoleGapProfile | undefined =
    sortedBranchProfiles.find((r) => r.role === selectedRoleName) ?? sortedBranchProfiles[0];

  // ATS score breakdown — derive sub-scores from available data
  const breakdownItems = [
    { label: 'Keywords', value: ats?.keywordScore ?? Math.round((ats?.atsScore ?? 0) * 0.85) ?? 0 },
    { label: 'Formatting', value: ats?.formattingScore ?? ((ats?.parserWarnings?.length ?? 0) > 0 ? Math.max(50, (ats?.atsScore ?? 0) - 10) : Math.min(95, (ats?.atsScore ?? 0) + 10)) ?? 0 },
    { label: 'Structure', value: ats?.structureScore ?? Math.min(95, (ats?.atsScore ?? 0) + 15) ?? 0 },
    { label: 'Impact', value: ats?.impactScore ?? Math.max(40, (ats?.atsScore ?? 0) - 15) ?? 0 },
    { label: 'Credibility', value: credibility?.overallScore ?? 0 },
  ];

  // Missing skills from recommendations
  const missingSkills = {
    critical: recommendations.filter((r: any) => (r.impact?.scoreImprovement ?? 0) >= 8 || r.category === 'ats').map((r: any) => r.suggestion || r.title),
    recommended: recommendations.filter((r: any) => (r.impact?.scoreImprovement ?? 0) >= 4 && (r.impact?.scoreImprovement ?? 0) < 8).map((r: any) => r.suggestion || r.title),
    optional: recommendations.filter((r: any) => (r.impact?.scoreImprovement ?? 0) < 4 && (r.impact?.scoreImprovement ?? 0) > 0).map((r: any) => r.suggestion || r.title),
  };

  // Role alignment (Studio Daylight cohesive palette)
  const roles = roleAlignment ? [
    { label: 'Backend Engineer', val: roleAlignment.backend, color: 'from-[#0F766E] to-[#10B981]' },
    { label: 'Platform Engineer', val: roleAlignment.platform, color: 'from-[#0F766E] to-[#059669]' },
    { label: 'DevOps Engineer', val: roleAlignment.devops, color: 'from-teal-700 to-teal-500' },
    { label: 'ML Engineer', val: roleAlignment.ml, color: 'from-slate-700 to-slate-500' },
    { label: 'Full Stack Engineer', val: roleAlignment.fullstack, color: 'from-[#0F766E] to-[#10B981]' },
  ].filter((r) => r.val != null).sort((a, b) => b.val - a.val) : [];

  const topRole = roles[0];

  const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.06 } } };
  const fadeUp = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } };

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="flex flex-col gap-6">

      {/* ATS Score Breakdown */}
      <motion.div variants={fadeUp} className="bg-white rounded-2xl border border-[rgba(17,19,21,0.08)] shadow-[0_2px_12px_rgba(0,0,0,0.02)] p-6">
        <p className="text-section-label mb-5">ATS Score Breakdown</p>
        <div className="flex flex-col gap-4">
          {breakdownItems.map((item) => (
            <div key={item.label} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-dt-textSecondary">{item.label}</span>
                <span className="text-[13px] font-bold text-dt-text">{item.value}/100</span>
              </div>
              <div className="w-full h-2 bg-[#F6F5F1] rounded-full overflow-hidden">
                <motion.div
                  className={`h-full rounded-full ${
                    item.value >= 80 ? 'bg-[#0F766E]' :
                    item.value >= 60 ? 'bg-[#D97706]' :
                    'bg-[#E11D48]'
                  }`}
                  initial={{ width: 0 }}
                  animate={{ width: `${item.value}%` }}
                  transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                />
              </div>
            </div>
          ))}
        </div>
      </motion.div>

      {/* Role-Sorted Branch Selector & Deep Resume Skill Gap Audit */}
      {sortedBranchProfiles.length > 0 && activeBranch ? (
        <motion.div
          variants={fadeUp}
          className="bg-white dark:bg-[#14191F] rounded-2xl border border-[rgba(17,19,21,0.08)] dark:border-white/10 shadow-[0_2px_12px_rgba(0,0,0,0.02)] p-6 flex flex-col gap-6"
        >
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-section-label">Role Fit &amp; Missing Skills by Branch</p>
              <span className="text-xs font-medium text-dt-textMuted">
                Best match: <strong className="text-[#0F766E] dark:text-emerald-300">{roleGapAnalysis?.detectedBestRole}</strong>
              </span>
            </div>
            <p className="text-[12.5px] text-dt-textSecondary">
              Sorted from highest to lowest fit based on your resume. Select any career branch to inspect missing requirements and weak evidence.
            </p>
            <div className="mt-2 flex flex-wrap gap-2" role="tablist" aria-label="Career branches sorted by fit">
              {sortedBranchProfiles.map((branch) => {
                const isSelected = branch.role === activeBranch.role;
                const isBest = branch.role === roleGapAnalysis?.detectedBestRole;
                return (
                  <button
                    key={branch.slug}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setSelectedRoleName(branch.role)}
                    className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#0F766E] bg-[#0D3532] text-white shadow-xs dark:border-emerald-500 dark:bg-emerald-600'
                        : 'border-[rgba(17,19,21,0.1)] bg-[#F6F5F1] text-dt-text hover:border-[#0F766E]/40 dark:border-white/10 dark:bg-white/5'
                    }`}
                  >
                    <span>{branch.role}</span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : branch.matchScore >= 70
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                            : branch.matchScore >= 40
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                              : 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                      }`}
                    >
                      {branch.matchScore}%
                    </span>
                    {isBest && !isSelected && (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#0F766E] dark:text-emerald-400">
                        Best
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Branch Summary & Evidence Checklist */}
          <div className="rounded-xl border border-[rgba(17,19,21,0.08)] dark:border-white/10 bg-[#F6F5F1]/70 dark:bg-white/[0.02] p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-dt-text">{activeBranch.role} Audit</h3>
                <p className="text-xs text-dt-textSecondary">
                  {activeBranch.matchedCount} of {activeBranch.totalRequired} required skills detected ({activeBranch.matchScore}% fit)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={`/pluto?q=${encodeURIComponent(
                    `Review my resume for ${activeBranch.role}. Missing critical skills: ${
                      activeBranch.missingSkills.critical.map((m) => m.skill).join(', ') || 'None'
                    }. Listed without project proof: ${activeBranch.listedOnlySkills.join(', ') || 'None'}. Give me concrete bullets to add.`
                  )}`}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#ECFDF5] px-2.5 py-1.5 text-xs font-semibold text-[#0F766E] transition-colors hover:bg-[#D1FAE5] dark:bg-emerald-500/15 dark:text-emerald-300"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Ask Pluto to Draft →
                </Link>
                <Link
                  to="/resume/editor"
                  className="inline-flex items-center gap-1 rounded-lg border border-[rgba(17,19,21,0.12)] bg-white px-2.5 py-1.5 text-xs font-semibold text-dt-text transition-colors hover:border-[#0F766E]/40 hover:text-[#0F766E] dark:border-white/10 dark:bg-white/5"
                >
                  <PenLine className="h-3.5 w-3.5" />
                  Fix in Live Editor →
                </Link>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {activeBranch.sectionChecklist.map((check) => (
                <div
                  key={check.label}
                  className="rounded-lg border border-[rgba(17,19,21,0.06)] dark:border-white/10 bg-white dark:bg-[#14191F] p-3 flex items-start gap-2"
                >
                  {check.met ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="text-xs font-semibold text-dt-text">{check.label}</p>
                    <p className="text-[11px] text-dt-textMuted mt-0.5">{check.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Missing Skills for Selected Branch */}
          {(activeBranch.missingSkills.critical.length > 0 || activeBranch.missingSkills.recommended.length > 0) && (
            <div className="flex flex-col gap-4">
              {activeBranch.missingSkills.critical.length > 0 && (
                <div>
                  <p className="text-[11px] font-bold text-rose-600 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                    <XCircle className="w-3.5 h-3.5" /> Missing Critical Requirements ({activeBranch.missingSkills.critical.length})
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {activeBranch.missingSkills.critical.map((item) => (
                      <div
                        key={item.skill}
                        className="rounded-xl border border-rose-200/80 dark:border-rose-500/20 bg-rose-50/50 dark:bg-rose-950/20 p-3 flex flex-col gap-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-rose-800 dark:text-rose-300">{item.skill}</span>
                          <span className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">{item.phase}</span>
                        </div>
                        <p className="text-[11.5px] text-dt-textSecondary leading-relaxed">{item.hint}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeBranch.missingSkills.recommended.length > 0 && (
                <div>
                  <p className="text-[11px] font-bold text-amber-600 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" /> Missing Recommended Skills ({activeBranch.missingSkills.recommended.length})
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {activeBranch.missingSkills.recommended.map((item) => (
                      <div
                        key={item.skill}
                        className="rounded-xl border border-amber-200/80 dark:border-amber-500/20 bg-amber-50/50 dark:bg-amber-950/20 p-3 flex flex-col gap-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-amber-800 dark:text-amber-300">{item.skill}</span>
                          <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-400">{item.phase}</span>
                        </div>
                        <p className="text-[11.5px] text-dt-textSecondary leading-relaxed">{item.hint}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Listed Only vs Demonstrated Skills */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[rgba(17,19,21,0.08)] dark:border-white/10">
            <div>
              <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" /> Proven in Experience / Projects ({activeBranch.demonstratedSkills.length})
              </p>
              {activeBranch.demonstratedSkills.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {activeBranch.demonstratedSkills.map((skill) => (
                    <span
                      key={skill}
                      className="text-[11.5px] font-medium text-[#0F766E] dark:text-emerald-300 bg-[#ECFDF5] dark:bg-emerald-500/15 border border-[#0F766E]/20 dark:border-emerald-500/25 px-2.5 py-1 rounded-lg"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-dt-textMuted">No {activeBranch.role} skills proven in Experience/Project bullets yet.</p>
              )}
            </div>

            <div>
              <p className="text-[11px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" /> Listed Only — Add Bullet Proof ({activeBranch.listedOnlySkills.length})
              </p>
              {activeBranch.listedOnlySkills.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {activeBranch.listedOnlySkills.map((skill) => (
                    <span
                      key={skill}
                      className="text-[11.5px] font-medium text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/25 px-2.5 py-1 rounded-lg"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-dt-textMuted">All detected {activeBranch.role} skills are backed by project or work bullets.</p>
              )}
            </div>
          </div>
        </motion.div>
      ) : (
        <>
          {/* Fallback Missing Skills for legacy sessions without roleGapAnalysis */}
          {(missingSkills.critical.length > 0 || missingSkills.recommended.length > 0 || missingSkills.optional.length > 0) && (
            <motion.div variants={fadeUp} className="bg-white dark:bg-[#14191F] rounded-2xl border border-[rgba(17,19,21,0.08)] dark:border-white/10 shadow-[0_2px_12px_rgba(0,0,0,0.02)] p-6">
              <p className="text-section-label mb-4">Missing Skills</p>
              <div className="flex flex-col gap-4">
                {missingSkills.critical.length > 0 && (
                  <div>
                    <p className="text-[11px] font-bold text-rose-600 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                      <XCircle className="w-3.5 h-3.5" /> Critical
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {missingSkills.critical.map((s: string, i: number) => (
                        <span key={i} className="text-[12px] font-medium text-rose-700 bg-rose-50 border border-rose-100 px-2.5 py-1 rounded-lg">{s}</span>
                      ))}
                    </div>
                  </div>
                )}
                {missingSkills.recommended.length > 0 && (
                  <div>
                    <p className="text-[11px] font-bold text-amber-600 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" /> Recommended
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {missingSkills.recommended.map((s: string, i: number) => (
                        <span key={i} className="text-[12px] font-medium text-amber-700 bg-amber-50 border border-amber-100 px-2.5 py-1 rounded-lg">{s}</span>
                      ))}
                    </div>
                  </div>
                )}
                {missingSkills.optional.length > 0 && (
                  <div>
                    <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Optional
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {missingSkills.optional.map((s: string, i: number) => (
                        <span key={i} className="text-[12px] font-medium text-slate-600 bg-slate-50 border border-slate-100 px-2.5 py-1 rounded-lg">{s}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* Legacy Role Alignment */}
          {roles.length > 0 && (
            <motion.div variants={fadeUp} className="bg-white dark:bg-[#14191F] rounded-2xl border border-[rgba(17,19,21,0.08)] dark:border-white/10 shadow-[0_2px_12px_rgba(0,0,0,0.02)] p-6">
              <p className="text-section-label mb-4">Role Alignment</p>
              <div className="flex flex-col gap-3">
                {roles.map((role) => (
                  <div key={role.label} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[13px] font-medium text-dt-textSecondary">{role.label}</span>
                      <span className="text-[13px] font-bold text-dt-text">{role.val}%</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <motion.div
                        className={`h-full rounded-full bg-gradient-to-r ${role.color}`}
                        initial={{ width: 0 }}
                        animate={{ width: `${role.val}%` }}
                        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              {topRole && (
                <p className="text-[12px] text-dt-textMuted font-medium leading-relaxed mt-4">
                  Highest alignment is <strong className="text-dt-text">{topRole.label}</strong> at{' '}
                  <strong className="text-dt-text">{topRole.val}%</strong>
                  {roles[roles.length - 1] && roles[roles.length - 1].label !== topRole.label
                    ? ` · Lowest overlap is ${roles[roles.length - 1].label} (${roles[roles.length - 1].val}%).`
                    : '.'}
                </p>
              )}
            </motion.div>
          )}
        </>
      )}

      {/* Target Job Description Matcher CTA */}
      <motion.div variants={fadeUp} className="bg-white dark:bg-[#14191F] rounded-2xl border border-[rgba(17,19,21,0.08)] dark:border-white/10 shadow-[0_2px_12px_rgba(0,0,0,0.02)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-section-label">Target Job Match</p>
          <p className="text-[14px] font-semibold text-dt-text">
            {topRole
              ? `${topRole.val >= 80 ? 'Strong' : topRole.val >= 60 ? 'Moderate' : 'Developing'} ${topRole.label} fit (${topRole.val}%)`
              : 'Compare against a specific job posting'}
          </p>
          <p className="text-[12.5px] text-dt-textSecondary">
            Paste a target job description or URL to get exact skill gaps and STAR bullet rewrites.
          </p>
        </div>
        <Link
          to="/resume/targets"
          className="sd-gradient-bg inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold text-white shrink-0 hover:opacity-95 transition-opacity"
        >
          <Target className="w-3.5 h-3.5" />
          <span>Open Job Matcher</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </motion.div>
    </motion.div>
  );
};
