import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, Clock, Download, RefreshCw, Shuffle } from 'lucide-react';
import { useDSAIntelligence, useSyncDSAIntelligence } from '../../features/readiness/hooks/useDSAIntelligence';
import { computeStriverProgress, DsaPatternFlowSection } from '../../features/readiness/components/DsaPatternFlowSection';
import { DsaCurriculumSection } from '../../features/readiness/dsa/components/DsaCurriculumSection';
import { RevisionNoteViewerModal } from '../../features/readiness/components/RevisionNoteViewerModal';
import { DSA_FALLBACK_REVISION_ENTRY } from '../../features/readiness/dsaPatternCatalog';
import { formatTopicLabel } from '../../features/readiness/dsaTopicCatalog';
import { useDsaPractice } from '../../features/readiness/useDsaPractice';
import { triggerBlobDownload } from '../../features/readiness/utils/conceptHelpers';
import { readinessService } from '../../services/readinessService';
import { useUserStore } from '../../store/userStore';
import type { DsaIntelligenceResponse, DsaTopicAnalysisItem } from '../../features/readiness/services/dsaIntelligenceService';

const card = 'rounded-2xl border border-[rgba(17,19,21,0.09)] bg-white p-5 shadow-[0_10px_30px_-24px_rgba(17,19,21,0.18)] dark:border-white/10 dark:bg-[#14191F] sm:p-6';
const muted = 'text-sm text-[#5A5E66] dark:text-[#A6B0BD]';
const secondaryBtn = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[rgba(17,19,21,0.12)] bg-white px-3.5 py-2 text-sm font-semibold text-[#111315] transition-colors hover:border-[#0F766E]/40 hover:bg-[#F6F5F1] disabled:opacity-50 dark:border-white/15 dark:bg-[#1B222A] dark:text-[#F3F5F7] dark:hover:bg-[#232B35]';
const primaryBtn = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0D625B] disabled:opacity-50';
const number = new Intl.NumberFormat();

type View = 'overview' | 'topics' | 'patterns' | 'curriculum';

const TOPIC_TARGET = 25;

function platformLabel(name: string): string {
  if (name === 'leetcode') return 'LeetCode';
  if (name === 'codeforces') return 'Codeforces';
  if (name === 'codechef') return 'CodeChef';
  return name;
}

function difficultyBadgeClass(difficulty: string): string {
  if (difficulty === 'Hard') return 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300';
  if (difficulty === 'Medium') return 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300';
  return 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300';
}

function ReadinessRing({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative flex size-24 shrink-0 items-center justify-center">
      <svg className="size-24 -rotate-90" viewBox="0 0 96 96" aria-hidden="true">
        <circle cx="48" cy="48" r={radius} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="8" />
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="none"
          stroke="#10B981"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-2xl font-bold tracking-tight tabular-nums text-white">{clamped}</span>
        <span className="text-[10px] font-medium text-teal-100/80">/ 100</span>
      </div>
    </div>
  );
}

function TopicMasteryBar({ row }: { row: DsaTopicAnalysisItem }) {
  const target = Math.max(TOPIC_TARGET, row.solved);
  const diff = row.isEstimatedDifficulty ? undefined : row.difficulty;
  const known = (diff?.easy ?? 0) + (diff?.medium ?? 0) + (diff?.hard ?? 0);

  if (diff && known > 0) {
    const easyPct = (diff.easy / target) * 100;
    const medPct = (diff.medium / target) * 100;
    const hardPct = (diff.hard / target) * 100;
    const restPct = Math.max(0, ((row.solved - known) / target) * 100);
    return (
      <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#EFECE4] dark:bg-white/10" aria-hidden="true">
        <span className="bg-emerald-500" style={{ width: `${easyPct}%` }} />
        <span className="bg-amber-400" style={{ width: `${medPct}%` }} />
        <span className="bg-rose-500" style={{ width: `${hardPct}%` }} />
        {restPct > 0 && <span className="bg-teal-500/70" style={{ width: `${restPct}%` }} />}
      </div>
    );
  }

  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-[#EFECE4] dark:bg-white/10" aria-hidden="true">
      <div className="h-full rounded-full bg-[#0F766E]" style={{ width: `${Math.min(100, Math.round(row.mastery))}%` }} />
    </div>
  );
}

