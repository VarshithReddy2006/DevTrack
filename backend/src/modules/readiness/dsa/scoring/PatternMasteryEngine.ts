import type { IDsaCurriculumProgress } from '../../../../db/models/dsaCurriculumProgress.model.js';
import type { PatternMasteryState } from '../../../../db/models/dsaPatternMastery.model.js';
import type { IDsaAssessmentSession } from '../../../../db/models/dsaAssessmentSession.model.js';
import {
  ALL_PATTERNS,
  ALL_PROBLEMS,
  ALL_TOPICS,
  PATTERNS_BY_TOPIC,
  PROBLEMS_BY_PATTERN,
} from '../curriculum/index.js';
import type { CanonicalProblem, DsaPattern } from '../curriculum/types.js';

const REVISION_DECAY_DAYS = 21;

const STATUS_RANK: Record<string, number> = {
  unsolved: 0,
  attempted: 1,
  revisit: 2,
  solved: 3,
};

function toValidDate(value: unknown): Date | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

export interface ComputedPatternMastery {
  patternId: string;
  topicId: string;
  stageId: string;
  masteryState: PatternMasteryState;
  masteryScore: number;
  problemsSolved: number;
  problemsTotal: number;
  independentSolveRate: number;
  assessmentAccuracy: number | null;
  retentionScore: number;
  hintDependency: number;
  lastPracticedAt: Date | null;
}

export interface DeterministicRecommendation {
  type: 'weak_pattern' | 'unexplored_pattern' | 'needs_revision' | 'missing_prerequisite';
  patternId: string;
  patternTitle: string;
  topicId: string;
  topicTitle: string;
  reason: string;
  priority: number;
}

