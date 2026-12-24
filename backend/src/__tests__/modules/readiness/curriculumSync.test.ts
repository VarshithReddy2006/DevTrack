import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const problemFindMock = vi.fn();
const progressFindMock = vi.fn();
const progressBulkWriteMock = vi.fn();
const masteryBulkWriteMock = vi.fn();
const assessmentFindMock = vi.fn();

const leanChain = (value: unknown) => ({
  select: () => ({ lean: async () => value }),
  lean: async () => value,
});

vi.mock('../../../db/models/dsaProblem.model.js', () => ({
  DsaProblem: {
    find: (...args: unknown[]) => leanChain(problemFindMock(...args)),
  },
}));

vi.mock('../../../db/models/dsaCurriculumProgress.model.js', () => ({
  DsaCurriculumProgress: {
    find: (...args: unknown[]) => leanChain(progressFindMock(...args)),
    bulkWrite: (...args: unknown[]) => progressBulkWriteMock(...args),
  },
}));

vi.mock('../../../db/models/dsaPatternMastery.model.js', () => ({
  DsaPatternMastery: {
    bulkWrite: (...args: unknown[]) => masteryBulkWriteMock(...args),
  },
}));

vi.mock('../../../db/models/dsaAssessmentSession.model.js', () => ({
  DsaAssessmentSession: {
    find: (...args: unknown[]) => leanChain(assessmentFindMock(...args)),
  },
}));

import {
  recomputeAndPersistPatternMastery,
  syncExternalSolvesToCurriculum,
} from '../../../modules/readiness/dsa/curriculum/curriculumSync.service.js';

describe('curriculumSync.service (#991)', () => {
  const userId = new Types.ObjectId().toString();

  beforeEach(() => {
    vi.clearAllMocks();
    progressFindMock.mockReturnValue([]);
    assessmentFindMock.mockReturnValue([]);
    progressBulkWriteMock.mockResolvedValue({});
    masteryBulkWriteMock.mockResolvedValue({});
  });

  it('rejects malformed userId in recomputeAndPersistPatternMastery with 400', async () => {
    await expect(recomputeAndPersistPatternMastery('not-an-object-id')).rejects.toMatchObject({
      statusCode: 400,
    });
  });

  it('picks the latest solvedAt across duplicate DsaProblem rows and retries E11000 bulkWrite races', async () => {
    const olderDate = new Date('2026-01-01T00:00:00Z');
    const newerDate = new Date('2026-02-01T00:00:00Z');

    problemFindMock.mockReturnValue([
      { title: 'Two Sum', platform: 'leetcode', solvedAt: undefined, lastSubmittedAt: olderDate },
      { title: 'Two Sum', platform: 'leetcode', solvedAt: newerDate },
    ]);

    progressBulkWriteMock
      .mockRejectedValueOnce(Object.assign(new Error('E11000'), { code: 11000 }))
      .mockResolvedValueOnce({});

    await syncExternalSolvesToCurriculum(userId);

    expect(progressBulkWriteMock).toHaveBeenCalledTimes(2);
    const ops = progressBulkWriteMock.mock.calls[0][0];
    expect(ops).toHaveLength(1);
    expect(ops[0].updateOne.update.$set.lastPracticedAt).toEqual(newerDate);
  });

  it('retries E11000 bulkWrite races in recomputeAndPersistPatternMastery', async () => {
    masteryBulkWriteMock
      .mockRejectedValueOnce({ writeErrors: [{ code: 11000 }] })
      .mockResolvedValueOnce({});

    await recomputeAndPersistPatternMastery(userId);
    expect(masteryBulkWriteMock).toHaveBeenCalledTimes(2);
  });

  it('preserves concurrent manual/assessment rows at write time and retries only duplicate-key indices', async () => {
    problemFindMock.mockReturnValue([
      { title: 'Two Sum', platform: 'leetcode', solvedAt: new Date('2026-01-01T00:00:00Z') },
      { title: 'Valid Anagram', platform: 'leetcode', solvedAt: new Date('2026-01-02T00:00:00Z') },
    ]);

    progressBulkWriteMock
      .mockRejectedValueOnce({ writeErrors: [{ index: 1, code: 11000 }] })
      .mockResolvedValueOnce({});

    await syncExternalSolvesToCurriculum(userId);

    expect(progressBulkWriteMock).toHaveBeenCalledTimes(2);
    const firstOps = progressBulkWriteMock.mock.calls[0][0];
    expect(firstOps).toHaveLength(2);
    expect(firstOps[0].updateOne.filter).toMatchObject({
      status: { $ne: 'solved' },
      source: { $nin: ['manual', 'assessment'] },
    });

    const retryOps = progressBulkWriteMock.mock.calls[1][0];
    expect(retryOps).toHaveLength(1);
    expect(retryOps[0].updateOne.filter.canonicalProblemId).toBe(firstOps[1].updateOne.filter.canonicalProblemId);
    expect(retryOps[0].updateOne.upsert).toBe(false);
  });
});