function OverviewAndNextAction({
  data,
  practice,
  striverProgress,
  onSelectTopics,
  onSelectPatterns,
}: {
  data: DsaIntelligenceResponse;
  practice: ReturnType<typeof useDsaPractice>;
  striverProgress: { completed: number; total: number };
  onSelectTopics: () => void;
  onSelectPatterns: (topic?: string) => void;
}) {
  const { easy, medium, hard, unknown, total } = data.difficultyDistribution;
  const remaining = unknown ?? Math.max(0, total - easy - medium - hard);
  const counts = [
    { label: 'Easy', value: easy, color: 'bg-emerald-400' },
    { label: 'Medium', value: medium, color: 'bg-amber-400' },
    { label: 'Hard', value: hard, color: 'bg-rose-400' },
    ...(remaining > 0 ? [{ label: 'Unclassified', value: remaining, color: 'bg-slate-400' }] : []),
  ];

  const question = practice.assigned;
  const weakSet = new Set(data.weakTopics.map(t => t.topic));
  const priorityTopics = [...data.weakTopics, ...data.strongTopics]
    .sort((a, b) => a.mastery - b.mastery || a.solved - b.solved)
    .slice(0, 6);

  const striverPct = striverProgress.total > 0
    ? Math.round((striverProgress.completed / striverProgress.total) * 100)
    : 0;

  return (
    <div className="space-y-6">
      <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
        {/* Hero Score & Difficulty Breakdown */}
        <section className="flex flex-col justify-between gap-6 rounded-2xl bg-[#0D3532] p-6 text-white shadow-[0_20px_45px_-28px_rgba(13,53,50,0.8)] sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <ReadinessRing score={data.readinessScore} />
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-300">DSA Readiness Score</p>
                <div className="mt-2 space-y-1 text-xs text-teal-100/90">
                  <p>Consistency: <span className="font-semibold text-white tabular-nums">{Math.round(data.consistencyScore)}/100</span></p>
                  <p>Hard Velocity: <span className="font-semibold text-white tabular-nums">{Math.round(data.hardProgressScore)}/100</span></p>
                </div>
              </div>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-3xl font-bold tracking-tight tabular-nums">{number.format(total)}</p>
              <p className="text-xs text-teal-100/80">Total Solved</p>
            </div>
          </div>

          <div>
            {total > 0 && (
              <div className="flex h-2.5 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
                {counts.map(({ label, value, color }) => (
                  <span key={label} className={color} style={{ width: `${(value / total) * 100}%` }} />
                ))}
              </div>
            )}
            <dl className="mt-3.5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {counts.map(({ label, value, color }) => (
                <div key={label} className="flex items-center gap-2 text-xs">
                  <span className={`inline-block size-2 shrink-0 rounded-full ${color}`} aria-hidden="true" />
                  <dt className="text-teal-100/80">{label}:</dt>
                  <dd className="font-semibold text-white tabular-nums">{number.format(value)}</dd>
                </div>
              ))}
            </dl>
            {data.codeforcesRatingBands && (
              <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3 text-[11px]">
                <span className="font-semibold uppercase tracking-wider text-teal-200/80">Codeforces Bands</span>
                {(['800-1100', '1200-1400', '1500-1700', '1800+'] as const).map(band => (
                  <span key={band} className="rounded-md bg-white/10 px-2 py-0.5 font-medium text-white tabular-nums">
                    {band}: {number.format(data.codeforcesRatingBands![band])}
                  </span>
                ))}
                {data.codeforcesRatingBands.unrated > 0 && (
                  <span className="rounded-md bg-white/10 px-2 py-0.5 font-medium text-teal-100/80 tabular-nums">
                    Unrated: {number.format(data.codeforcesRatingBands.unrated)}
                  </span>
                )}
              </div>
            )}
            {typeof data.identifiedSolved === 'number' && total > 0 && data.identifiedSolved < total && (
              <p className="mt-3 text-[11px] text-teal-100/70">
                {number.format(data.identifiedSolved)} of {number.format(total)} solves have detailed problem records indexed.
              </p>
            )}
          </div>
        </section>

        {/* Next Recommended Problem */}
        <section className={`${card} flex flex-col justify-between`}>
          {question ? (
            <>
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#5A5E66] dark:text-[#8C98A8]">
                    Next Recommended Problem
                  </span>
                  <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${difficultyBadgeClass(question.difficulty)}`}>
                    {formatTopicLabel(question.topic)} · {question.difficulty}
                  </span>
                </div>
                <h2 className="mt-3 text-2xl font-bold tracking-tight text-[#111315] dark:text-[#F3F5F7]">
                  {question.title}
                </h2>
                <p className="mt-2 inline-flex items-center rounded-lg bg-[#ECFDF5] px-2.5 py-1 text-xs font-medium text-[#0F766E] dark:bg-emerald-500/15 dark:text-emerald-300">
                  {data.nextTopics.includes(question.topic)
                    ? `Closes priority gap in ${formatTopicLabel(question.topic)}`
                    : `Recommended next in ${formatTopicLabel(question.topic)}`}
                </p>
              </div>

              <div className="mt-5 space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <a className={primaryBtn} href={question.url} target="_blank" rel="noreferrer">
                    Solve problem <ArrowUpRight size={15} />
                  </a>
                  <Link
                    className={secondaryBtn}
                    to={`/focus?mission=${encodeURIComponent(question.title)}&duration=25&mode=dsa`}
                  >
                    <Clock size={15} /> 25m Focus Sprint
                  </Link>
                  <button
                    type="button"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-[#5A5E66] hover:text-[#111315] disabled:opacity-40 dark:text-[#A6B0BD] dark:hover:text-white"
                    disabled={!practice.canSwap}
                    onClick={() => practice.dismiss('skipped')}
                  >
                    <Shuffle size={14} /> Swap
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-medium text-[#5A5E66] dark:text-[#A6B0BD]">
                  <button type="button" className="hover:text-[#0F766E] hover:underline" onClick={() => practice.dismiss('solved')}>
                    Mark already solved
                  </button>
                  <button type="button" className="hover:text-[#0F766E] hover:underline" onClick={() => onSelectPatterns(question.topic)}>
                    Review pattern template
                  </button>
                </div>
                {practice.priority.filter(t => t !== question.topic).length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 border-t border-[rgba(17,19,21,0.06)] pt-3 dark:border-white/10">
                    <span className="text-[11px] font-medium text-[#5A5E66] dark:text-[#8C98A8]">Up next:</span>
                    {practice.priority.filter(t => t !== question.topic).slice(0, 3).map(t => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => practice.select(t)}
                        className="rounded-lg bg-[#FAF9F6] px-2 py-1 text-[11px] font-semibold text-[#111315] hover:bg-[#ECFDF5] hover:text-[#0F766E] dark:bg-[#1B222A] dark:text-[#D5DCE4] dark:hover:text-[#34D399]"
                      >
                        {formatTopicLabel(t)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#5A5E66]">Next Recommended Problem</p>
              <h2 className="text-xl font-bold">Practice pool complete</h2>
              <p className={muted}>All curated problems for your active queue have been solved or skipped.</p>
              <button type="button" className={secondaryBtn} onClick={() => onSelectPatterns()}>
                Open Pattern Flow <ArrowRight size={15} />
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Topic Mastery Matrix Preview */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-[#5A5E66] dark:text-[#8C98A8]">
            Topic Mastery Matrix
          </h2>
          <button
            type="button"
            onClick={onSelectTopics}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:underline dark:text-[#34D399]"
          >
            View all topics <ArrowRight size={14} />
          </button>
        </div>

        {priorityTopics.length > 0 ? (
          <div className="grid gap-3.5 md:grid-cols-2">
            {priorityTopics.map(row => {
              const isWeak = weakSet.has(row.topic) || row.mastery < 45;
              const isStrong = !isWeak && row.mastery >= 75;
              return (
                <div key={row.topic} className={`${card} flex flex-col justify-between gap-3 p-4 sm:p-5`}>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <h3 className="truncate text-sm font-bold text-[#111315] dark:text-[#F3F5F7]">
                        {formatTopicLabel(row.topic)}
                      </h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          isWeak
                            ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                            : isStrong
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                              : 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-300'
                        }`}
                      >
                        {Math.round(row.mastery)}%{isWeak ? ' · Focus' : isStrong ? ' · Strong' : ''}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => practice.select(row.topic)}
                      className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#0F766E] hover:underline dark:text-[#34D399]"
                    >
                      Practice <ArrowRight size={13} />
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    <TopicMasteryBar row={row} />
                    <p className="text-xs text-[#5A5E66] dark:text-[#A6B0BD] tabular-nums">
                      {number.format(row.solved)} / {TOPIC_TARGET} target solves
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className={card}>
            <p className={muted}>Sync your LeetCode or Codeforces account in <Link to="/profile" className="underline">Profile</Link> to populate topic mastery.</p>
          </div>
        )}
      </section>

      {/* Striver A2Z & Pattern Progress Strip */}
      <section className={`${card} flex flex-wrap items-center justify-between gap-4 py-4`}>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#5A5E66] dark:text-[#8C98A8]">
              Striver A2Z &amp; Pattern Progress
            </span>
            <span className="text-xs font-semibold text-[#111315] dark:text-[#F3F5F7] tabular-nums">
              {striverProgress.completed} / {striverProgress.total} checkpoints
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[#EFECE4] dark:bg-white/10" aria-hidden="true">
            <div className="h-full rounded-full bg-[#10B981]" style={{ width: `${striverPct}%` }} />
          </div>
        </div>
        <button
          type="button"
          onClick={() => onSelectPatterns()}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F766E] hover:underline dark:text-[#34D399]"
        >
          Continue Pattern Flow <ArrowRight size={15} />
        </button>
      </section>
    </div>
  );
}

