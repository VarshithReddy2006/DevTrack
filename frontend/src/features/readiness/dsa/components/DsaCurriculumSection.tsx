import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { dsaCurriculumApi } from '../dsaCurriculumApi';
import type { DsaAssessmentSessionStart } from '../types';
import { DsaRoadmapStages } from './DsaRoadmapStages';
import { TopicDetailView } from './TopicDetailView';
import { PatternLearningView } from './PatternLearningView';
import { AssessmentModePanel } from './AssessmentModePanel';

const LEGACY_TOPIC_MAP: Record<string, string> = {
  trie: 'tries',
  dp: 'dynamic-programming',
  linkedlist: 'linked-lists',
  stack: 'stacks',
  queue: 'queues-deques',
  binarysearch: 'binary-search',
  'binary search': 'binary-search',
};

function resolveTopicId(raw?: string | null): string | null {
  if (!raw) return null;
  const key = raw.trim().toLowerCase();
  return LEGACY_TOPIC_MAP[key] ?? key;
}

export function DsaCurriculumSection({ initialTopicId }: { initialTopicId?: string | null }) {
  const queryClient = useQueryClient();
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(() => resolveTopicId(initialTopicId));
  const [selectedPatternId, setSelectedPatternId] = useState<string | null>(null);
  const [assessmentSession, setAssessmentSession] = useState<DsaAssessmentSessionStart | null>(null);

  useEffect(() => {
    const resolved = resolveTopicId(initialTopicId);
    if (resolved) {
      setSelectedTopicId(resolved);
      setSelectedPatternId(null);
    }
  }, [initialTopicId]);

  const overviewQuery = useQuery({
    queryKey: ['dsaCurriculumOverview'],
    queryFn: () => dsaCurriculumApi.getOverview(),
    staleTime: 30_000,
  });

  const topicQuery = useQuery({
    queryKey: ['dsaCurriculumTopic', selectedTopicId],
    queryFn: () => dsaCurriculumApi.getTopicDetail(selectedTopicId!),
    enabled: Boolean(selectedTopicId) && !selectedPatternId,
    staleTime: 30_000,
  });

  const patternQuery = useQuery({
    queryKey: ['dsaCurriculumPattern', selectedPatternId],
    queryFn: () => dsaCurriculumApi.getPatternDetail(selectedPatternId!),
    enabled: Boolean(selectedPatternId),
    staleTime: 30_000,
  });

  const handleUpdateProblemStatus = async (
    canonicalProblemId: string,
    status: 'not_started' | 'attempted' | 'solved' | 'revisit',
    usedHint = false
  ) => {
    await dsaCurriculumApi.updateProblemProgress(canonicalProblemId, {
      status,
      usedHint,
      source: 'manual',
    });
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['dsaCurriculumOverview'] }),
      selectedTopicId
        ? queryClient.invalidateQueries({ queryKey: ['dsaCurriculumTopic', selectedTopicId] })
        : Promise.resolve(),
      selectedPatternId
        ? queryClient.invalidateQueries({ queryKey: ['dsaCurriculumPattern', selectedPatternId] })
        : Promise.resolve(),
    ]);
  };

  const handleStartAssessment = async (mode: 'pattern' | 'topic' | 'mixed', targetId: string) => {
    const session = await dsaCurriculumApi.startAssessment({ mode, targetId });
    setAssessmentSession(session);
  };

  if (assessmentSession) {
    return (
      <AssessmentModePanel
        session={assessmentSession}
        onExit={() => setAssessmentSession(null)}
        onSubmit={async (answers) => {
          const res = await dsaCurriculumApi.submitAssessment(assessmentSession.sessionId, answers);
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: ['dsaCurriculumOverview'] }),
            selectedTopicId
              ? queryClient.invalidateQueries({ queryKey: ['dsaCurriculumTopic', selectedTopicId] })
              : Promise.resolve(),
          ]);
          return res;
        }}
      />
    );
  }

  if (selectedPatternId) {
    if (patternQuery.isLoading) {
      return (
        <div className="space-y-4 animate-pulse">
          <div className="h-10 w-44 rounded-xl bg-slate-200/70 dark:bg-white/10" />
          <div className="h-44 rounded-2xl bg-slate-200/70 dark:bg-white/10" />
        </div>
      );
    }
    if (patternQuery.data) {
      return (
        <PatternLearningView
          detail={patternQuery.data}
          onBackToTopic={() => setSelectedPatternId(null)}
          onUpdateProblemStatus={handleUpdateProblemStatus}
        />
      );
    }
  }

  if (selectedTopicId) {
    if (topicQuery.isLoading) {
      return (
        <div className="space-y-4 animate-pulse">
          <div className="h-10 w-44 rounded-xl bg-slate-200/70 dark:bg-white/10" />
          <div className="h-48 rounded-2xl bg-slate-200/70 dark:bg-white/10" />
          <div className="h-64 rounded-2xl bg-slate-200/70 dark:bg-white/10" />
        </div>
      );
    }
    if (topicQuery.data) {
      return (
        <TopicDetailView
          detail={topicQuery.data}
          onBack={() => {
            setSelectedTopicId(null);
            setSelectedPatternId(null);
          }}
          onSelectPattern={(patternId) => setSelectedPatternId(patternId)}
          onStartTopicAssessment={() => void handleStartAssessment('topic', selectedTopicId)}
          onUpdateProblemStatus={handleUpdateProblemStatus}
        />
      );
    }
  }

  if (overviewQuery.isLoading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="h-20 rounded-2xl bg-slate-200/70 dark:bg-white/10" />
          <div className="h-20 rounded-2xl bg-slate-200/70 dark:bg-white/10" />
          <div className="h-20 rounded-2xl bg-slate-200/70 dark:bg-white/10" />
          <div className="h-20 rounded-2xl bg-slate-200/70 dark:bg-white/10" />
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="h-56 rounded-2xl bg-slate-200/70 dark:bg-white/10" />
          <div className="h-56 rounded-2xl bg-slate-200/70 dark:bg-white/10" />
          <div className="h-56 rounded-2xl bg-slate-200/70 dark:bg-white/10" />
        </div>
      </div>
    );
  }

  if (overviewQuery.isError || !overviewQuery.data) {
    return (
      <div className="rounded-2xl border border-[#E5E3DC] bg-white p-6 text-sm text-[#5A5E66] dark:border-white/10 dark:bg-[#14191F] dark:text-[#A6B0BD]">
        Could not load the DSA Pattern Mastery Roadmap right now. Try refreshing or clicking Sync Now.
      </div>
    );
  }

  return (
    <DsaRoadmapStages
      overview={overviewQuery.data}
      onSelectTopic={(topicId) => {
        setSelectedTopicId(topicId);
        setSelectedPatternId(null);
      }}
      onSelectPattern={(topicId, patternId) => {
        setSelectedTopicId(topicId);
        setSelectedPatternId(patternId);
      }}
      onStartAssessment={() => void handleStartAssessment('mixed', 'core')}
    />
  );
}
