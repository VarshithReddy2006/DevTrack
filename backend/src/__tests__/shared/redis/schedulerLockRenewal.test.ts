// The scheduler leader lock must outlive its TTL while a long sweep is still enqueueing.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';

const state = vi.hoisted(() => ({
  store: new Map<string, { owner: string; fencingToken: number; expiresAt: number }>(),
  fence: 0,
}));

vi.mock('../../../shared/mongo/distributedLock.js', () => ({
  acquireMongoLock: vi.fn(async (key: string, owner: string, ttlMs: number) => {
    const existing = state.store.get(key);
    if (existing && existing.expiresAt > Date.now() && existing.owner !== owner) {
      return { acquired: false, fencingToken: null };
    }
    const token = ++state.fence;
    state.store.set(key, { owner, fencingToken: token, expiresAt: Date.now() + ttlMs });
    return { acquired: true, fencingToken: token };
  }),
  renewMongoLock: vi.fn(async (key: string, owner: string, ttlMs: number) => {
    const existing = state.store.get(key);
    if (!existing || existing.owner !== owner || existing.expiresAt <= Date.now()) return false;
    existing.expiresAt = Date.now() + ttlMs;
    return true;
  }),
  releaseMongoLock: vi.fn(async (key: string, owner: string) => {
    const existing = state.store.get(key);
    if (!existing || existing.owner !== owner) return false;
    state.store.delete(key);
    return true;
  }),
}));

import { acquireSchedulerLock, releaseSchedulerLock } from '../../../shared/locks/syncLock.service.js';

const TTL_MS = 60_000;

describe('scheduler leader lock renewal (MongoDB)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    state.store.clear();
    state.fence = 0;
    vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1);
  });

  afterEach(async () => {
    await releaseSchedulerLock();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('keeps the lock held, and other replicas out, well past the original TTL', async () => {
    expect(await acquireSchedulerLock(TTL_MS)).toBe(true);

    // A sweep that runs for 2.5 TTLs.
    await vi.advanceTimersByTimeAsync(TTL_MS * 2.5);

    expect(state.store.size).toBe(1);
    expect(await acquireSchedulerLock(TTL_MS)).toBe(false);
  });

  it('stops renewing after release so the lock is free again', async () => {
    expect(await acquireSchedulerLock(TTL_MS)).toBe(true);
    await vi.advanceTimersByTimeAsync(TTL_MS * 2);
    expect(await releaseSchedulerLock()).toBe(true);
    expect(state.store.size).toBe(0);

    await vi.advanceTimersByTimeAsync(TTL_MS * 2);
    expect(state.store.size).toBe(0);
    expect(await acquireSchedulerLock(TTL_MS)).toBe(true);
  });
});
