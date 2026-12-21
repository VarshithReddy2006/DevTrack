import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { ALL_PATTERNS, ALL_PROBLEMS, ALL_TOPICS, DSA_STAGES, TOPIC_BY_ID } from './index.js';
import { curriculumApiService } from './curriculumApi.service.js';
import { DsaCurriculumProgress } from '../../../../db/models/dsaCurriculumProgress.model.js';
import { DsaPatternMastery } from '../../../../db/models/dsaPatternMastery.model.js';
import { DsaAssessmentSession } from '../../../../db/models/dsaAssessmentSession.model.js';

describe('DSA V2 Curriculum & Assessment Integration (Phase 2)', () => {
  beforeAll(async () => {
    const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
    if (uri && mongoose.connection.readyState === 0) {
      await mongoose.connect(uri);
    }
  });

  beforeEach(async () => {
    await Promise.all([
      DsaCurriculumProgress.deleteMany({}),
      DsaPatternMastery.deleteMany({}),
      DsaAssessmentSession.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await Promise.all([
      DsaCurriculumProgress.deleteMany({}),
      DsaPatternMastery.deleteMany({}),
      DsaAssessmentSession.deleteMany({}),
    ]);
  });

  it('exposes all 4 stages and 24 topics with Trees ordered Fundamentals -> Traversals -> Views -> LCA -> BST', () => {
    expect(DSA_STAGES).toHaveLength(4);
    expect(ALL_TOPICS).toHaveLength(24);
    expect(ALL_PATTERNS.length).toBeGreaterThanOrEqual(45);
    expect(ALL_PROBLEMS.length).toBeGreaterThanOrEqual(100);

    const trees = TOPIC_BY_ID.get('trees');
    expect(trees).toBeDefined();
    expect(trees!.subtopics.map((s) => s.id)).toEqual([
      'trees-sub-fundamentals',
      'trees-sub-traversals',
      'trees-sub-views',
      'trees-sub-lca-patterns',
      'trees-sub-bst',
    ]);
  });

  it('runs Level 5 Assessment Mode hiding answers until submit, grades accuracy, and enforces user isolation', async () => {
    const userA = new mongoose.Types.ObjectId().toString();
    const userB = new mongoose.Types.ObjectId().toString();

    const session = await curriculumApiService.startAssessment(userA, {
      mode: 'topic',
      targetId: 'trees',
    });
    expect(session).not.toBeNull();
    expect(session!.questions.length).toBeGreaterThan(0);

    // Ensure hints/expectedPatternId are NOT leaked in startAssessment response
    for (const q of session!.questions) {
      expect((q as any).expectedPatternId).toBeUndefined();
      expect((q as any).englishHint).toBeUndefined();
    }

    // Cross-user submission must be rejected (null)
    const crossSubmit = await curriculumApiService.submitAssessment(userB, session!.sessionId, {
      answers: session!.questions.map((q) => ({
        canonicalProblemId: q.canonicalProblemId,
        selectedPatternId: session!.candidatePatterns[0].id,
        solvedOnPlatform: false,
        usedHint: false,
      })),
    });
    expect(crossSubmit).toBeNull();

    // Valid owner submission grades and reveals hints + expected patterns
    const ownerSubmit = await curriculumApiService.submitAssessment(userA, session!.sessionId, {
      answers: session!.questions.map((q) => ({
        canonicalProblemId: q.canonicalProblemId,
        selectedPatternId: 'trees-traversals',
        solvedOnPlatform: true,
        usedHint: false,
      })),
    });
    expect(ownerSubmit).not.toBeNull();
    expect(ownerSubmit!.status).toBe('completed');
    expect(ownerSubmit!.results[0].englishHint.length).toBeGreaterThan(10);

    const overviewA = await curriculumApiService.getCurriculumOverview(userA);
    const overviewB = await curriculumApiService.getCurriculumOverview(userB);
    expect(overviewA.summary.insufficientAssessmentData).toBe(false);
    expect(overviewB.summary.insufficientAssessmentData).toBe(true);
    expect(overviewB.summary.canonicalProblemsSolved).toBe(0);
  });

  it('rejects malformed sessionId, blocks double-submission, and ignores foreign solvedOnPlatform answers (#990)', async () => {
    const user = new mongoose.Types.ObjectId().toString();
    expect(
      await curriculumApiService.submitAssessment(user, 'not-an-object-id', {
        answers: [{ canonicalProblemId: 'two-sum', selectedPatternId: 'arrays-hashing', solvedOnPlatform: false, usedHint: false }],
      }),
    ).toBeNull();

    const session = await curriculumApiService.startAssessment(user, { mode: 'pattern', targetId: 'trees-traversals' });
    expect(session).not.toBeNull();
    const sessionIds = new Set(session!.questions.map((q) => q.canonicalProblemId));
    const foreignProblem = ALL_PROBLEMS.find((p) => !sessionIds.has(p.id))!;

    await curriculumApiService.submitAssessment(user, session!.sessionId, {
      answers: [
        ...session!.questions.map((q) => ({
          canonicalProblemId: q.canonicalProblemId,
          selectedPatternId: 'trees-traversals',
          solvedOnPlatform: true,
          usedHint: false,
        })),
        {
          canonicalProblemId: foreignProblem.id,
          selectedPatternId: 'arrays-hashing',
          solvedOnPlatform: true,
          usedHint: false,
        },
      ],
    });

    expect(await DsaCurriculumProgress.exists({ userId: user, canonicalProblemId: foreignProblem.id })).toBeNull();

    await expect(
      curriculumApiService.submitAssessment(user, session!.sessionId, {
        answers: session!.questions.map((q) => ({
          canonicalProblemId: q.canonicalProblemId,
          selectedPatternId: 'trees-traversals',
          solvedOnPlatform: true,
          usedHint: false,
        })),
      }),
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it('rolls back session completion if post-submit progress write fails so retry recovers (#990)', async () => {
    const user = new mongoose.Types.ObjectId().toString();
    const session = await curriculumApiService.startAssessment(user, { mode: 'pattern', targetId: 'trees-traversals' });
    expect(session).not.toBeNull();

    const payload = {
      answers: session!.questions.map((q) => ({
        canonicalProblemId: q.canonicalProblemId,
        selectedPatternId: 'trees-traversals',
        solvedOnPlatform: true,
        usedHint: false,
      })),
    };

    const spy = vi
      .spyOn(DsaCurriculumProgress, 'findOneAndUpdate')
      .mockRejectedValueOnce(new Error('transient progress write failure'));

    await expect(curriculumApiService.submitAssessment(user, session!.sessionId, payload)).rejects.toThrow(
      'transient progress write failure',
    );
    spy.mockRestore();

    const recovered = await curriculumApiService.submitAssessment(user, session!.sessionId, payload);
    expect(recovered?.status).toBe('completed');
    const overview = await curriculumApiService.getCurriculumOverview(user);
    expect(overview.summary.canonicalProblemsSolved).toBeGreaterThan(0);
  });

  it('does not inflate attemptCount or hintUsedCount on retry when an earlier progress write succeeded before failure (#990)', async () => {
    const user = new mongoose.Types.ObjectId().toString();
    const session = await curriculumApiService.startAssessment(user, { mode: 'topic', targetId: 'trees' });
    expect(session).not.toBeNull();
    expect(session!.questions.length).toBeGreaterThanOrEqual(2);

    const payload = {
      answers: session!.questions.map((q, idx) => ({
        canonicalProblemId: q.canonicalProblemId,
        selectedPatternId: 'trees-traversals',
        solvedOnPlatform: true,
        usedHint: idx === 0,
      })),
    };

    const origFindOneAndUpdate = DsaCurriculumProgress.findOneAndUpdate.bind(DsaCurriculumProgress);
    let callCount = 0;
    const spy = vi
      .spyOn(DsaCurriculumProgress, 'findOneAndUpdate')
      .mockImplementation(((...args: any[]) => {
        callCount += 1;
        if (callCount === 2) {
          return Promise.reject(new Error('second progress write failed')) as any;
        }
        return (origFindOneAndUpdate as any)(...args);
      }) as any);

    await expect(curriculumApiService.submitAssessment(user, session!.sessionId, payload)).rejects.toThrow(
      'second progress write failed',
    );
    spy.mockRestore();

    const firstProblemId = session!.questions[0].canonicalProblemId;
    const partial = await DsaCurriculumProgress.findOne({ userId: user, canonicalProblemId: firstProblemId }).lean();
    expect(partial?.attemptCount).toBe(1);
    expect(partial?.hintUsedCount).toBe(1);

    const recovered = await curriculumApiService.submitAssessment(user, session!.sessionId, payload);
    expect(recovered?.status).toBe('completed');

    const rows = await DsaCurriculumProgress.find({ userId: user }).lean();
    expect(rows.length).toBe(session!.questions.length);
    for (const row of rows) {
      expect(row.attemptCount).toBe(1);
      expect(row.hintUsedCount).toBe(row.canonicalProblemId === firstProblemId ? 1 : 0);
    }
  });
});