function TopicMasteryView({
  data,
  onPracticeTopic,
  onReviewPattern,
}: {
  data: DsaIntelligenceResponse;
  onPracticeTopic: (topic: string) => void;
  onReviewPattern: (topic: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('priority');
  const weakSet = new Set(data.weakTopics.map(t => t.topic));
  const rows = [...data.weakTopics, ...data.strongTopics]
    .filter(row => formatTopicLabel(row.topic).toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) =>
      sort === 'count'
        ? b.solved - a.solved
        : sort === 'name'
          ? formatTopicLabel(a.topic).localeCompare(formatTopicLabel(b.topic))
          : a.mastery - b.mastery || a.solved - b.solved
    );

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Topic Mastery Matrix</h2>
          <p className={muted}>Counts reflect available problem tags. Multi-tag solves count toward each matching topic.</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <input
            aria-label="Search topics"
            className="min-h-10 min-w-48 rounded-xl border border-[rgba(17,19,21,0.12)] bg-white px-3.5 text-sm text-[#111315] placeholder:text-[#5A5E66] dark:border-white/15 dark:bg-[#1B222A] dark:text-[#F3F5F7]"
            type="search"
            placeholder="Search topics..."
            value={search}
            onChange={event => setSearch(event.target.value)}
          />
          <select
            aria-label="Sort topics"
            className={secondaryBtn}
            value={sort}
            onChange={event => setSort(event.target.value)}
          >
            <option value="priority">Least coverage first</option>
            <option value="count">Most solved first</option>
            <option value="name">Topic name</option>
          </select>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className={card}><p className={muted}>No topics match your search.</p></div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {rows.map(row => {
            const diff = row.isEstimatedDifficulty ? undefined : row.difficulty;
            const known = (diff?.easy ?? 0) + (diff?.medium ?? 0) + (diff?.hard ?? 0);
            const examples = data.topicExamples?.[row.topic] ?? [];
            const isWeak = weakSet.has(row.topic) || row.mastery < 45;
            return (
              <div key={row.topic} className={`${card} flex flex-col justify-between gap-4`}>
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-[#111315] dark:text-[#F3F5F7]">
                        {formatTopicLabel(row.topic)}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#5A5E66] dark:text-[#A6B0BD] tabular-nums">
                        {row.solved > 0 ? `${number.format(row.solved)} / ${TOPIC_TARGET} target solves` : 'Limited solve history'}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        isWeak
                          ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                          : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                      }`}
                    >
                      {Math.round(row.mastery)}%{row.tier ? ` · ${row.tier}` : ''}
                    </span>
                  </div>

                  <TopicMasteryBar row={row} />

                  <p className="text-xs text-[#5A5E66] dark:text-[#A6B0BD]">
                    {diff && known > 0
                      ? `Easy ${diff.easy} · Medium ${diff.medium} · Hard ${diff.hard}`
                      : 'Individual difficulty breakdown unavailable for older solves.'}
                  </p>

                  {examples.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {examples.slice(0, 3).map(ex => (
                        <a
                          key={ex.url}
                          href={ex.url}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-lg border border-[rgba(17,19,21,0.08)] bg-[#FAF9F6] px-2 py-1 text-[11px] font-medium text-[#111315] hover:border-[#0F766E]/40 dark:border-white/10 dark:bg-[#1B222A] dark:text-[#D5DCE4]"
                        >
                          {ex.title}
                        </a>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 border-t border-[rgba(17,19,21,0.06)] pt-3 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => onPracticeTopic(row.topic)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:underline dark:text-[#34D399]"
                  >
                    Practice topic <ArrowRight size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onReviewPattern(row.topic)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#5A5E66] hover:text-[#111315] hover:underline dark:text-[#A6B0BD] dark:hover:text-white"
                  >
                    View pattern
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default function DSAIntelligencePage() {
  const [params, setParams] = useSearchParams();
  const topic = params.get('topic')?.trim();
  const tab = params.get('tab');
  const view: View = topic || tab === 'patterns' ? 'patterns' : tab === 'curriculum' ? 'curriculum' : tab === 'topics' ? 'topics' : 'overview';

  const navigate = (next: View, selectedTopic?: string) => {
    const nextParams = new URLSearchParams(params);
    if (next === 'overview') nextParams.delete('tab');
    else nextParams.set('tab', next);
    if (selectedTopic) nextParams.set('topic', selectedTopic);
    else nextParams.delete('topic');
    setParams(nextParams);
  };

  const { user } = useUserStore();
  const query = useDSAIntelligence();
  const sync = useSyncDSAIntelligence();
  const [pdfOpen, setPdfOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [pdfError, setPdfError] = useState(false);

  const catalog = useQuery({
    queryKey: ['revisionNotesCatalog'],
    queryFn: ({ signal }) => readinessService.getRevisionNotesCatalog({ signal }),
    staleTime: 5 * 60_000,
    retry: false,
  });
  const subject = catalog.data?.find(entry => entry.slug === 'dsa') ?? DSA_FALLBACK_REVISION_ENTRY;

  async function downloadPdf() {
    setDownloading(true);
    setPdfError(false);
    try {
      const { blob, filename } = await readinessService.fetchRevisionNotePdf('dsa', 'attachment');
      triggerBlobDownload(blob, filename);
    } catch {
      setPdfError(true);
    } finally {
      setDownloading(false);
    }
  }

  const data = query.data;
  const refreshing = sync.isPending || query.isFetching;
  const refreshError = !refreshing && (sync.isError || query.isError || Boolean(data?.failedSources));
  const topicCount = data ? data.weakTopics.length + data.strongTopics.length : 0;
  const striverProgress = computeStriverProgress(data?.solvedProblemKeys);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 pb-16 pt-7 text-[#111315] dark:text-[#F3F5F7] sm:px-7">
      <Link to="/readiness" className={`inline-flex items-center gap-2 ${muted} hover:underline`}>
        <ArrowLeft size={16} /> Readiness
      </Link>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">DSA Readiness</h1>
          <p className={`mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 ${muted}`}>
            {data?.platformBreakdown && data.platformBreakdown.length > 0 && (
              <span>
                Synced:{' '}
                {data.platformBreakdown
                  .map(item => `${platformLabel(item.platform)} (${number.format(item.solved)})`)
                  .join(' · ')}
              </span>
            )}
            {data?.lastUpdated && (
              <span>
                {data?.platformBreakdown?.length ? '· ' : 'Latest sync '}
                <time dateTime={data.lastUpdated}>
                  {new Date(data.lastUpdated).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                </time>
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button type="button" className={secondaryBtn} onClick={() => setPdfOpen(true)}>
            <BookOpen size={15} /> DSA Handbook PDF
          </button>
          <button
            type="button"
            className={secondaryBtn}
            onClick={() => void downloadPdf()}
            disabled={downloading}
            aria-label="Download DSA PDF"
          >
            <Download size={15} /> {downloading ? 'Downloading…' : 'PDF'}
          </button>
          <button type="button" className={primaryBtn} disabled={refreshing} onClick={() => sync.mutate()}>
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : undefined} />
            {refreshing ? 'Syncing…' : 'Sync Now'}
          </button>
        </div>
      </header>

      <nav aria-label="DSA Readiness views" className="inline-flex flex-wrap gap-1 rounded-xl bg-[#EFECE4]/80 p-1 dark:bg-[#1B222A]">
        {([
          ['overview', 'Overview & Next Action'],
          ['curriculum', 'Pattern Mastery Roadmap'],
          ['topics', topicCount > 0 ? `Topic Mastery (${topicCount})` : 'Topic Mastery'],
          ['patterns', `Pattern & Striver Flow (${striverProgress.completed}/${striverProgress.total})`],
        ] as Array<[View, string]>).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-current={view === value ? 'page' : undefined}
            className={`min-h-9 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-all ${
              view === value
                ? 'bg-white text-[#0F766E] shadow-xs dark:bg-[#14191F] dark:text-[#34D399]'
                : `${muted} hover:text-[#111315] dark:hover:text-white`
            }`}
            onClick={() => navigate(value)}
          >
            {label}
          </button>
        ))}
      </nav>

      {refreshError && (
        <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">
          {data ? 'Some DSA data could not be refreshed. Showing the latest available records.' : 'Could not load DSA data. Use Sync Now to try again.'}
        </p>
      )}
      {!refreshError && Boolean(data?.pendingSources) && (
        <p role="status" className={muted}>Some connected accounts are awaiting their first sync.</p>
      )}
      {!refreshError && Boolean(data?.staleSources) && (
        <p role="status" className={muted}>Some solve data is at least a week old. Click Sync Now to get the latest counts.</p>
      )}
      {pdfError && <p role="alert" className={muted}>Could not download the DSA PDF. Try again.</p>}

      {view === 'curriculum' && <DsaCurriculumSection />}

      {view === 'patterns' && (
        <DsaPatternFlowSection
          selectedTopicSlug={topic}
          solvedProblemKeys={data?.solvedProblemKeys}
          onViewPdf={() => setPdfOpen(true)}
          onDownloadPdf={() => void downloadPdf()}
          isDownloadingPdf={downloading}
        />
      )}

      {view !== 'patterns' && view !== 'curriculum' && !data && query.isLoading && (
        <p className={card} role="status">Loading DSA readiness…</p>
      )}

      {view !== 'patterns' && view !== 'curriculum' && data && (
        <ReadinessBody
          key={user?.id}
          userId={user?.id}
          data={data}
          view={view}
          striverProgress={striverProgress}
          navigate={navigate}
        />
      )}

      <RevisionNoteViewerModal subject={pdfOpen ? subject : null} initialTab="pdf" onClose={() => setPdfOpen(false)} />
    </div>
  );
}

function ReadinessBody({
  userId,
  data,
  view,
  striverProgress,
  navigate,
}: {
  userId?: string;
  data: DsaIntelligenceResponse;
  view: 'overview' | 'topics';
  striverProgress: { completed: number; total: number };
  navigate: (view: View, topic?: string) => void;
}) {
  const practice = useDsaPractice(userId, data);

  if (view === 'topics') {
    return (
      <TopicMasteryView
        data={data}
        onPracticeTopic={(topicSlug) => {
          practice.select(topicSlug);
          navigate('overview');
        }}
        onReviewPattern={(topicSlug) => navigate('patterns', topicSlug)}
      />
    );
  }

  return (
    <OverviewAndNextAction
      data={data}
      practice={practice}
      striverProgress={striverProgress}
      onSelectTopics={() => navigate('topics')}
      onSelectPatterns={(topicSlug) => navigate('patterns', topicSlug)}
    />
  );
}
