// QuotaService unit tests for the MongoDB-backed implementation (zero Redis dependency).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { AiDailyQuotaModel } from '../../../shared/mongo/kvStore.js';
import { logger } from '../../../shared/logger.js';
import { QuotaService } from '../quota.service.js';

const userId = 'quota-user';
const now = new Date('2026-11-27T18:00:00.000Z');

describe('QuotaService (MongoDB atomic counters)', () => {
  const docs = new Map<string, { _id: string; userId: string; feature: string; day: string; used: number; expiresAt: Date }>();
  const quota = new QuotaService({ capped: 3 });

  beforeEach(() => {
    vi.restoreAllMocks();
    docs.clear();
    vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1);

    vi.spyOn(AiDailyQuotaModel, 'findOneAndUpdate').mockImplementation((async (filter: any, update: any) => {
      const existing = docs.get(filter._id);
      if (existing) {
        if (existing.used >= filter.used.$lt) {
          throw Object.assign(new Error('duplicate key'), { code: 11000 });
        }
        existing.used += update.$inc.used;
        return { ...existing };
      }
      const created = {
        _id: filter._id,
        ...update.$setOnInsert,
        used: update.$inc.used,
      };
      docs.set(filter._id, created);
      return { ...created };
    }) as any);

    vi.spyOn(AiDailyQuotaModel, 'find').mockImplementation(((filter: any) => ({
      async lean() {
        return filter._id.$in.map((k: string) => docs.get(k)).filter(Boolean);
      },
    })) as any);

    vi.spyOn(AiDailyQuotaModel, 'deleteOne').mockImplementation((async (filter: any) => {
      docs.delete(filter._id);
    }) as any);

    vi.spyOn(AiDailyQuotaModel, 'deleteMany').mockImplementation((async (filter: any) => {
      for (const [k, v] of docs.entries()) {
        if (v.userId === filter.userId && v.day === filter.day) docs.delete(k);
      }
    }) as any);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('checks and increments atomically up to the daily limit', async () => {
    const first = await quota.checkAndConsumeQuota(userId, 'capped', now);
    expect(first).toMatchObject({ allowed: true, used: 1, remaining: 2, limit: 3 });
    expect((await quota.checkAndConsumeQuota(userId, 'capped', now)).allowed).toBe(true);
    expect((await quota.checkAndConsumeQuota(userId, 'capped', now)).allowed).toBe(true);

    for (let i = 0; i < 3; i++) {
      expect(await quota.checkAndConsumeQuota(userId, 'capped', now)).toMatchObject({
        allowed: false,
        used: 3,
        remaining: 0,
        limit: 3,
      });
    }
  });

  it('never lets concurrent calls exceed the limit', async () => {
    const results = await Promise.all(
      Array.from({ length: 20 }, () => quota.checkAndConsumeQuota(userId, 'capped', now))
    );
    expect(results.filter((r) => r.allowed)).toHaveLength(3);
    expect(results.filter((r) => !r.allowed)).toHaveLength(17);
  });

  it('fails open with a warning when MongoDB throws', async () => {
    const warn = vi.spyOn(logger, 'warn');
    vi.spyOn(AiDailyQuotaModel, 'findOneAndUpdate').mockRejectedValueOnce(new Error('mongo timeout'));

    const res = await quota.checkAndConsumeQuota(userId, 'capped', now);
    expect(res).toMatchObject({ allowed: true, used: 0, remaining: 3, limit: 3 });
    expect(warn).toHaveBeenCalledWith('[QuotaService] MongoDB quota check failed; failing open', {
      error: 'mongo timeout',
    });
  });

  it('reads status and sanitizes negative counters and resets quotas', async () => {
    const k1 = quota.getQuotaKey(userId, 'capped', '20261127');
    const k2 = quota.getQuotaKey(userId, 'interview', '20261127');
    docs.set(k1, { _id: k1, userId, feature: 'capped', day: '20261127', used: 2, expiresAt: now });
    docs.set(k2, { _id: k2, userId, feature: 'interview', day: '20261127', used: -4, expiresAt: now });

    const status = await quota.getQuotaStatus(userId, ['capped', 'interview'], now);
    expect(status.capped).toMatchObject({ used: 2, remaining: 1, limit: 3 });
    expect(status.interview).toMatchObject({ used: 0, remaining: 10, limit: 10 });

    await quota.resetQuota(userId, 'capped', now);
    expect(docs.has(k1)).toBe(false);
    expect(docs.has(k2)).toBe(true);

    await quota.resetQuota(userId, undefined, now);
    expect(docs.size).toBe(0);
  });

  it('denies zero-limit features without touching MongoDB', async () => {
    const zeroQuota = new QuotaService({ disabled: 0 });
    const spy = vi.spyOn(AiDailyQuotaModel, 'findOneAndUpdate');
    expect(await zeroQuota.checkAndConsumeQuota(userId, 'disabled', now)).toMatchObject({
      allowed: false,
      used: 0,
      remaining: 0,
      limit: 0,
    });
    expect(spy).not.toHaveBeenCalled();
  });
});
