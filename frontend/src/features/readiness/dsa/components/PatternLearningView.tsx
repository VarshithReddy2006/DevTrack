import { useState } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Code2,
  Copy,
  ExternalLink,
  HelpCircle,
  MessageSquare,
  PlayCircle,
  RotateCcw,
} from 'lucide-react';
import type { DsaPatternDetailResponse } from '../types';

type PatternTab = 'learn' | 'templates' | 'practice' | 'revision';
type LangKey = 'python' | 'java' | 'cpp' | 'javascript';

export interface PatternLearningViewProps {
  detail: DsaPatternDetailResponse;
  onBackToTopic: () => void;
  onUpdateProblemStatus: (
    canonicalProblemId: string,
    status: 'not_started' | 'attempted' | 'solved' | 'revisit',
    usedHint?: boolean
  ) => Promise<void>;
}

export function PatternLearningView({
  detail,
  onBackToTopic,
  onUpdateProblemStatus,
}: PatternLearningViewProps) {
  const { pattern, topic, mastery, problems } = detail;
  const inRouter = useInRouterContext();
  const [tab, setTab] = useState<PatternTab>('learn');
  const [lang, setLang] = useState<LangKey>('python');
  const [copied, setCopied] = useState(false);
  const [revealedHints, setRevealedHints] = useState<Record<string, boolean>>({});

  const copyTemplate = async () => {
    try {
      await navigator.clipboard.writeText(pattern.templates[lang]);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard permission denial
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToTopic}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E3DC] bg-white px-3.5 py-2 text-xs font-semibold text-[#111315] hover:border-[#0F766E]/40 cursor-pointer dark:border-white/15 dark:bg-[#1B222A] dark:text-white"
        >
          <ArrowLeft size={14} /> Back to {topic?.title ?? 'Topic'}
        </button>

        <a
          href={pattern.striverVideoUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
        >
          <PlayCircle size={15} /> Striver Video Walkthrough <ExternalLink size={12} />
        </a>
      </div>

      {/* Header */}
      <div className="rounded-2xl border border-[#E5E3DC] bg-white p-5 dark:border-white/10 dark:bg-[#14191F]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#111315] dark:text-white">{pattern.title}</h2>
            <p className="mt-1 text-sm text-[#5A5E66] dark:text-[#A6B0BD]">{pattern.whatItIs}</p>
          </div>
          {mastery && (
            <div className="rounded-xl border border-[#0F766E]/25 bg-[#ECFDF5] px-3.5 py-2 text-right dark:border-teal-500/30 dark:bg-teal-950/40">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E] dark:text-teal-300">
                {mastery.masteryState}
              </p>
              <p className="text-xs font-semibold text-[#111315] tabular-nums dark:text-white">
                {mastery.problemsSolved}/{mastery.problemsTotal} solved · Score {mastery.masteryScore}%
              </p>
            </div>
          )}
        </div>

        {/* Clean Tabs */}
        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#E5E3DC] pt-3 dark:border-white/10">
          {(
            [
              { id: 'learn', label: 'Overview & Learn' },
              { id: 'templates', label: 'Algorithm Templates' },
              { id: 'practice', label: `Practice & Essential (${problems.length})` },
              { id: 'revision', label: 'Revision & Pitfalls' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                tab === item.id
                  ? 'bg-[#0F766E] text-white'
                  : 'bg-[#FAF9F6] text-[#5A5E66] hover:bg-[#EFECE4] dark:bg-white/5 dark:text-[#A6B0BD]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      {tab === 'learn' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E5E3DC] bg-white p-5 space-y-3 dark:border-white/10 dark:bg-[#14191F]">
            <h3 className="text-sm font-bold text-[#111315] dark:text-white">Why & When to Use</h3>
            <p className="text-xs leading-relaxed text-[#5A5E66] dark:text-[#A6B0BD]">{pattern.whyItExists}</p>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">Use When</p>
              <ul className="mt-1 list-disc pl-4 text-xs text-[#111315] space-y-1 dark:text-[#E5E7EB]">
                {pattern.whenToUse.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-rose-600">Avoid When</p>
              <ul className="mt-1 list-disc pl-4 text-xs text-[#5A5E66] space-y-1 dark:text-[#A6B0BD]">
                {pattern.whenNotToUse.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E5E3DC] bg-white p-5 space-y-3 dark:border-white/10 dark:bg-[#14191F]">
            <h3 className="text-sm font-bold text-[#111315] dark:text-white">Dry Run & Optimization</h3>
            <div className="rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] p-3 text-xs dark:border-white/10 dark:bg-white/5">
              <strong className="text-[#111315] dark:text-white">Brute Force:</strong>{' '}
              <span className="text-[#5A5E66] dark:text-[#A6B0BD]">{pattern.bruteForce}</span>
            </div>
            <div className="rounded-xl border border-[#0F766E]/25 bg-[#ECFDF5]/60 p-3 text-xs dark:border-teal-500/30 dark:bg-teal-950/30">
              <strong className="text-[#0F766E] dark:text-teal-300">Optimized:</strong>{' '}
              <span className="text-[#111315] dark:text-[#E5E7EB]">{pattern.optimizedApproach}</span>
            </div>
            <div className="rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] p-3 font-mono text-[11px] text-[#111315] dark:border-white/10 dark:bg-white/5 dark:text-[#E5E7EB]">
              {pattern.visualDryRun}
            </div>
            <p className="text-xs text-[#5A5E66] dark:text-[#A6B0BD]">
              <strong>Time:</strong> {pattern.timeComplexity} · <strong>Space:</strong> {pattern.spaceComplexity}
            </p>
          </div>
        </div>
      )}

      {tab === 'templates' && (
        <div className="rounded-2xl border border-[#E5E3DC] bg-white p-5 dark:border-white/10 dark:bg-[#14191F]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Code2 size={16} className="text-[#0F766E]" />
              {(['python', 'java', 'cpp', 'javascript'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setLang(key)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold uppercase cursor-pointer ${
                    lang === key
                      ? 'bg-[#0F766E] text-white'
                      : 'bg-[#FAF9F6] text-[#5A5E66] hover:bg-[#EFECE4] dark:bg-white/5 dark:text-[#A6B0BD]'
                  }`}
                >
                  {key === 'cpp' ? 'C++' : key}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void copyTemplate()}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5E3DC] bg-[#FAF9F6] px-2.5 py-1 text-xs font-semibold text-[#111315] cursor-pointer dark:border-white/15 dark:bg-white/5 dark:text-white"
            >
              <Copy size={12} /> {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <pre className="overflow-x-auto rounded-xl bg-[#0D3532] p-4 text-xs leading-relaxed text-emerald-50">
            <code>{pattern.templates[lang]}</code>
          </pre>
        </div>
      )}

      {tab === 'practice' && (
        <div className="space-y-3 rounded-2xl border border-[#E5E3DC] bg-white p-5 dark:border-white/10 dark:bg-[#14191F]">
          {problems.map((prob) => {
            const solved = prob.userStatus === 'solved';
            const hintOpen = Boolean(revealedHints[prob.id]);
            return (
              <div
                key={prob.id}
                className="rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] p-3.5 dark:border-white/10 dark:bg-[#1B222A]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        void onUpdateProblemStatus(prob.id, solved ? 'not_started' : 'solved', false)
                      }
                      aria-label={`Toggle ${prob.title} solved`}
                      className={`flex size-5 items-center justify-center rounded-md border cursor-pointer ${
                        solved ? 'border-[#0F766E] bg-[#0F766E] text-white' : 'border-[#D5D3CA] bg-white'
                      }`}
                    >
                      {solved && <CheckCircle2 size={13} />}
                    </button>
                    <span className="text-sm font-semibold text-[#111315] dark:text-white">{prob.title}</span>
                    <span className="rounded bg-white px-2 py-0.5 text-[10px] font-bold text-[#5A5E66] border border-[#E5E3DC]">
                      {prob.difficulty}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setRevealedHints((prev) => ({ ...prev, [prob.id]: !prev[prob.id] }));
                        if (!hintOpen && prob.hintUsedCount === 0) {
                          void onUpdateProblemStatus(prob.id, 'attempted', true);
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E5E3DC] bg-white px-2.5 py-1 text-xs font-semibold text-[#5A5E66] hover:text-[#0F766E] cursor-pointer"
                    >
                      <HelpCircle size={13} /> {hintOpen ? 'Hide Hint' : 'English Hint'}
                    </button>
                    {(() => {
                      const chatUrl = `/readiness/copilot?q=${encodeURIComponent(
                        `Explain the intuition and thinking approach (without giving away full code) for "${prob.title}" (${prob.difficulty}) using the ${pattern.title} pattern.`
                      )}`;
                      const cls =
                        'inline-flex items-center gap-1 rounded-lg border border-[#E5E3DC] bg-white px-2.5 py-1 text-xs font-semibold text-[#111315] hover:border-[#0F766E]/40 hover:text-[#0F766E]';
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
                    <button
                      type="button"
                      onClick={() => void onUpdateProblemStatus(prob.id, 'revisit', false)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E5E3DC] bg-white px-2.5 py-1 text-xs font-semibold text-[#5A5E66] hover:text-amber-700 cursor-pointer"
                    >
                      <RotateCcw size={12} /> Revisit
                    </button>
                    <a
                      href={prob.leetcodeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0F766E] px-3 py-1 text-xs font-semibold text-white hover:bg-[#0D625B]"
                    >
                      LeetCode <ExternalLink size={12} />
                    </a>
                  </div>
                </div>
                {hintOpen && (
                  <p className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs text-amber-950">
                    <strong>Hint (General English):</strong> {prob.englishHint}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === 'revision' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E5E3DC] bg-white p-5 dark:border-white/10 dark:bg-[#14191F]">
            <h3 className="text-sm font-bold text-[#111315] dark:text-white">Edge Cases</h3>
            <ul className="mt-2 list-disc pl-4 text-xs text-[#5A5E66] space-y-1.5 dark:text-[#A6B0BD]">
              {pattern.edgeCases.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-[#E5E3DC] bg-white p-5 dark:border-white/10 dark:bg-[#14191F]">
            <h3 className="text-sm font-bold text-rose-700 dark:text-rose-300">Common Mistakes</h3>
            <ul className="mt-2 list-disc pl-4 text-xs text-[#5A5E66] space-y-1.5 dark:text-[#A6B0BD]">
              {pattern.commonMistakes.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
