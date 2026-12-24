// Unit tests for MongoDB-backed distributed locking and monotonic fencing tokens.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { DistributedLockModel } from '../../../shared/mongo/distributedLock.js';
import {
  DistributedLock,
  acquireDistributedLock,
  acquireWithRetry,
  clearTestFallbackLocks,
  extendDistributedLock,
  formatFenceKey,
  formatJobLockKey,
  releaseDistributedLock,
  withDistributedLock,
} from '../../../shared/locks/distributedLock.js';

describe('DistributedLock (MongoDB-backed, zero Redis)', () => {
  const locks = new Map<string, { _id: string; ownerToken: string; fencingToken: number; expiresAt: Date }>();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    locks.clear();
    clearTestFallbackLocks();
    vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1);

    vi.spyOn(DistributedLockModel, 'findOneAndUpdate').mockImplementation((async (filter: any, update: any) => {
      const id = filter._id;
      const now = new Date();
      const existing = locks.get(id);
      if (filter.ownerToken && (!existing || existing.ownerToken !== filter.ownerToken)) {
        return null;
      }
      if (filter.$or && existing) {
        const canTake =
          existing.ownerToken === update.$set.ownerToken ||
          existing.expiresAt.getTime() <= now.getTime();
        if (!canTake) throw Object.assign(new Error('duplicate key'), { code: 11000 });
      }
      const next = {
        _id: id,
        ownerToken: update.$set.ownerToken ?? existing?.ownerToken ?? '',
        fencingToken: (existing?.fencingToken ?? 0) + (update.$inc?.fencingToken ?? 0),
        expiresAt: update.$set.expiresAt,
      };
      locks.set(id, next);
      return next;
    }) as any);

    vi.spyOn(DistributedLockModel, 'updateOne').mockImplementation((async (filter: any, update: any) => {
      const existing = locks.get(filter._id);
      if (!existing || existing.ownerToken !== filter.ownerToken) {
        return { matchedCount: 0, modifiedCount: 0 };
      }
      existing.expiresAt = update.$set.expiresAt;
      return { matchedCount: 1, modifiedCount: 1 };
    }) as any);

    vi.spyOn(DistributedLockModel, 'deleteOne').mockImplementation((async (filter: any) => {
      const existing = locks.get(filter._id);
      if (!existing || existing.ownerToken !== filter.ownerToken) {
        return { deletedCount: 0 };
      }
      locks.delete(filter._id);
      return { deletedCount: 1 };
    }) as any);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('formats lock and fence keys consistently', () => {
    expect(formatJobLockKey('sync')).toBe('devtrack:lock:job:sync');
    expect(formatJobLockKey('custom:key')).toBe('custom:key');
    expect(formatFenceKey('devtrack:lock:job:sync')).toBe('lock:fence:sync');
  });

  it('acquires exclusively, rejects contenders, issues monotonic fencing tokens, and releases safely', async () => {
    const first = await acquireDistributedLock('job-a', { ttlMs: 5_000, ownerToken: 'owner-1' });
    expect(first).not.toBeNull();
    expect(first!.isHeld).toBe(true);
    expect(first!.fencingToken).toBe(1);

    const contended = await acquireDistributedLock('job-a', { ttlMs: 5_000, ownerToken: 'owner-2' });
    expect(contended).toBeNull();

    // Advance past TTL so owner-2 can take over with a strictly higher fencing token
    vi.advanceTimersByTime(6_000);
    const second = await acquireDistributedLock('job-a', { ttlMs: 5_000, ownerToken: 'owner-2' });
    expect(second).not.toBeNull();
    expect(second!.fencingToken).toBe(2);

    // Owner-1 releasing must NOT remove owner-2's lock
    expect(await releaseDistributedLock(first!)).toBe(false);
    expect(locks.get('devtrack:lock:job:job-a')?.ownerToken).toBe('owner-2');

    expect(await extendDistributedLock(second!, 10_000)).toBe(true);
    expect(await releaseDistributedLock(second!)).toBe(true);
    expect(locks.has('devtrack:lock:job:job-a')).toBe(false);
  });

  it('supports withDistributedLock and returns lock_held when contended', async () => {
    const holder = await acquireDistributedLock('exclusive', { ttlMs: 5_000 });
    expect(holder).not.toBeNull();

    const skipped = await withDistributedLock('exclusive', async () => 'should-not-run');
    expect(skipped).toEqual({ executed: false, reason: 'lock_held' });

    await holder!.release();
    const ran = await withDistributedLock('exclusive', async () => 42);
    expect(ran).toEqual({ executed: true, result: 42 });
  });

  it('retries acquisition and falls back when MongoDB is disconnected only if opted in', async () => {
    vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(0);

    const noFallback = new DistributedLock('offline-job');
    expect(await noFallback.acquire()).toBe(false);
    expect(noFallback.lastFailureReason).toBe('redis_not_ready');

    const withFallback = await acquireWithRetry('offline-job', {
      fallbackOnRedisUnavailable: true,
      maxAttempts: 2,
      retryDelayMs: 10,
      ttlMs: 1_000,
    });
    expect(withFallback).not.toBeNull();
    expect(await withFallback!.release()).toBe(true);
  });
});
