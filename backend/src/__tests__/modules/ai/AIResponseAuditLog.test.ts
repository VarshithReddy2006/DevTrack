import { beforeEach, describe, expect, it, vi } from 'vitest';

const findMock = vi.fn();
const aggregateMock = vi.fn();
const deleteManyMock = vi.fn();

vi.mock('../../../db/models/aiResponseAuditLog.model.js', () => ({
  AI_AUDIT_ERROR_CODES: ['provider_error', 'provider_timeout', 'provider_rate_limited', 'provider_circuit_open', 'provider_not_configured'],
  AIResponseAuditLog: {
    find: (...args: unknown[]) => findMock(...args),
    aggregate: (...args: unknown[]) => aggregateMock(...args),
    deleteMany: (...args: unknown[]) => deleteManyMock(...args),
  },
}));

import { AIResponseAuditLog } from '../../../modules/ai/audit/AIResponseAuditLog.js';

describe('AIResponseAuditLog (#992)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns cacheHitRate 0 instead of NaN when totalRequests is 0', async () => {
    aggregateMock.mockResolvedValueOnce([
      {
        totals: [{ totalRequests: 0, totalTokens: 0, averageLatency: 0, cachedCount: 0, moderationFlagCount: 0, hallucinationFlagCount: 0, safetyViolationCount: 0, failureCount: 0 }],
        providers: [],
        models: [],
      },
    ]);

    const stats = await AIResponseAuditLog.calculateStats('day');
    expect(stats.cacheHitRate).toBe(0);
    expect(Number.isNaN(stats.cacheHitRate)).toBe(false);
  });

  it('rejects negative, NaN, or non-finite days in clearOldEntries without calling deleteMany', async () => {
    await expect(AIResponseAuditLog.clearOldEntries(Number.NaN)).rejects.toMatchObject({ statusCode: 400 });
    await expect(AIResponseAuditLog.clearOldEntries(-1)).rejects.toMatchObject({ statusCode: 400 });
    await expect(AIResponseAuditLog.clearOldEntries(Number.POSITIVE_INFINITY)).rejects.toMatchObject({ statusCode: 400 });
    expect(deleteManyMock).not.toHaveBeenCalled();

    deleteManyMock.mockResolvedValueOnce({ deletedCount: 4 });
    expect(await AIResponseAuditLog.clearOldEntries(30)).toBe(4);
  });

  it('returns [] immediately for blank search queries without querying MongoDB', async () => {
    expect(await AIResponseAuditLog.search('   ')).toEqual([]);
    expect(findMock).not.toHaveBeenCalled();
  });
});
