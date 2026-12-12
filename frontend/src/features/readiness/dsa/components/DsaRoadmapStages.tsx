import { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, Compass, Search, Sparkles, Youtube } from 'lucide-react';
import type {
  DsaCurriculumOverviewResponse,
  DsaTopicSummaryCard,
} from '../types';

function masteryBadgeStyle(status: string): string {
  switch (status) {
    case 'Mastered':
      return 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300';
    case 'Proficient':
    case 'Developing':
      return 'border-teal-200 bg-[#ECFDF5] text-[#0F766E] dark:border-teal-500/30 dark:bg-teal-500/15 dark:text-teal-300';
    case 'Needs Revision':
      return 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300';
    case 'Practicing':
    case 'Learning':
      return 'border-slate-200 bg-slate-100 text-slate-700 dark:border-white/15 dark:bg-white/10 dark:text-slate-300';
    default:
      return 'border-[#E5E3DC] bg-[#FAF9F6] text-[#5A5E66] dark:border-white/10 dark:bg-white/5 dark:text-[#A6B0BD]';
  }
}

export interface DsaRoadmapStagesProps {
  overview: DsaCurriculumOverviewResponse;
  onSelectTopic: (topicId: string) => void;
  onSelectPattern: (topicId: string, patternId: string) => void;
  onStartAssessment?: () => void;
}