export function computePatternMasteryForUser(
  progressList: readonly Pick<
    IDsaCurriculumProgress,
    | 'canonicalProblemId'
    | 'status'
    | 'source'
    | 'hintUsedCount'
    | 'solvedIndependently'
    | 'lastPracticedAt'
  >[],
  assessmentSessions: readonly Pick<IDsaAssessmentSession, 'status' | 'questions' | 'completedAt'>[],
  now = new Date()
): ComputedPatternMastery[] {
  const safeNow = toValidDate(now) ?? new Date();
  const progressMap = new Map<string, typeof progressList[number]>();
  for (const item of progressList) {
    const existing = progressMap.get(item.canonicalProblemId);
    if (!existing) {
      progressMap.set(item.canonicalProblemId, item);
      continue;
    }
    const existingRank = STATUS_RANK[existing.status] ?? 0;
    const itemRank = STATUS_RANK[item.status] ?? 0;
    if (itemRank > existingRank) {
      progressMap.set(item.canonicalProblemId, item);
    } else if (itemRank === existingRank) {
      const existingDate = toValidDate(existing.lastPracticedAt)?.getTime() ?? 0;
      const itemDate = toValidDate(item.lastPracticedAt)?.getTime() ?? 0;
      if (itemDate > existingDate) {
        progressMap.set(item.canonicalProblemId, item);
      }
    }
  }

  // Aggregate per-pattern assessment accuracy from completed sessions
  const assessmentByPattern = new Map<string, { passed: number; total: number }>();
  for (const session of assessmentSessions) {
    if (session.status !== 'completed') continue;
    for (const q of session.questions) {
      const bucket = assessmentByPattern.get(q.expectedPatternId) ?? { passed: 0, total: 0 };
      bucket.total += 1;
      if (q.passed) bucket.passed += 1;
      assessmentByPattern.set(q.expectedPatternId, bucket);
    }
  }

  return ALL_PATTERNS.map((pattern: DsaPattern) => {
    const problems: CanonicalProblem[] = PROBLEMS_BY_PATTERN.get(pattern.id) ?? [];
    const total = problems.length;

    let solvedCount = 0;
    let attemptedCount = 0;
    let revisitCount = 0;
    let independentCount = 0;
    let hintUsedSolved = 0;
    let mediumOrHardSolved = 0;
    let externalOnlySolved = 0;
    let lastPracticedAt: Date | null = null;

    for (const prob of problems) {
      const prog = progressMap.get(prob.id);
      if (!prog) continue;
      const practicedDate = toValidDate(prog.lastPracticedAt);
      if (practicedDate && (!lastPracticedAt || practicedDate.getTime() > lastPracticedAt.getTime())) {
        lastPracticedAt = practicedDate;
      }
      if (prog.status === 'solved') {
        solvedCount += 1;
        if (prob.difficulty === 'Medium' || prob.difficulty === 'Hard') {
          mediumOrHardSolved += 1;
        }
        if (prog.solvedIndependently && prog.hintUsedCount === 0) {
          independentCount += 1;
        } else {
          hintUsedSolved += 1;
        }
        if (prog.source === 'leetcode' || prog.source === 'codeforces' || prog.source === 'codechef') {
          externalOnlySolved += 1;
        }
      } else if (prog.status === 'revisit') {
        revisitCount += 1;
      } else if (prog.status === 'attempted') {
        attemptedCount += 1;
      }
    }

    const assessStats = assessmentByPattern.get(pattern.id);
    const assessmentAccuracy =
      assessStats && assessStats.total > 0
        ? Math.round((assessStats.passed / assessStats.total) * 100)
        : null;

    const coveragePct = total > 0 ? Math.round((solvedCount / total) * 100) : 0;
    const independentSolveRate =
      solvedCount > 0 ? Math.round((independentCount / solvedCount) * 100) : 0;
    const hintDependency =
      solvedCount > 0 ? Math.round((hintUsedSolved / solvedCount) * 100) : 0;

    const daysSinceLast =
      lastPracticedAt !== null
        ? Math.max(0, (safeNow.getTime() - lastPracticedAt.getTime()) / (1000 * 60 * 60 * 24))
        : null;
    const retentionScore =
      daysSinceLast === null
        ? 100
        : Math.max(20, Math.round(100 - Math.max(0, daysSinceLast - 7) * 2.5));

    // Weighted multi-factor mastery score (never relies on solve count alone)
    const assessComponent = assessmentAccuracy !== null ? assessmentAccuracy : Math.min(60, independentSolveRate * 0.6);
    let masteryScore = Math.round(
      coveragePct * 0.35 +
        independentSolveRate * 0.25 +
        assessComponent * 0.25 +
        retentionScore * 0.15
    );
    if (solvedCount === 0 && attemptedCount === 0 && revisitCount === 0) {
      masteryScore = 0;
    }

    // Determine Mastery State with strict anti-gaming rules
    let masteryState: PatternMasteryState = 'Not Started';
    const hasHardOrMedium = mediumOrHardSolved > 0;
    const allExternal = solvedCount > 0 && externalOnlySolved === solvedCount && assessmentAccuracy === null;

    if (revisitCount > 0 || (daysSinceLast !== null && daysSinceLast > REVISION_DECAY_DAYS && solvedCount > 0)) {
      masteryState = 'Needs Revision';
    } else if (solvedCount === 0 && attemptedCount === 0) {
      masteryState = 'Not Started';
    } else if (solvedCount === 0 && attemptedCount > 0) {
      masteryState = 'Learning';
    } else if (
      coveragePct >= 75 &&
      hasHardOrMedium &&
      independentSolveRate >= 60 &&
      assessmentAccuracy !== null &&
      assessmentAccuracy >= 75 &&
      !allExternal
    ) {
      masteryState = 'Mastered';
    } else if (coveragePct >= 60 && hasHardOrMedium && !allExternal && masteryScore >= 65) {
      masteryState = 'Proficient';
    } else if (coveragePct >= 35 || masteryScore >= 40) {
      masteryState = 'Developing';
    } else {
      masteryState = 'Practicing';
    }

    return {
      patternId: pattern.id,
      topicId: pattern.topicId,
      stageId: pattern.stageId,
      masteryState,
      masteryScore: Math.max(0, Math.min(100, masteryScore)),
      problemsSolved: solvedCount,
      problemsTotal: total,
      independentSolveRate,
      assessmentAccuracy,
      retentionScore,
      hintDependency,
      lastPracticedAt,
    };
  });
}

