import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import {
  DSA_PATTERN_MODULES,
  resolvePatternTarget,
  STRIVER_A2Z_SHEET_URL,
  STRIVER_SDE_SHEET_URL,
  type DsaParentModule,
} from '../dsaPatternCatalog';

const STORAGE_KEY = 'devtrack:dsa-striver-progress-v1';

function loadCheckedIds(): Set<string> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return new Set();
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((x) => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function saveCheckedIds(ids: Set<string>): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...ids]));
  } catch {
    // Ignore storage quota errors in sandboxed/private sessions
  }
}

const DIFFICULTY_STYLES: Record<'Easy' | 'Medium' | 'Hard', string> = {
  Easy: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  Medium: 'border-amber-200 bg-amber-50 text-amber-800',
  Hard: 'border-rose-200 bg-rose-50 text-rose-700',
};

function normalizeSlug(raw: string): string {
  return raw
    .replace(/^(?:leetcode|codeforces|codechef|striver):/i, '')
    .replace(/\([^)]*\)/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function getAutoMatchedStriverIds(solvedProblemKeys?: string[]): Set<string> {
  const matched = new Set<string>();
  if (!solvedProblemKeys?.length) return matched;
  const normalizedSolved = solvedProblemKeys.map(normalizeSlug).filter(Boolean);
  const solvedSet = new Set(normalizedSolved);
  for (const mod of DSA_PATTERN_MODULES) {
    for (const sub of mod.subtopics) {
      for (const prob of sub.striverProblems) {
        const idSlug = normalizeSlug(prob.id);
        const titleSlug = normalizeSlug(prob.title);
        if (
          solvedSet.has(idSlug) ||
          solvedSet.has(titleSlug) ||
          normalizedSolved.some((s) => s.length >= 5 && (titleSlug.startsWith(s) || s.startsWith(titleSlug)))
        ) {
          matched.add(prob.id);
        }
      }
    }
  }
  return matched;
}

export function computeStriverProgress(solvedProblemKeys?: string[]): { completed: number; total: number } {
  const manual = loadCheckedIds();
  const auto = getAutoMatchedStriverIds(solvedProblemKeys);
  const combined = new Set([...manual, ...auto]);
  const total = DSA_PATTERN_MODULES.reduce(
    (sum, mod) => sum + mod.subtopics.reduce((s2, sub) => s2 + sub.striverProblems.length, 0),
    0
  );
  return { completed: combined.size, total };
}

export interface DsaPatternFlowSectionProps {
  selectedTopicSlug?: string | null;
  solvedProblemKeys?: string[];
  onViewPdf?: () => void;
  onDownloadPdf?: () => void;
  isDownloadingPdf?: boolean;
}

export const DsaPatternFlowSection: React.FC<DsaPatternFlowSectionProps> = ({
  selectedTopicSlug,
  solvedProblemKeys,
}) => {
  const initialTarget = useMemo(() => resolvePatternTarget(selectedTopicSlug), [selectedTopicSlug]);
  const [activeModuleId, setActiveModuleId] = useState<string>(initialTarget.module.id);
  const [activeSubtopicId, setActiveSubtopicId] = useState<string>(initialTarget.subtopic.id);
  const [manualChecked, setManualChecked] = useState<Set<string>>(() => loadCheckedIds());
  const autoMatched = useMemo(() => getAutoMatchedStriverIds(solvedProblemKeys), [solvedProblemKeys]);
  const checkedProblems = useMemo(() => new Set([...manualChecked, ...autoMatched]), [manualChecked, autoMatched]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedTopicSlug) return;
    const resolved = resolvePatternTarget(selectedTopicSlug);
    setActiveModuleId(resolved.module.id);
    setActiveSubtopicId(resolved.subtopic.id);
  }, [selectedTopicSlug]);

  const activeModule: DsaParentModule = useMemo(
    () => DSA_PATTERN_MODULES.find((m) => m.id === activeModuleId) ?? DSA_PATTERN_MODULES[0]!,
    [activeModuleId]
  );

  const activeSubtopic = useMemo(
    () =>
      activeModule.subtopics.find((s) => s.id === activeSubtopicId) ?? activeModule.subtopics[0]!,
    [activeModule, activeSubtopicId]
  );

  const totalStriverCount = useMemo(
    () =>
      DSA_PATTERN_MODULES.reduce(
        (sum, mod) => sum + mod.subtopics.reduce((s2, sub) => s2 + sub.striverProblems.length, 0),
        0
      ),
    []
  );

  const toggleProblem = (problemId: string) => {
    setManualChecked((prev) => {
      const next = new Set(prev);
      if (next.has(problemId)) next.delete(problemId);
      else next.add(problemId);
      saveCheckedIds(next);
      return next;
    });
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard?.writeText(activeSubtopic.codeTemplate);
      setCopiedId(activeSubtopic.id);
      setTimeout(() => setCopiedId((cur) => (cur === activeSubtopic.id ? null : cur)), 1800);
    } catch {
      // Clipboard unavailable in restricted browser context
    }
  };

  const handleSelectModule = (mod: DsaParentModule) => {
    setActiveModuleId(mod.id);
    setActiveSubtopicId(mod.subtopics[0]!.id);
  };

  return (
    <div className="flex flex-col gap-5" data-testid="dsa-pattern-flow">
      {/* Compact Header + Striver Sheet Links */}
      <section className="rounded-2xl bg-white dark:bg-[#14191F] border border-[rgba(17,19,21,0.09)] dark:border-white/10 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] dark:bg-emerald-500/15 border border-emerald-200/80 dark:border-emerald-500/30 px-2.5 py-0.5 text-[11px] font-semibold text-[#0F766E] dark:text-[#34D399] tabular-nums">
              <CheckCircle2 size={12} aria-hidden="true" />
              {checkedProblems.size}/{totalStriverCount} Striver Checkpoints
            </span>
            <span className="text-xs text-[#5A5E66] dark:text-[#A6B0BD]">
              6 Pattern Modules · Auto-synced with solved problems
            </span>
          </div>
          <h2 className="text-base font-bold text-[#111315] dark:text-[#F3F5F7]">
            Pattern Flow &amp; Striver Sheet
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href={STRIVER_A2Z_SHEET_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[rgba(17,19,21,0.12)] dark:border-white/15 bg-[#FAF9F6] dark:bg-[#1B222A] px-3 py-1.5 text-xs font-semibold text-[#111315] dark:text-[#F3F5F7] hover:border-[#0F766E]/40 transition-colors"
          >
            Striver A2Z Sheet
            <ArrowUpRight size={13} aria-hidden="true" />
          </a>
          <a
            href={STRIVER_SDE_SHEET_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[rgba(17,19,21,0.12)] dark:border-white/15 bg-[#FAF9F6] dark:bg-[#1B222A] px-3 py-1.5 text-xs font-semibold text-[#111315] dark:text-[#F3F5F7] hover:border-[#0F766E]/40 transition-colors"
          >
            Striver SDE Sheet
            <ArrowUpRight size={13} aria-hidden="true" />
          </a>
        </div>
      </section>

      {/* Sleek Horizontal Module Pill Bar (keeps subtopic workspace above the fold) */}
      <nav aria-label="DSA parent modules" className="flex flex-wrap gap-2">
        {DSA_PATTERN_MODULES.map((mod) => {
          const isSelected = mod.id === activeModule.id;
          const modProblemIds = mod.subtopics.flatMap((s) => s.striverProblems.map((p) => p.id));
          const modDoneCount = modProblemIds.filter((id) => checkedProblems.has(id)).length;

          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => handleSelectModule(mod)}
              aria-pressed={isSelected}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                isSelected
                  ? 'border-[#0F766E] bg-[#0F766E] text-white shadow-xs'
                  : 'border-[rgba(17,19,21,0.1)] dark:border-white/10 bg-white dark:bg-[#14191F] text-[#111315] dark:text-[#F3F5F7] hover:border-[#0F766E]/40'
              }`}
            >
              <span className={`text-[10px] font-bold ${isSelected ? 'text-emerald-200' : 'text-[#5A5E66] dark:text-[#8C98A8]'}`}>
                0{mod.order}
              </span>
              <span>{mod.shortTitle}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                  isSelected ? 'bg-white/20 text-white' : 'bg-[#F6F5F1] dark:bg-[#1B222A] text-[#5A5E66] dark:text-[#A6B0BD]'
                }`}
              >
                {modDoneCount}/{modProblemIds.length}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Active Parent Module Header + 2-Column Linear Flow */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Sticky Ordered Subtopic Stepper */}
        <aside
          aria-label="Subtopic sequence"
          className="lg:col-span-4 lg:sticky lg:top-6 rounded-2xl bg-white dark:bg-[#14191F] border border-[rgba(17,19,21,0.09)] dark:border-white/10 p-4 space-y-3"
        >
          <div className="pb-2.5 border-b border-[rgba(17,19,21,0.07)] dark:border-white/10">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#0F766E] dark:text-[#34D399]">
              Module {activeModule.order} Sequence
            </p>
            <h3 className="text-sm font-bold text-[#111315] dark:text-[#F3F5F7] mt-0.5">{activeModule.title}</h3>
          </div>

          <ol className="space-y-1.5">
            {activeModule.subtopics.map((sub) => {
              const isCurrent = sub.id === activeSubtopic.id;
              const subDone =
                sub.striverProblems.length > 0 &&
                sub.striverProblems.every((p) => checkedProblems.has(p.id));

              return (
                <li key={sub.id}>
                  <button
                    type="button"
                    onClick={() => setActiveSubtopicId(sub.id)}
                    aria-current={isCurrent ? 'step' : undefined}
                    className={`w-full text-left rounded-xl border p-2.5 transition-colors cursor-pointer ${
                      isCurrent
                        ? 'border-[#0F766E]/40 bg-[#ECFDF5]/70 dark:border-emerald-500/40 dark:bg-emerald-500/15 text-[#111315] dark:text-white'
                        : 'border-transparent bg-[#FAF9F6] dark:bg-[#1B222A] text-[#5A5E66] dark:text-[#A6B0BD] hover:border-[rgba(17,19,21,0.1)] hover:text-[#111315]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                          isCurrent
                            ? 'bg-[#0F766E] text-white'
                            : subDone
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-[#E8E4DA] dark:bg-white/10 text-[#111315] dark:text-white'
                        }`}
                      >
                        {subDone ? <Check size={11} aria-hidden="true" /> : sub.step}
                      </span>
                      <span className="text-xs font-semibold leading-snug truncate">{sub.title}</span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ol>

          <div className="pt-2.5 border-t border-[rgba(17,19,21,0.07)] dark:border-white/10 space-y-1.5">
            <a
              href={activeModule.youtubeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-2 rounded-lg border border-[rgba(17,19,21,0.08)] dark:border-white/10 bg-[#FAF9F6] dark:bg-[#1B222A] px-3 py-1.5 text-xs font-semibold text-[#0F766E] dark:text-[#34D399] hover:border-[#0F766E]/40 transition-colors"
            >
              <span className="truncate">{activeModule.youtubeLabel}</span>
              <ExternalLink size={12} className="shrink-0" aria-hidden="true" />
            </a>
            <a
              href={activeModule.searchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-2 rounded-lg border border-[rgba(17,19,21,0.08)] dark:border-white/10 bg-[#FAF9F6] dark:bg-[#1B222A] px-3 py-1.5 text-xs font-semibold text-[#5A5E66] dark:text-[#A6B0BD] hover:border-[rgba(17,19,21,0.2)] transition-colors"
            >
              <span className="truncate">{activeModule.searchLabel}</span>
              <ExternalLink size={12} className="shrink-0" aria-hidden="true" />
            </a>
          </div>
        </aside>

        {/* Right: Active Subtopic Deep Dive + Striver Checklist + Compact Code */}
        <article className="lg:col-span-8 rounded-2xl bg-white dark:bg-[#14191F] border border-[rgba(17,19,21,0.09)] dark:border-white/10 p-5 sm:p-6 space-y-5 min-w-0">
          <header className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="space-y-1 min-w-0 flex-1">
              <span
                className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                style={{
                  backgroundColor: `${activeModule.stripeColor}18`,
                  color: activeModule.accentHex,
                }}
              >
                Module {activeModule.order} · Subtopic {activeModule.order}.{activeSubtopic.step}
              </span>
              <h3 className="text-lg font-extrabold text-slate-900">{activeSubtopic.title}</h3>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 tabular-nums">
                Time: {activeSubtopic.timeComplexity}
              </span>
              <span className="rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-bold text-teal-800 tabular-nums">
                Space: {activeSubtopic.spaceComplexity}
              </span>
            </div>
          </header>

          {/* Triggers */}
          <div>
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
              <Sparkles size={12} className="text-teal-600" aria-hidden="true" />
              Pattern Recognition Triggers
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {activeSubtopic.triggers.map((trig) => (
                <span
                  key={trig}
                  className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700"
                >
                  {trig}
                </span>
              ))}
            </div>
          </div>

          {/* Internals + Pitfalls */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-1.5">
              <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <BookOpen size={13} className="text-teal-600" aria-hidden="true" />
                Internals &amp; Core Invariant
              </h4>
              <p className="text-xs text-slate-700 leading-relaxed">{activeSubtopic.internals}</p>
            </div>

            <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-4 space-y-1.5">
              <h4 className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                <AlertTriangle size={13} className="text-amber-600" aria-hidden="true" />
                Edge-Case Pitfalls
              </h4>
              <ul className="space-y-1 text-xs text-amber-950/90 list-disc pl-4 leading-relaxed">
                {activeSubtopic.pitfalls.map((pit) => (
                  <li key={pit}>{pit}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Striver A2Z / SDE Sheet Checklist */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#5A5E66] dark:text-[#8C98A8]">
                Striver A2Z &amp; SDE Sheet Checklist
              </h4>
              <span className="text-[11px] text-[#5A5E66] dark:text-[#A6B0BD]">
                Auto-checked from synced solves
              </span>
            </div>

            <div className="rounded-xl border border-[rgba(17,19,21,0.09)] dark:border-white/10 divide-y divide-[rgba(17,19,21,0.06)] dark:divide-white/10 overflow-hidden">
              {activeSubtopic.striverProblems.map((prob) => {
                const isChecked = checkedProblems.has(prob.id);
                return (
                  <div
                    key={prob.id}
                    className={`flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 transition-colors ${
                      isChecked ? 'bg-[#ECFDF5]/60 dark:bg-emerald-500/10' : 'bg-white dark:bg-[#14191F]'
                    }`}
                  >
                    <label className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleProblem(prob.id)}
                        className="h-4 w-4 rounded border-slate-300 text-[#0F766E] focus:ring-[#0F766E] cursor-pointer"
                      />
                      <div className="min-w-0">
                        <span
                          className={`text-xs font-bold block ${
                            isChecked ? 'line-through text-[#5A5E66]' : 'text-[#111315] dark:text-[#F3F5F7]'
                          }`}
                        >
                          {prob.title}
                        </span>
                        <span className="text-[11px] text-[#5A5E66] dark:text-[#A6B0BD]">
                          {prob.pattern} · <code className="font-mono">{prob.optimalComplexity}</code>
                        </span>
                      </div>
                    </label>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${DIFFICULTY_STYLES[prob.difficulty]}`}
                      >
                        {prob.difficulty}
                      </span>
                      <a
                        href={prob.sheetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 dark:border-emerald-500/30 bg-[#ECFDF5] dark:bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-[#0F766E] dark:text-[#34D399] hover:opacity-90 transition-opacity"
                      >
                        {prob.sheet}
                        <ArrowUpRight size={11} aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Compact Code Template */}
          <div className="rounded-xl border border-[rgba(17,19,21,0.12)] overflow-hidden bg-[#11181F] text-slate-100">
            <div className="flex items-center justify-between px-4 py-2 bg-[#18222C] border-b border-white/10">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-200">
                <Code2 size={13} className="text-emerald-400" aria-hidden="true" />
                Copy-Ready Template (C++)
              </span>
              <button
                type="button"
                onClick={() => void handleCopyCode()}
                className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/15 transition-colors cursor-pointer"
              >
                {copiedId === activeSubtopic.id ? (
                  <>
                    <Check size={11} className="text-emerald-400" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy size={11} aria-hidden="true" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <pre className="p-4 text-xs font-mono leading-relaxed max-h-56 overflow-auto text-slate-100">
              <code>{activeSubtopic.codeTemplate}</code>
            </pre>
          </div>
        </article>
      </div>
    </div>
  );
};