export function DsaRoadmapStages({
  overview,
  onSelectTopic,
  onSelectPattern,
  onStartAssessment,
}: DsaRoadmapStagesProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const { summary, stages, topics, recommendations } = overview;
  const topRecommendation = recommendations[0] ?? null;

  const filteredTopics = useMemo(() => {
    const q = search.trim().toLowerCase();
    return topics.filter((topic) => {
      if (statusFilter !== 'all' && topic.masteryStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        topic.title.toLowerCase().includes(q) ||
        topic.shortDescription.toLowerCase().includes(q) ||
        (topic.recommendedNextPattern?.title.toLowerCase().includes(q) ?? false)
      );
    });
  }, [topics, search, statusFilter]);

  const coreStages = stages.filter((s) => !s.isAdvanced);
  const advancedStage = stages.find((s) => s.isAdvanced);

  const renderTopicCard = (topic: DsaTopicSummaryCard) => (
    <div
      key={topic.id}
      className="group flex flex-col justify-between rounded-2xl border border-[#E5E3DC] bg-white p-5 shadow-xs transition-all hover:border-[#0F766E]/45 hover:shadow-md dark:border-white/10 dark:bg-[#14191F]"
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex items-center rounded-lg border border-[#E5E3DC] bg-[#FAF9F6] px-2 py-0.5 text-[11px] font-bold text-[#5A5E66] tabular-nums dark:border-white/10 dark:bg-white/5 dark:text-[#A6B0BD]">
            {String(topic.number).padStart(2, '0')}
          </span>
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${masteryBadgeStyle(
              topic.masteryStatus
            )}`}
          >
            {topic.masteryStatus}
          </span>
        </div>

        <h3 className="mt-3 text-base font-bold text-[#111315] dark:text-[#F3F5F7]">
          {topic.title}
        </h3>
        <p className="mt-1.5 text-xs leading-relaxed text-[#5A5E66] line-clamp-2 dark:text-[#A6B0BD]">
          {topic.shortDescription}
        </p>
      </div>

      <div className="mt-4 space-y-3">
        <div>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="text-[#5A5E66] dark:text-[#A6B0BD]">
              {topic.patternsMastered}/{topic.availablePatterns} patterns mastered
            </span>
            <span className="font-semibold text-[#0F766E] tabular-nums dark:text-emerald-400">
              {topic.readinessPercentage}%
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EFECE4] dark:bg-white/10">
            <div
              className="h-full rounded-full bg-[#0F766E] transition-all"
              style={{ width: `${Math.min(100, topic.readinessPercentage)}%` }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between text-[11px] text-[#5A5E66] dark:text-[#A6B0BD]">
          <span>
            {topic.problemsCompleted}/{topic.totalProblems} problems solved
          </span>
          <a
            href={topic.striverPlaylistUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1 font-semibold text-rose-600 hover:underline dark:text-rose-400"
          >
            <Youtube size={13} />
            Striver
          </a>
        </div>

        {topic.recommendedNextPattern && (
          <div className="rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] px-3 py-2 text-[11px] dark:border-white/10 dark:bg-white/5">
            <span className="font-semibold text-[#5A5E66] dark:text-[#A6B0BD]">Next: </span>
            <span className="font-semibold text-[#111315] dark:text-[#F3F5F7]">
              {topic.recommendedNextPattern.title}
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={() => onSelectTopic(topic.id)}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0F766E] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0D625B] cursor-pointer"
        >
          <BookOpen size={14} />
          Open {topic.title}
          <ArrowRight size={13} />
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Clean Overview Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
        <div className="rounded-2xl border border-[#E5E3DC] bg-white p-4 dark:border-white/10 dark:bg-[#14191F]">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5A5E66] dark:text-[#A6B0BD]">
            Core Readiness
          </p>
          <p className="mt-1 text-2xl font-bold text-[#111315] tabular-nums dark:text-white">
            {summary.coreReadiness}%
          </p>
        </div>
        <div className="rounded-2xl border border-[#E5E3DC] bg-white p-4 dark:border-white/10 dark:bg-[#14191F]">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5A5E66] dark:text-[#A6B0BD]">
            Patterns Mastered
          </p>
          <p className="mt-1 text-2xl font-bold text-[#0F766E] tabular-nums dark:text-emerald-400">
            {summary.patternsMastered}/{summary.totalPatterns}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E5E3DC] bg-white p-4 dark:border-white/10 dark:bg-[#14191F]">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5A5E66] dark:text-[#A6B0BD]">
            Essential Problems
          </p>
          <p className="mt-1 text-2xl font-bold text-[#111315] tabular-nums dark:text-white">
            {summary.essentialProblemsCompleted}/{summary.totalEssentialProblems}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E5E3DC] bg-white p-4 dark:border-white/10 dark:bg-[#14191F]">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5A5E66] dark:text-[#A6B0BD]">
            Assessment Accuracy
          </p>
          <p className="mt-1 text-lg font-bold text-[#111315] tabular-nums dark:text-white">
            {summary.insufficientAssessmentData
              ? 'Not Assessed'
              : `${summary.assessmentAccuracy}%`}
          </p>
          {onStartAssessment && (
            <button
              type="button"
              onClick={onStartAssessment}
              className="mt-1.5 text-[11px] font-semibold text-[#0F766E] hover:underline cursor-pointer dark:text-teal-300"
            >
              Start Assessment →
            </button>
          )}
        </div>
        {topRecommendation && (
          <div className="col-span-2 flex flex-col justify-between rounded-2xl border border-[#0F766E]/25 bg-[#ECFDF5]/70 p-4 sm:col-span-4 lg:col-span-1 dark:border-teal-500/30 dark:bg-teal-950/30">
            <div>
              <p className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#0F766E] dark:text-teal-300">
                <Sparkles size={12} /> Continue Learning
              </p>
              <p className="mt-1 truncate text-xs font-bold text-[#111315] dark:text-white">
                {topRecommendation.patternTitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectPattern(topRecommendation.topicId, topRecommendation.patternId)}
              className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:underline cursor-pointer dark:text-teal-300"
            >
              Start Pattern <ArrowRight size={12} />
            </button>
          </div>
        )}
      </div>

      {/* Search & Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E3DC] bg-white p-3.5 dark:border-white/10 dark:bg-[#14191F]">
        <div className="relative min-w-[220px] flex-1">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#5A5E66]"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search data structures or patterns (e.g., Sliding Window, LRU, Binary Search)..."
            aria-label="Search DSA curriculum"
            className="w-full rounded-xl border border-[#E5E3DC] bg-[#FAF9F6] py-2 pl-9 pr-3 text-sm text-[#111315] placeholder:text-[#8E939D] focus:border-[#0F766E] focus:bg-white focus:outline-none dark:border-white/15 dark:bg-[#1B222A] dark:text-white"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['all', 'Not Started', 'Practicing', 'Developing', 'Proficient', 'Mastered', 'Needs Revision'].map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-[#0F766E] text-white'
                    : 'bg-[#FAF9F6] text-[#5A5E66] hover:bg-[#EFECE4] dark:bg-white/5 dark:text-[#A6B0BD]'
                }`}
              >
                {st === 'all' ? 'All Topics' : st}
              </button>
            )
          )}
        </div>
      </div>

      {/* Core Curriculum Stages (1–3) */}
      <div className="space-y-8">
        {coreStages.map((stage) => {
          const stageTopics = filteredTopics.filter((t) => t.stageId === stage.id);
          if (stageTopics.length === 0) return null;
          return (
            <section key={stage.id} className="space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-[#111315] dark:text-white">{stage.title}</h2>
                  <p className="text-xs text-[#5A5E66] dark:text-[#A6B0BD]">{stage.subtitle}</p>
                </div>
                <span className="text-xs font-semibold text-[#5A5E66] dark:text-[#A6B0BD]">
                  {stageTopics.length} {stageTopics.length === 1 ? 'topic' : 'topics'}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {stageTopics.map(renderTopicCard)}
              </div>
            </section>
          );
        })}
      </div>

      {/* Visually Separate Stage 4: Advanced DSA */}
      {advancedStage && (
        <section className="rounded-3xl border border-[#E5E3DC] bg-[#FAF9F6] p-5 sm:p-6 dark:border-white/10 dark:bg-[#11161C]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#0F766E]/25 bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#0F766E] dark:border-teal-500/30 dark:bg-teal-950/40 dark:text-teal-300">
                <Compass size={12} /> Recommended After Core Mastery ({summary.coreReadiness}% Core)
              </span>
              <h2 className="mt-2 text-lg font-bold text-[#111315] dark:text-white">
                {advancedStage.title}
              </h2>
              <p className="text-xs text-[#5A5E66] dark:text-[#A6B0BD]">{advancedStage.subtitle}</p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5A5E66] dark:text-[#A6B0BD]">
                Advanced Readiness
              </p>
              <p className="text-xl font-bold text-[#0F766E] tabular-nums dark:text-emerald-400">
                {summary.advancedReadiness}%
              </p>
            </div>
          </div>

          {filteredTopics.filter((t) => t.stageId === 'advanced').length > 0 ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredTopics.filter((t) => t.stageId === 'advanced').map(renderTopicCard)}
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-2xl border border-dashed border-[#E5E3DC] bg-white p-4 text-xs text-[#5A5E66] dark:border-white/10 dark:bg-[#14191F] dark:text-[#A6B0BD]">
              <CheckCircle2 size={15} className="text-[#0F766E]" />
              Advanced DSA modules (Tries, Segment Trees, Fenwick Trees, Advanced DP/Graphs/Trees/Strings) are unlocked for Phase 2 or via search.
            </div>
          )}
        </section>
      )}
    </div>
  );
}