export function buildDeterministicRecommendations(
  patternMasteries: readonly ComputedPatternMastery[]
): DeterministicRecommendation[] {
  const masteryMap = new Map(patternMasteries.map((m) => [m.patternId, m]));
  const topicMap = new Map(ALL_TOPICS.map((t) => [t.id, t]));
  const recommendations: DeterministicRecommendation[] = [];

  for (const pattern of ALL_PATTERNS) {
    const m = masteryMap.get(pattern.id);
    const topic = topicMap.get(pattern.topicId);
    if (!m || !topic) continue;

    if (m.masteryState === 'Needs Revision') {
      recommendations.push({
        type: 'needs_revision',
        patternId: pattern.id,
        patternTitle: pattern.title,
        topicId: topic.id,
        topicTitle: topic.title,
        reason: `Retention has decayed or a problem is marked for revisit in ${pattern.title}.`,
        priority: 95,
      });
    } else if (m.masteryState === 'Learning' || (m.masteryState === 'Practicing' && m.hintDependency > 50)) {
      recommendations.push({
        type: 'weak_pattern',
        patternId: pattern.id,
        patternTitle: pattern.title,
        topicId: topic.id,
        topicTitle: topic.title,
        reason: `High hint dependency (${m.hintDependency}%) or low independent solve rate in ${pattern.title}.`,
        priority: 85,
      });
    } else if (m.masteryState === 'Not Started') {
      const siblingPatterns = PATTERNS_BY_TOPIC.get(topic.id) ?? [];
      const topicStarted = siblingPatterns.some((sp) => (masteryMap.get(sp.id)?.problemsSolved ?? 0) > 0);
      recommendations.push({
        type: 'unexplored_pattern',
        patternId: pattern.id,
        patternTitle: pattern.title,
        topicId: topic.id,
        topicTitle: topic.title,
        reason: topicStarted
          ? `You have progress in ${topic.title}, but haven't practiced ${pattern.title} yet.`
          : `Next sequential pattern in ${topic.title}.`,
        priority: topicStarted ? 75 : Math.max(10, 60 - topic.number * 2),
      });
    }
  }

  return recommendations.sort((a, b) => b.priority - a.priority).slice(0, 8);
}

export function computeCurriculumSummaryMetrics(
  progressList: readonly Pick<IDsaCurriculumProgress, 'canonicalProblemId' | 'status'>[],
  patternMasteries: readonly ComputedPatternMastery[],
  assessmentSessions: readonly Pick<IDsaAssessmentSession, 'status' | 'accuracy'>[]
) {
  const solvedIds = new Set(progressList.filter((p) => p.status === 'solved').map((p) => p.canonicalProblemId));
  const essentialProblems = ALL_PROBLEMS.filter((p) => p.isEssential);
  const essentialCompleted = essentialProblems.filter((p) => solvedIds.has(p.id)).length;

  const coreMasteries = patternMasteries.filter((m) => m.stageId !== 'advanced');
  const advMasteries = patternMasteries.filter((m) => m.stageId === 'advanced');

  const avg = (list: readonly ComputedPatternMastery[]) =>
    list.length > 0 ? Math.round(list.reduce((s, m) => s + m.masteryScore, 0) / list.length) : 0;

  const patternsMastered = patternMasteries.filter((m) => m.masteryState === 'Mastered').length;
  const completedTopics = ALL_TOPICS.filter((topic) => {
    const pats = patternMasteries.filter((m) => m.topicId === topic.id);
    return pats.length > 0 && pats.every((m) => m.masteryState === 'Mastered' || m.masteryState === 'Proficient');
  }).length;

  const completedAssessments = assessmentSessions.filter((s) => s.status === 'completed' && s.accuracy !== null);
  const assessmentAccuracy =
    completedAssessments.length > 0
      ? Math.round(completedAssessments.reduce((s, a) => s + (a.accuracy ?? 0), 0) / completedAssessments.length)
      : null;

  return {
    overallReadiness: avg(patternMasteries),
    coreReadiness: avg(coreMasteries),
    advancedReadiness: avg(advMasteries),
    topicsCompleted: completedTopics,
    totalTopics: ALL_TOPICS.length,
    patternsMastered,
    totalPatterns: ALL_PATTERNS.length,
    essentialProblemsCompleted: essentialCompleted,
    totalEssentialProblems: essentialProblems.length,
    canonicalProblemsSolved: solvedIds.size,
    totalCanonicalProblems: ALL_PROBLEMS.length,
    assessmentAccuracy,
    insufficientAssessmentData: completedAssessments.length === 0,
  };
}
