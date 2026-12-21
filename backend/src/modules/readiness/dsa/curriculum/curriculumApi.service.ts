import { isObjectIdOrHexString } from 'mongoose';
import { z } from 'zod';
import { DsaCurriculumProgress } from '../../../../db/models/dsaCurriculumProgress.model.js';
import { DsaAssessmentSession } from '../../../../db/models/dsaAssessmentSession.model.js';
import {
  ALL_PATTERNS,
  ALL_PROBLEMS,
  ALL_TOPICS,
  CURRICULUM_VERSION,
  DSA_STAGES,
  PATTERNS_BY_TOPIC,
  PATTERN_BY_ID,
  PROBLEMS_BY_PATTERN,
  PROBLEM_BY_ID,
  TOPIC_BY_ID,
} from './index.js';
import {
  recomputeAndPersistPatternMastery,
  syncExternalSolvesToCurriculum,
} from './curriculumSync.service.js';
import {
  buildDeterministicRecommendations,
  computeCurriculumSummaryMetrics,
} from '../scoring/PatternMasteryEngine.js';

export const UpdateProblemProgressSchema = z.object({
  status: z.enum(['not_started', 'attempted', 'solved', 'revisit']),
  usedHint: z.boolean().optional().default(false),
  solvedIndependently: z.boolean().optional(),
  source: z.enum(['manual', 'assessment']).optional().default('manual'),
});

export const StartAssessmentSchema = z.object({
  mode: z.enum(['pattern', 'topic', 'mixed']),
  targetId: z.string().min(1),
});

export const SubmitAssessmentSchema = z.object({
  answers: z
    .array(
      z.object({
        canonicalProblemId: z.string().min(1),
        selectedPatternId: z.string().min(1),
        solvedOnPlatform: z.boolean().optional().default(false),
        usedHint: z.boolean().optional().default(false),
      })
    )
    .min(1),
});

export class CurriculumApiService {
  async getCurriculumOverview(userId: string) {
    await syncExternalSolvesToCurriculum(userId);
    const { progressList, assessmentSessions, computed } = await recomputeAndPersistPatternMastery(userId);

    const masteryMap = new Map(computed.map((m) => [m.patternId, m]));
    const solvedSet = new Set(progressList.filter((p) => p.status === 'solved').map((p) => p.canonicalProblemId));
    const recommendations = buildDeterministicRecommendations(computed);
    const summary = computeCurriculumSummaryMetrics(progressList, computed, assessmentSessions);

    const topics = ALL_TOPICS.map((topic) => {
      const topicPatterns = PATTERNS_BY_TOPIC.get(topic.id) ?? [];
      const topicMasteries = topicPatterns.map((p) => masteryMap.get(p.id)!).filter(Boolean);
      const patternsMastered = topicMasteries.filter((m) => m.masteryState === 'Mastered').length;
      const readinessPct =
        topicMasteries.length > 0
          ? Math.round(topicMasteries.reduce((s, m) => s + m.masteryScore, 0) / topicMasteries.length)
          : 0;

      // Deduplicate canonical problems across patterns in this topic
      const topicProblemIds = new Set<string>();
      for (const pat of topicPatterns) {
        for (const prob of PROBLEMS_BY_PATTERN.get(pat.id) ?? []) {
          topicProblemIds.add(prob.id);
        }
      }
      const problemsCompleted = [...topicProblemIds].filter((id) => solvedSet.has(id)).length;

      let masteryStatus = 'Not Started';
      if (topicMasteries.some((m) => m.masteryState === 'Needs Revision')) {
        masteryStatus = 'Needs Revision';
      } else if (topicMasteries.length > 0 && patternsMastered === topicMasteries.length) {
        masteryStatus = 'Mastered';
      } else if (readinessPct >= 65) {
        masteryStatus = 'Proficient';
      } else if (readinessPct >= 35) {
        masteryStatus = 'Developing';
      } else if (problemsCompleted > 0 || topicMasteries.some((m) => m.masteryState !== 'Not Started')) {
        masteryStatus = 'Practicing';
      }

      const nextPat =
        topicPatterns.find((p) => {
          const st = masteryMap.get(p.id)?.masteryState;
          return st !== 'Mastered' && st !== 'Proficient';
        }) ?? topicPatterns[0] ?? null;

      return {
        id: topic.id,
        number: topic.number,
        stageId: topic.stageId,
        title: topic.title,
        shortDescription: topic.shortDescription,
        explanation: topic.explanation,
        striverPlaylistUrl: topic.striverPlaylistUrl,
        availablePatterns: topicPatterns.length,
        patternsMastered,
        problemsCompleted,
        totalProblems: topicProblemIds.size,
        readinessPercentage: readinessPct,
        masteryStatus,
        recommendedNextPattern: nextPat ? { id: nextPat.id, title: nextPat.title } : null,
      };
    });

    const weakestPatterns = [...computed]
      .filter((m) => m.problemsSolved > 0 || m.masteryState === 'Learning' || m.masteryState === 'Needs Revision')
      .sort((a, b) => a.masteryScore - b.masteryScore)
      .slice(0, 5)
      .map((m) => {
        const pat = PATTERN_BY_ID.get(m.patternId);
        return {
          patternId: m.patternId,
          title: pat?.title ?? m.patternId,
          topicId: m.topicId,
          masteryState: m.masteryState,
          masteryScore: m.masteryScore,
        };
      });

    return {
      curriculumVersion: CURRICULUM_VERSION,
      stages: DSA_STAGES,
      summary,
      topics,
      weakestPatterns,
      recommendations,
    };
  }

