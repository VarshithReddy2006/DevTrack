// QuotaService.refundQuota unit tests for the MongoDB-backed implementation (zero Redis dependency).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { AiDailyQuotaModel } from '../../../shared/mongo/kvStore.js';
import { logger } from '../../../shared/logger.js';
import { QuotaService } from '../quota.service.js';

const userId = 'refund-user';
const now = new Date('2026-11-27T18:00:00.000Z');

describe('QuotaService.refundQuota (MongoDB)', () => {
  const docs = new Map<string, number>();
  const quota = new QuotaService();
  const key = quota.getQuotaKey(userId, 'explanation', '20261127');

  beforeEach(() => {
    vi.restoreAllMocks();
    docs.clear();
    vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1);
    vi.spyOn(AiDailyQuotaModel, 'updateOne').mockImplementation((async (filter: any, update: any) => {
      const current = docs.get(filter._id) ?? 0;
      if (current > (filter.used?.$gt ?? 0)) {
        docs.set(filter._id, current + (update.$inc?.used ?? 0));
      }
      return { modifiedCount: 1 };
    }) as any);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('decrements the counter for the day the unit was taken', async () => {
    docs.set(key, 4);
    await quota.refundQuota(userId, 'explanation', now);
    expect(docs.get(key)).toBe(3);
  });

  it('does not go below zero or create a missing document', async () => {
    await quota.refundQuota(userId, 'explanation', now);
    expect(docs.has(key)).toBe(false);
  });

  it('logs and swallows MongoDB errors', async () => {
    const warn = vi.spyOn(logger, 'warn');
    vi.spyOn(AiDailyQuotaModel, 'updateOne').mockRejectedValueOnce(new Error('ECONNRESET'));

    await expect(quota.refundQuota(userId, 'explanation', now)).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith('[QuotaService] MongoDB quota refund failed', {
      userId,
      feature: 'explanation',
      error: 'ECONNRESET',
    });
  });

  it('does nothing when MongoDB is disconnected', async () => {
    vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(0);
    const spy = vi.spyOn(AiDailyQuotaModel, 'updateOne');
    await quota.refundQuota(userId, 'explanation', now);
    expect(spy).not.toHaveBeenCalled();
  });
});
