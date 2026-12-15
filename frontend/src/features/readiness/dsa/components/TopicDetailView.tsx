import { useState } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  HelpCircle,
  MessageSquare,
  PlayCircle,
  Youtube,
} from 'lucide-react';
import type { DsaTopicDetailResponse } from '../types';

export interface TopicDetailViewProps {
  detail: DsaTopicDetailResponse;
  onBack: () => void;
  onSelectPattern: (patternId: string) => void;
  onStartTopicAssessment?: () => void;
  onUpdateProblemStatus: (
    canonicalProblemId: string,
    status: 'not_started' | 'attempted' | 'solved' | 'revisit',
    usedHint?: boolean
  ) => Promise<void>;
}

export function TopicDetailView({
  detail,
  onBack,
  onSelectPattern,
  onStartTopicAssessment,
  onUpdateProblemStatus,
}: TopicDetailViewProps) {
  const { topic, subtopics } = detail;
  const inRouter = useInRouterContext();
  const [revealedHints, setRevealedHints] = useState<Record<string, boolean>>({});
  const [busyProblemId, setBusyProblemId] = useState<string | null>(null);

  const toggleHint = async (problemId: string, alreadyUsed: boolean) => {
    setRevealedHints((prev) => ({ ...prev, [problemId]: !prev[problemId] }));
    if (!revealedHints[problemId] && !alreadyUsed) {
      await onUpdateProblemStatus(problemId, 'attempted', true);
    }
  };

  const toggleSolved = async (problemId: string, currentStatus: string) => {
    setBusyProblemId(problemId);
    try {
      const nextStatus = currentStatus === 'solved' ? 'not_started' : 'solved';
      await onUpdateProblemStatus(problemId, nextStatus, false);
    } finally {
      setBusyProblemId(null);
    }
  };

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E3DC] bg-white px-3.5 py-2 text-xs font-semibold text-[#111315] hover:border-[#0F766E]/40 cursor-pointer dark:border-white/15 dark:bg-[#1B222A] dark:text-white"
      >
        <ArrowLeft size={14} /> Back to Roadmap Topics
      </button>

      {/* Topic Explanation Header (What / Why / Complexity / Striver Link) */}
      <section className="rounded-2xl border border-[#E5E3DC] bg-white p-5 sm:p-6 dark:border-white/10 dark:bg-[#14191F]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center rounded-lg border border-[#0F766E]/25 bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#0F766E] dark:border-teal-500/30 dark:bg-teal-950/40 dark:text-teal-300">
              Topic {String(topic.number).padStart(2, '0')}
            </span>
            <h2 className="text-2xl font-bold text-[#111315] dark:text-white">{topic.title}</h2>
            <p className="text-sm text-[#5A5E66] dark:text-[#A6B0BD]">{topic.shortDescription}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onStartTopicAssessment && (
              <button
                type="button"
                onClick={onStartTopicAssessment}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0D625B] cursor-pointer"
              >
                Assess {topic.title}
              </button>
            )}
            <a
              href={topic.striverPlaylistUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
            >
              <Youtube size={16} />
              Watch Striver {topic.title} Playlist
              <ExternalLink size={12} />
            </a>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] p-4 dark:border-white/10 dark:bg-white/5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F766E] dark:text-teal-300">
              What It Is
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#111315] dark:text-[#E5E7EB]">
              {topic.explanation.whatItIs}
            </p>
          </div>
          <div className="rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] p-4 dark:border-white/10 dark:bg-white/5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F766E] dark:text-teal-300">
              Why We Use It
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#111315] dark:text-[#E5E7EB]">
              {topic.explanation.whyWeUseIt}
            </p>
          </div>
          <div className="rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] p-4 dark:border-white/10 dark:bg-white/5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F766E] dark:text-teal-300">
              Why We Need It
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#111315] dark:text-[#E5E7EB]">
              {topic.explanation.whyWeNeedIt}
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] px-4 py-2.5 text-xs dark:border-white/10 dark:bg-white/5">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#111315] dark:text-white">
            <Clock size={14} className="text-[#0F766E]" />
            Time: <span className="font-normal text-[#5A5E66] dark:text-[#A6B0BD]">{topic.explanation.timeComplexitySummary}</span>
          </span>
          <span className="font-semibold text-[#111315] dark:text-white">
            Space: <span className="font-normal text-[#5A5E66] dark:text-[#A6B0BD]">{topic.explanation.spaceComplexitySummary}</span>
          </span>
        </div>
      </section>

      {/* Ordered Subtopics & Patterns */}
      <div className="space-y-6">
        {subtopics.map((subtopic) => (
          <section
            key={subtopic.id}
            className="rounded-2xl border border-[#E5E3DC] bg-white p-5 sm:p-6 dark:border-white/10 dark:bg-[#14191F]"
          >
            <div className="mb-4 border-b border-[#E5E3DC] pb-3 dark:border-white/10">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E] dark:text-teal-300">
                Subtopic {subtopic.order}
              </span>
              <h3 className="text-lg font-bold text-[#111315] dark:text-white">{subtopic.title}</h3>
              <p className="text-xs text-[#5A5E66] dark:text-[#A6B0BD]">{subtopic.description}</p>
            </div>

            <div className="space-y-4">
              {subtopic.patterns.map((pattern) => (
                <div
                  key={pattern.id}
                  className="rounded-2xl border border-[#E5E3DC] bg-[#FAF9F6] p-4 dark:border-white/10 dark:bg-[#1B222A]"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-base font-bold text-[#111315] dark:text-white">
                          {pattern.title}
                        </h4>
                        {pattern.mastery && (
                          <span className="rounded-full border border-[#0F766E]/25 bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#0F766E] dark:border-teal-500/30 dark:bg-teal-950/40 dark:text-teal-300">
                            {pattern.mastery.masteryState} · {pattern.mastery.problemsSolved}/{pattern.mastery.problemsTotal}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#5A5E66] dark:text-[#A6B0BD]">
                        {pattern.whatItIs}
                      </p>
                      <p className="mt-1 text-[11px] text-[#5A5E66] dark:text-[#A6B0BD]">
                        <strong className="text-[#111315] dark:text-white">Complexity:</strong>{' '}
                        {pattern.timeComplexity} · Space {pattern.spaceComplexity}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <a
                        href={pattern.striverVideoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                      >
                        <PlayCircle size={14} /> Striver Video
                      </a>
                      <button
                        type="button"
                        onClick={() => onSelectPattern(pattern.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0D625B] cursor-pointer"
                      >
                        Learn Pattern <ArrowRight size={13} />
                      </button>
                    </div>
                  </div>

                  {/* Essential & Practice Problems with LeetCode Links + English-Only Hint */}
                  {pattern.problems.length > 0 && (
                    <div className="mt-3 space-y-2 border-t border-[#E5E3DC] pt-3 dark:border-white/10">
                      {pattern.problems.map((prob) => {
                        const isSolved = prob.userStatus === 'solved';
                        const hintOpen = Boolean(revealedHints[prob.id]);
                        return (
                          <div
                            key={prob.id}
                            className="rounded-xl border border-[#E5E3DC] bg-white px-3 py-2.5 dark:border-white/10 dark:bg-[#14191F]"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <button
                                  type="button"
                                  disabled={busyProblemId === prob.id}
                                  onClick={() => void toggleSolved(prob.id, prob.userStatus)}
                                  aria-label={`Mark ${prob.title} as ${isSolved ? 'not started' : 'solved'}`}
                                  className={`flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer ${
                                    isSolved
                                      ? 'border-[#0F766E] bg-[#0F766E] text-white'
                                      : 'border-[#D5D3CA] bg-white hover:border-[#0F766E]'
                                  }`}
                                >
                                  {isSolved && <CheckCircle2 size={13} />}
                                </button>
                                <span
                                  className={`truncate text-xs font-semibold ${
                                    isSolved
                                      ? 'text-[#5A5E66] line-through'
                                      : 'text-[#111315] dark:text-white'
                                  }`}
                                >
                                  {prob.title}
                                </span>
                                <span
                                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                                    prob.difficulty === 'Hard'
                                      ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                                      : prob.difficulty === 'Medium'
                                        ? 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
                                        : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                                  }`}
                                >
                                  {prob.difficulty}
                                </span>
                              </div>

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => void toggleHint(prob.id, prob.hintUsedCount > 0)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5E3DC] bg-[#FAF9F6] px-2.5 py-1 text-[11px] font-semibold text-[#5A5E66] hover:border-[#0F766E]/40 hover:text-[#0F766E] cursor-pointer dark:border-white/15 dark:bg-white/5 dark:text-[#A6B0BD]"
                                >
                                  <HelpCircle size={12} />
                                  {hintOpen ? 'Hide Hint' : 'Hint'}
                                </button>
                                {(() => {
                                  const chatUrl = `/readiness/copilot?q=${encodeURIComponent(
                                    `Explain the intuition and thinking approach (without giving away full code) for "${prob.title}" (${prob.difficulty}) using the ${pattern.title} pattern.`
                                  )}`;
                                  const cls =
                                    'inline-flex items-center gap-1 rounded-lg border border-[#E5E3DC] bg-[#FAF9F6] px-2.5 py-1 text-[11px] font-semibold text-[#111315] hover:border-[#0F766E]/40 hover:text-[#0F766E] dark:border-white/15 dark:bg-white/5 dark:text-white';
                                  return inRouter ? (
                                    <Link to={chatUrl} className={cls}>
                                      <MessageSquare size={12} /> Explain in Chat
                                    </Link>
                                  ) : (
                                    <a href={chatUrl} className={cls}>
                                      <MessageSquare size={12} /> Explain in Chat
                                    </a>
                                  );
                                })()}
                                <a
                                  href={prob.leetcodeUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#0F766E]/25 bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-semibold text-[#0F766E] hover:bg-[#0F766E] hover:text-white transition-colors dark:border-teal-500/30 dark:bg-teal-950/40 dark:text-teal-300"
                                >
                                  LeetCode <ExternalLink size={11} />
                                </a>
                              </div>
                            </div>

                            {hintOpen && (
                              <div className="mt-2 rounded-lg border border-amber-200/80 bg-amber-50/70 px-3 py-2 text-xs leading-relaxed text-amber-950 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200">
                                <strong>Thinking Hint (No Spoiler):</strong> {prob.englishHint}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