  async getTopicDetail(userId: string, topicId: string) {
    const topic = TOPIC_BY_ID.get(topicId);
    if (!topic) return null;

    const [progressList, { computed }] = await Promise.all([
      DsaCurriculumProgress.find({ userId }).lean(),
      recomputeAndPersistPatternMastery(userId),
    ]);
    const progressMap = new Map(progressList.map((p) => [p.canonicalProblemId, p]));
    const masteryMap = new Map(computed.map((m) => [m.patternId, m]));

    const subtopics = topic.subtopics.map((sub) => ({
      ...sub,
      patterns: sub.patternIds
        .map((patId) => {
          const pat = PATTERN_BY_ID.get(patId);
          if (!pat) return null;
          const m = masteryMap.get(patId);
          const problems = (PROBLEMS_BY_PATTERN.get(patId) ?? []).map((prob) => {
            const prog = progressMap.get(prob.id);
            return {
              ...prob,
              userStatus: prog?.status ?? 'not_started',
              source: prog?.source ?? null,
              hintUsedCount: prog?.hintUsedCount ?? 0,
              solvedIndependently: prog?.solvedIndependently ?? false,
            };
          });
          return {
            ...pat,
            mastery: m ?? null,
            problems,
          };
        })
        .filter(Boolean),
    }));

    return {
      curriculumVersion: CURRICULUM_VERSION,
      topic,
      subtopics,
    };
  }

  async getPatternDetail(userId: string, patternId: string) {
    const pattern = PATTERN_BY_ID.get(patternId);
    if (!pattern) return null;
    const topic = TOPIC_BY_ID.get(pattern.topicId) ?? null;

    const [progressList, { computed }] = await Promise.all([
      DsaCurriculumProgress.find({ userId }).lean(),
      recomputeAndPersistPatternMastery(userId),
    ]);
    const progressMap = new Map(progressList.map((p) => [p.canonicalProblemId, p]));
    const mastery = computed.find((m) => m.patternId === patternId) ?? null;

    const problems = (PROBLEMS_BY_PATTERN.get(patternId) ?? []).map((prob) => {
      const prog = progressMap.get(prob.id);
      return {
        ...prob,
        userStatus: prog?.status ?? 'not_started',
        source: prog?.source ?? null,
        hintUsedCount: prog?.hintUsedCount ?? 0,
        solvedIndependently: prog?.solvedIndependently ?? false,
      };
    });

    return {
      curriculumVersion: CURRICULUM_VERSION,
      topic,
      pattern,
      mastery,
      problems,
    };
  }

