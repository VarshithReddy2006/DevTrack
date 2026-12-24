import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { ConnectedPlatform, SyncJob } from '../../../db/models/index.js';
import { getAdapter } from '../../../modules/platform-sync/adapters/index.js';
import { syncAllPlatforms, syncPlatform } from '../../../modules/platform-sync/sync.service.js';

const fake = vi.hoisted(() => {
  const state = { now: 1_000_000, store: new Map<string, { owner: string; fencingToken: number; expiresAt: number }>(), fence: 0 };
  const live = (key: string) => {
    const entry = state.store.get(key);
    if (entry && entry.expiresAt <= state.now) state.store.delete(key);
    return state.store.get(key);
  };
  const acquireMongoLock = vi.fn(async (key: string, owner: string, ttlMs: number) => {
    if (live(key)) return { acquired: false, fencingToken: null };
    const token = ++state.fence;
    state.store.set(key, { owner, fencingToken: token, expiresAt: state.now + ttlMs });
    return { acquired: true, fencingToken: token };
  });
  const renewMongoLock = vi.fn(async (key: string, owner: string, ttlMs: number) => {
    const entry = live(key);
    if (!entry || entry.owner !== owner) return false;
    entry.expiresAt = state.now + ttlMs;
    return true;
  });
  const releaseMongoLock = vi.fn(async (key: string, owner: string) => {
    const entry = live(key);
    if (!entry || entry.owner !== owner) return false;
    state.store.delete(key);
    return true;
  });
  return { state, live, acquireMongoLock, renewMongoLock, releaseMongoLock };
});

vi.mock('../../../shared/mongo/distributedLock.js', () => ({
  acquireMongoLock: fake.acquireMongoLock,
  renewMongoLock: fake.renewMongoLock,
  releaseMongoLock: fake.releaseMongoLock,
}));
vi.mock('../../../shared/sse/index.js', () => ({ eventBus: { emitSyncStarted: vi.fn(), emitSyncCompleted: vi.fn(), emitSyncFailed: vi.fn() } }));
vi.mock('../../../shared/jobs/queueFactory.js', () => ({ getReadinessDsaQueue: () => ({ add: vi.fn() }) }));
vi.mock('../../../modules/daily-challenge/daily-challenge.service.js', () => ({ checkChallengeCompletion: vi.fn().mockResolvedValue(false) }));

import { acquireSyncLock, releaseSyncLock } from '../../../shared/locks/syncLock.service.js';

const owner = '000000000000000000000895';
const lockKey = `sync:lock:${owner}:github`;
const LOCK_TTL_MS = 30_000;

async function advance(ms: number) {
  const step = LOCK_TTL_MS / 3;
  for (let elapsed = 0; elapsed < ms; elapsed += step) {
    fake.state.now += step;
    await vi.advanceTimersByTimeAsync(step);
  }
}

beforeEach(() => {
  fake.state.now = 1_000_000;
  fake.state.store.clear();
  fake.state.fence = 0;
  vi.clearAllMocks();
  vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1);
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe('sync lock renewal (MongoDB)', () => {
  it('keeps the lock held past its initial TTL until it is released', async () => {
    expect(await acquireSyncLock(owner, 'github')).toBe(true);
    await advance(3 * LOCK_TTL_MS);
    expect(fake.live(lockKey)).toBeDefined();
    expect(await acquireSyncLock(owner, 'github')).toBe(false);
    expect(await releaseSyncLock(owner, 'github')).toBe(true);
    expect(fake.live(lockKey)).toBeUndefined();
  });

  it('stops renewing once the lock is released', async () => {
    await acquireSyncLock(owner, 'github');
    await releaseSyncLock(owner, 'github');
    fake.renewMongoLock.mockClear();
    await advance(2 * LOCK_TTL_MS);
    expect(fake.renewMongoLock).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('renews only with its own owner token and leaves a successor lock alone on release', async () => {
    await acquireSyncLock(owner, 'github');
    const token = fake.live(lockKey)!.owner;
    expect(token).not.toBe('1');
    fake.state.store.set(lockKey, { owner: 'other-worker', fencingToken: 99, expiresAt: fake.state.now + LOCK_TTL_MS });
    await advance(LOCK_TTL_MS / 3);
    expect(fake.renewMongoLock).toHaveBeenCalledWith(lockKey, token, LOCK_TTL_MS);
    expect(vi.getTimerCount()).toBe(0);
    expect(await releaseSyncLock(owner, 'github')).toBe(false);
    expect(fake.live(lockKey)?.owner).toBe('other-worker');
  });

  it('never deletes a lock this process did not acquire', async () => {
    fake.state.store.set(lockKey, { owner: 'other-worker', fencingToken: 5, expiresAt: fake.state.now + LOCK_TTL_MS });
    expect(await releaseSyncLock(owner, 'github')).toBe(false);
    expect(fake.live(lockKey)?.owner).toBe('other-worker');
  });

  it('keeps retrying renewal after a transient MongoDB error', async () => {
    await acquireSyncLock(owner, 'github');
    fake.renewMongoLock.mockRejectedValueOnce(new Error('ECONNRESET'));
    await advance(LOCK_TTL_MS / 3);
    await advance(LOCK_TTL_MS / 3);
    expect(fake.live(lockKey)).toBeDefined();
    expect(vi.getTimerCount()).toBe(1);
    await releaseSyncLock(owner, 'github');
  });
});

describe('syncPlatform with a slow upstream scrape', () => {
  it('holds the platform lock for the whole scrape and releases it afterwards', async () => {
    await ConnectedPlatform.create({ userId: owner, platformName: 'github', username: 'synthetic', profileUrl: 'https://example.test' });
    let finishScrape!: () => void;
    const scrape = new Promise<void>(resolve => { finishScrape = resolve; });
    vi.spyOn(getAdapter('github'), 'sync').mockImplementation(async () => {
      await scrape;
      return { success: true, stats: { totalSolved: 1, easySolved: 0, mediumSolved: 0, hardSolved: 0, rawData: {} }, submissions: [] } as never;
    });

    const running = syncPlatform(owner, 'github');
    await vi.waitFor(async () => { expect(await SyncJob.countDocuments({ userId: owner, status: 'running' })).toBe(1); });

    await advance(3 * LOCK_TTL_MS);
    expect(fake.live(lockKey)).toBeDefined();
    expect(await acquireSyncLock(owner, 'github')).toBe(false);

    finishScrape();
    expect(await running).toMatchObject({ success: true });
    expect(fake.live(lockKey)).toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('userId validation', () => {
  it('syncAllPlatforms rejects an invalid userId', async () => {
    await expect(syncAllPlatforms('not-an-object-id')).rejects.toThrow('Invalid user id');
  });

  it('syncPlatform fails cleanly for an invalid userId without touching the lock', async () => {
    expect(await syncPlatform('not-an-object-id', 'github')).toEqual({
      platform: 'github', success: false, error: 'Invalid user id',
    });
    expect(fake.acquireMongoLock).not.toHaveBeenCalled();
  });
});
