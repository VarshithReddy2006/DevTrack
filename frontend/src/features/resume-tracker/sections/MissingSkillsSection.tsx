import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, PenLine, Sparkles, XCircle } from 'lucide-react';
import { useSessionState } from '../state/useSessionState';
import type { RoleGapProfile } from '../types/resumeContracts';

const fadeUp = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } };
const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } };

export const MissingSkillsSection: React.FC = () => {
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

  const sortedRoles: RoleGapProfile[] = roleGapAnalysis?.roles
    ? [...roleGapAnalysis.roles].sort((a, b) => b.matchScore - a.matchScore)
    : [];
  const activeBranch = sortedRoles.find((r) => r.role === selectedRoleName) ?? sortedRoles[0];

  const infraMissing: string[] = report.infrastructureMaturity?.missingLayers ?? [];
  const recommendations = report.recommendations || [];
  const fallbackMissing = recommendations
    .map((r: any) => r.suggestion || r.title)
    .filter(Boolean);

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="flex flex-col gap-5">
      {sortedRoles.length > 0 && activeBranch ? (
        <motion.div
          variants={fadeUp}
          className="bg-white dark:bg-[#14191F] rounded-2xl border border-[rgba(17,19,21,0.08)] dark:border-white/10 shadow-[0_2px_12px_rgba(0,0,0,0.02)] p-6 flex flex-col gap-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-section-label">Missing Skills in Your Resume</p>
              <h2 className="mt-1 text-lg font-bold text-dt-text">
                {activeBranch.role} Skill Gaps
              </h2>
              <p className="text-xs text-dt-textSecondary mt-0.5">
                {activeBranch.missingSkills.critical.length + activeBranch.missingSkills.recommended.length} missing skills
                {activeBranch.listedOnlySkills.length > 0
                  ? ` · ${activeBranch.listedOnlySkills.length} listed in Skills without Experience/Project proof`
                  : ''}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to={`/pluto?q=${encodeURIComponent(
                  `Here are the skills missing in my resume for ${activeBranch.role}: ${
                    [
                      ...activeBranch.missingSkills.critical.map((m) => m.skill),
                      ...activeBranch.missingSkills.recommended.map((m) => m.skill),
                    ].join(', ') || 'None'
                  }. Help me draft strong project/experience bullets to close these gaps.`
                )}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#ECFDF5] px-3 py-2 text-xs font-semibold text-[#0F766E] transition-colors hover:bg-[#D1FAE5] dark:bg-emerald-500/15 dark:text-emerald-300"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Ask Pluto to Draft →
              </Link>
              <Link
                to="/resume/editor"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[rgba(17,19,21,0.12)] bg-white px-3 py-2 text-xs font-semibold text-dt-text transition-colors hover:border-[#0F766E]/40 hover:text-[#0F766E] dark:border-white/10 dark:bg-white/5"
              >
                <PenLine className="h-3.5 w-3.5" />
                Fix in Live Editor →
              </Link>
            </div>
          </div>

          {/* Branch switcher */}
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter missing skills by branch">
            {sortedRoles.map((branch) => {
              const isSelected = branch.role === activeBranch.role;
              const gapCount = branch.missingSkills.critical.length + branch.missingSkills.recommended.length;
              return (
                <button
                  key={branch.slug}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedRoleName(branch.role)}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#0D3532] bg-[#0D3532] text-white dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#052E16]'
                      : 'border-[rgba(17,19,21,0.08)] bg-[#F6F5F1] text-dt-text hover:border-[#0F766E]/40 dark:border-white/10 dark:bg-white/5'
                  }`}
                >
                  <span>{branch.role}</span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10.5px] font-bold ${
                      isSelected
                        ? 'bg-white/20 text-current'
                        : gapCount === 0
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                          : 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                    }`}
                  >
                    {gapCount} missing
                  </span>
                </button>
              );
            })}
          </div>

          {/* Critical Missing Skills */}
          {activeBranch.missingSkills.critical.length > 0 && (
            <div>
              <p className="text-[11px] font-bold text-rose-600 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                <XCircle className="w-3.5 h-3.5" /> Critical Missing Skills ({activeBranch.missingSkills.critical.length})
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {activeBranch.missingSkills.critical.map((item) => (
                  <div
                    key={item.skill}
                    className="rounded-xl border border-rose-200/80 dark:border-rose-500/20 bg-rose-50/50 dark:bg-rose-950/20 p-3.5 flex flex-col gap-1"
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

          {/* Recommended Missing Skills */}
          {activeBranch.missingSkills.recommended.length > 0 && (
            <div>
              <p className="text-[11px] font-bold text-amber-600 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" /> Recommended Missing Skills ({activeBranch.missingSkills.recommended.length})
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {activeBranch.missingSkills.recommended.map((item) => (
                  <div
                    key={item.skill}
                    className="rounded-xl border border-amber-200/80 dark:border-amber-500/20 bg-amber-50/50 dark:bg-amber-950/20 p-3.5 flex flex-col gap-1"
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

          {activeBranch.missingSkills.critical.length === 0 && activeBranch.missingSkills.recommended.length === 0 && (
            <div className="rounded-xl border border-[#0F766E]/20 bg-[#ECFDF5] dark:bg-emerald-500/10 p-4 flex items-center gap-2.5 text-sm font-medium text-[#0F766E] dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              All core and recommended {activeBranch.role} skills are present in your resume.
            </div>
          )}

          {/* Listed only without bullet proof */}
          {activeBranch.listedOnlySkills.length > 0 && (
            <div className="pt-3 border-t border-[rgba(17,19,21,0.08)] dark:border-white/10">
              <p className="text-[11px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" /> Listed in Skills Only — Needs Experience/Project Proof ({activeBranch.listedOnlySkills.length})
              </p>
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
            </div>
          )}
        </motion.div>
      ) : (
        <motion.div
          variants={fadeUp}
          className="bg-white dark:bg-[#14191F] rounded-2xl border border-[rgba(17,19,21,0.08)] dark:border-white/10 shadow-[0_2px_12px_rgba(0,0,0,0.02)] p-6 flex flex-col gap-3"
        >
          <p className="text-section-label">Missing Skills &amp; Gaps</p>
          {fallbackMissing.length > 0 ? (
            <ul className="space-y-2">
              {fallbackMissing.map((item: string, idx: number) => (
                <li key={idx} className="flex items-start gap-2 text-sm text-dt-textSecondary">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-dt-textMuted">Upload a new resume to generate per-branch missing skill analysis.</p>
          )}
        </motion.div>
      )}

      {/* Missing Infrastructure / Architecture Layers */}
      {infraMissing.length > 0 && (
        <motion.div
          variants={fadeUp}
          className="bg-white dark:bg-[#14191F] rounded-2xl border border-[rgba(17,19,21,0.08)] dark:border-white/10 shadow-[0_2px_12px_rgba(0,0,0,0.02)] p-6"
        >
          <p className="text-section-label mb-3">Missing Infrastructure &amp; Production Signals</p>
          <div className="flex flex-wrap gap-2">
            {infraMissing.map((layer) => (
              <span
                key={layer}
                className="text-xs font-medium text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/25 px-3 py-1.5 rounded-lg"
              >
                {layer}
              </span>
            ))}
          </div>
        </motion.div>
      )}
    </motion.div>
  );
};