  async updateProblemProgress(
    userId: string,
    canonicalProblemId: string,
    input: z.infer<typeof UpdateProblemProgressSchema>
  ) {
    const problem = PROBLEM_BY_ID.get(canonicalProblemId);
    if (!problem) return null;

    const existing = await DsaCurriculumProgress.findOne({ userId, canonicalProblemId });
    const nextHintCount = (existing?.hintUsedCount ?? 0) + (input.usedHint ? 1 : 0);
    const solvedIndependently =
      input.status === 'solved'
        ? input.solvedIndependently ?? nextHintCount === 0
        : existing?.solvedIndependently ?? false;

    const now = new Date();
    const nextRevisionAt =
      input.status === 'revisit'
        ? now
        : input.status === 'solved'
          ? new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000)
          : null;

    const updated = await DsaCurriculumProgress.findOneAndUpdate(
      { userId, canonicalProblemId },
      {
        $set: {
          userId,
          curriculumVersion: CURRICULUM_VERSION,
          canonicalProblemId,
          status: input.status,
          source: input.source,
          hintUsedCount: nextHintCount,
          solvedIndependently,
          lastPracticedAt: now,
          nextRevisionAt,
        },
        $inc: { attemptCount: 1 },
      },
      { upsert: true, new: true }
    ).lean();

    const { computed } = await recomputeAndPersistPatternMastery(userId);
    const affectedMasteries = computed.filter((m) => problem.patternIds.includes(m.patternId));

