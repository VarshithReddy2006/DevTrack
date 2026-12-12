import { useState } from 'react';
import { ArrowLeft, CheckCircle2, ExternalLink, ShieldCheck, XCircle } from 'lucide-react';
import type { DsaAssessmentSessionStart, DsaAssessmentSubmitResponse } from '../types';

export interface AssessmentModePanelProps {
  session: DsaAssessmentSessionStart;
  onExit: () => void;
  onSubmit: (
    answers: Array<{
      canonicalProblemId: string;
      selectedPatternId: string;
      solvedOnPlatform?: boolean;
    }>
  ) => Promise<DsaAssessmentSubmitResponse>;
}

export function AssessmentModePanel({ session, onExit, onSubmit }: AssessmentModePanelProps) {
  const [selectedPatterns, setSelectedPatterns] = useState<Record<string, string>>({});
  const [solvedFlags, setSolvedFlags] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<DsaAssessmentSubmitResponse | null>(null);

  const allAnswered = session.questions.every((q) => Boolean(selectedPatterns[q.canonicalProblemId]));

  const handleSubmit = async () => {
    if (!allAnswered) return;
    setSubmitting(true);
    try {
      const payload = session.questions.map((q) => ({
        canonicalProblemId: q.canonicalProblemId,
        selectedPatternId: selectedPatterns[q.canonicalProblemId],
        solvedOnPlatform: Boolean(solvedFlags[q.canonicalProblemId]),
      }));
      const res = await onSubmit(payload);
      setResult(res);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E3DC] bg-white px-3.5 py-2 text-xs font-semibold text-[#111315] hover:border-[#0F766E]/40 cursor-pointer dark:border-white/15 dark:bg-[#1B222A] dark:text-white"
        >
          <ArrowLeft size={14} /> Exit Assessment
        </button>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0F766E]/30 bg-[#ECFDF5] px-3 py-1 text-xs font-bold text-[#0F766E] dark:border-teal-500/30 dark:bg-teal-950/40 dark:text-teal-300">
          <ShieldCheck size={14} /> Assessment Mode · Pattern Labels & Hints Hidden
        </span>
      </div>

      {!result ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#E5E3DC] bg-white p-5 dark:border-white/10 dark:bg-[#14191F]">
            <h2 className="text-lg font-bold text-[#111315] dark:text-white">
              Level 5 Mastery Assessment
            </h2>
            <p className="mt-1 text-xs text-[#5A5E66] dark:text-[#A6B0BD]">
              Identify the core algorithmic pattern for each problem independently without hints or pattern labels.
            </p>
          </div>

          {session.questions.map((q, idx) => (
            <div
              key={q.canonicalProblemId}
              className="rounded-2xl border border-[#E5E3DC] bg-white p-5 space-y-3 dark:border-white/10 dark:bg-[#14191F]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="rounded-lg bg-[#FAF9F6] px-2 py-0.5 text-xs font-bold text-[#5A5E66] border border-[#E5E3DC]">
                    Q{idx + 1}
                  </span>
                  <h3 className="text-sm font-bold text-[#111315] dark:text-white">{q.title}</h3>
                  <span className="rounded bg-[#FAF9F6] px-2 py-0.5 text-[10px] font-bold text-[#5A5E66] border border-[#E5E3DC]">
                    {q.difficulty}
                  </span>
                </div>
                <a
                  href={q.leetcodeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-[#0F766E]/25 bg-[#ECFDF5] px-2.5 py-1 text-xs font-semibold text-[#0F766E]"
                >
                  Open Problem <ExternalLink size={11} />
                </a>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {session.candidatePatterns.map((pat) => {
                  const active = selectedPatterns[q.canonicalProblemId] === pat.id;
                  return (
                    <button
                      key={pat.id}
                      type="button"
                      onClick={() =>
                        setSelectedPatterns((prev) => ({ ...prev, [q.canonicalProblemId]: pat.id }))
                      }
                      className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'border-[#0F766E] bg-[#ECFDF5] text-[#0F766E]'
                          : 'border-[#E5E3DC] bg-[#FAF9F6] text-[#111315] hover:border-[#0F766E]/40 dark:border-white/10 dark:bg-[#1B222A] dark:text-white'
                      }`}
                    >
                      {pat.title}
                    </button>
                  );
                })}
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-[#5A5E66] cursor-pointer dark:text-[#A6B0BD]">
                <input
                  type="checkbox"
                  checked={Boolean(solvedFlags[q.canonicalProblemId])}
                  onChange={(e) =>
                    setSolvedFlags((prev) => ({ ...prev, [q.canonicalProblemId]: e.target.checked }))
                  }
                  className="accent-[#0F766E]"
                />
                I also solved this problem on LeetCode independently
              </label>
            </div>
          ))}

          <button
            type="button"
            disabled={!allAnswered || submitting}
            onClick={() => void handleSubmit()}
            className="w-full rounded-xl bg-[#0F766E] py-3 text-sm font-semibold text-white hover:bg-[#0D625B] disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Grading Assessment...' : 'Submit Assessment'}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#0F766E]/30 bg-[#ECFDF5] p-5 dark:border-teal-500/30 dark:bg-teal-950/30">
            <h2 className="text-lg font-bold text-[#0F766E] dark:text-teal-300">
              Assessment Complete: {result.score}/{result.total} ({result.accuracy}% Accuracy)
            </h2>
            <p className="mt-1 text-xs text-[#111315] dark:text-[#E5E7EB]">
              Your pattern mastery states and readiness scores have been updated.
            </p>
          </div>

          {result.results.map((r) => (
            <div
              key={r.canonicalProblemId}
              className="rounded-2xl border border-[#E5E3DC] bg-white p-4 space-y-2 dark:border-white/10 dark:bg-[#14191F]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-[#111315] dark:text-white">{r.title}</span>
                {r.passed ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                    <CheckCircle2 size={14} /> Correct Pattern
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-600">
                    <XCircle size={14} /> Expected: {r.expectedPatternTitle}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#5A5E66] dark:text-[#A6B0BD]">
                <strong>Thinking Hint:</strong> {r.englishHint}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