    return {
      progress: updated,
      affectedMasteries,
    };
  }

  async getRecommendations(userId: string) {
    const { computed } = await recomputeAndPersistPatternMastery(userId);
    return {
      curriculumVersion: CURRICULUM_VERSION,
      recommendations: buildDeterministicRecommendations(computed),
    };
  }

  async startAssessment(userId: string, input: z.infer<typeof StartAssessmentSchema>) {
    const progressList = await DsaCurriculumProgress.find({ userId }).lean();
    const solvedSet = new Set(
      progressList.filter((p) => p.status === 'solved').map((p) => p.canonicalProblemId)
    );

    let pool = ALL_PROBLEMS;
    if (input.mode === 'pattern') {
      pool = PROBLEMS_BY_PATTERN.get(input.targetId) ?? [];
    } else if (input.mode === 'topic') {
      const pats = PATTERNS_BY_TOPIC.get(input.targetId) ?? [];
      const patIds = new Set(pats.map((p) => p.id));
      pool = ALL_PROBLEMS.filter((prob) => prob.patternIds.some((pid) => patIds.has(pid)));
    }

    if (pool.length === 0) return null;

    // Prefer previously unsolved problems for authentic Assessment Mode
    const unsolved = pool.filter((prob) => !solvedSet.has(prob.id));
    const selected = (unsolved.length > 0 ? unsolved : pool).slice(0, 4);

    // Build distractor pattern choices (without revealing which one is correct!)
    const candidatePatternIds = new Set<string>();
    for (const prob of selected) {
      for (const pid of prob.patternIds) candidatePatternIds.add(pid);
    }
    for (const pat of ALL_PATTERNS) {
      if (candidatePatternIds.size >= 6) break;
      candidatePatternIds.add(pat.id);
    }
    const candidatePatterns = [...candidatePatternIds]
      .map((id) => PATTERN_BY_ID.get(id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p))
      .map((p) => ({ id: p.id, title: p.title }));

    const session = await DsaAssessmentSession.create({
      userId,
      curriculumVersion: CURRICULUM_VERSION,
      mode: input.mode,
      targetId: input.targetId,
      questions: selected.map((prob) => ({
        canonicalProblemId: prob.id,
        expectedPatternId: prob.patternIds[0],
        selectedPatternId: null,
        usedHint: false,
        passed: null,
      })),
      status: 'in_progress',
      startedAt: new Date(),
    });

    // Assessment Mode strictly omits patternIds, pattern titles, and hints until submission!
    return {
      sessionId: session._id.toString(),
      mode: session.mode,
      targetId: session.targetId,
      status: session.status,
      candidatePatterns,
      questions: selected.map((prob) => ({
        canonicalProblemId: prob.id,
        title: prob.title,
        difficulty: prob.difficulty,
        leetcodeUrl: prob.leetcodeUrl,
      })),
    };
  }

  async submitAssessment(
    userId: string,
    sessionId: string,
    input: z.infer<typeof SubmitAssessmentSchema>
  ) {
    if (!isObjectIdOrHexString(sessionId)) return null;
    const session = await DsaAssessmentSession.findOne({ _id: sessionId, userId });
    if (!session) return null;
    if (session.status === 'completed') {
      throw Object.assign(new Error('Assessment already submitted'), { statusCode: 409 });
    }

    const answerMap = new Map(input.answers.map((a) => [a.canonicalProblemId, a]));
    const sessionProblemIds = new Set(session.questions.map((q) => q.canonicalProblemId));
    let passedCount = 0;

    const gradedQuestions = session.questions.map((q) => {
      const ans = answerMap.get(q.canonicalProblemId);
      const prob = PROBLEM_BY_ID.get(q.canonicalProblemId);
      const validPatterns = new Set(prob?.patternIds ?? [q.expectedPatternId]);
      const selectedPatternId = ans?.selectedPatternId ?? null;
      const isCorrectPattern = Boolean(selectedPatternId && validPatterns.has(selectedPatternId));
      const passed = isCorrectPattern && !ans?.usedHint;
      if (passed) passedCount += 1;

      return {
        canonicalProblemId: q.canonicalProblemId,
        expectedPatternId: q.expectedPatternId,
        selectedPatternId,
        usedHint: Boolean(ans?.usedHint),
        passed,
        answeredAt: new Date(),
      };
    });

    const total = gradedQuestions.length;
    const accuracy = total > 0 ? Math.round((passedCount / total) * 100) : 0;

    const previousStatus = session.status;
    const saved = await DsaAssessmentSession.findOneAndUpdate(
      { _id: sessionId, userId, status: { $ne: 'completed' } },
      {
        $set: {
          questions: gradedQuestions,
          score: passedCount,
          accuracy,
          status: 'completed',
          completedAt: new Date(),
        },
      },
      { new: true }
    );
    if (!saved) {
      throw Object.assign(new Error('Assessment already submitted'), { statusCode: 409 });
    }

    try {
      // Record solved problems from assessment idempotently per sessionId
      for (const ans of input.answers) {
        if (ans.solvedOnPlatform && sessionProblemIds.has(ans.canonicalProblemId) && PROBLEM_BY_ID.has(ans.canonicalProblemId)) {
          try {
            await DsaCurriculumProgress.findOneAndUpdate(
              {
                userId,
                canonicalProblemId: ans.canonicalProblemId,
                appliedAssessmentSessionIds: { $ne: sessionId },
              },
              {
                $set: {
                  userId,
                  curriculumVersion: CURRICULUM_VERSION,
                  canonicalProblemId: ans.canonicalProblemId,
                  status: 'solved',
                  source: 'assessment',
                  solvedIndependently: !ans.usedHint,
                  lastPracticedAt: new Date(),
                },
                $inc: {
                  attemptCount: 1,
                  hintUsedCount: ans.usedHint ? 1 : 0,
                },
                $addToSet: {
                  appliedAssessmentSessionIds: sessionId,
                },
              },
              { upsert: true }
            );
          } catch (writeErr: any) {
            // E11000 here means the (userId, canonicalProblemId) row already recorded this sessionId
            if (writeErr?.code !== 11000) {
              throw writeErr;
            }
          }
        }
      }

      await recomputeAndPersistPatternMastery(userId);
    } catch (err) {
      await DsaAssessmentSession.findOneAndUpdate(
        { _id: sessionId, userId },
        { $set: { status: previousStatus }, $unset: { completedAt: '' } }
      ).catch(() => undefined);
      throw err;
    }

    return {
      sessionId: saved._id.toString(),
      status: saved.status,
      score: saved.score,
      total,
      accuracy: saved.accuracy,
      results: gradedQuestions.map((q) => {
        const prob = PROBLEM_BY_ID.get(q.canonicalProblemId);
        const expectedPat = PATTERN_BY_ID.get(q.expectedPatternId);
        return {
          ...q,
          title: prob?.title ?? q.canonicalProblemId,
          expectedPatternTitle: expectedPat?.title ?? q.expectedPatternId,
          englishHint: prob?.englishHint ?? '',
        };
      }),
    };
  }
}

export const curriculumApiService = new CurriculumApiService();
