import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConnectedPlatform, SyncJob } from '../../../db/models/index.js';
import { getAdapter } from '../../../modules/platform-sync/adapters/index.js';
import { syncAllPlatforms, syncPlatform } from '../../../modules/platform-sync/sync.service.js';
import { acquireSyncLock, releaseSyncLock } from '../../../shared/redis/syncLock.service.js';
import { EXTEND_LOCK_LUA_SCRIPT, RELEASE_LOCK_LUA_SCRIPT } from '../../../shared/redis/distributedLock.js';

// A tiny in-memory Redis whose key expiry follows a clock the test advances by hand.
const fake = vi.hoisted(() => {
  const state = { now: 0, store: new Map<string, { value: string; expiresAt: number }>() };
  const live = (key: string) => {
    const entry = state.store.get(key);
    if (entry && entry.expiresAt <= state.now) state.store.delete(key);
    return state.store.get(key);
  };
  const client = {
    status: 'ready',
    set: vi.fn(async (key: string, value: string, _px: string, ttl: number, _nx: string) => {
      if (live(key)) return null;
      state.store.set(key, { value, expiresAt: state.now + ttl });
      return 'OK';
    }),
    eval: vi.fn(async (script: string, _keys: number, key: string, token: string, ttl?: number) => {
      const entry = live(key);
      if (!entry || entry.value !== token) return 0;
      if (script.includes('pexpire')) { entry.expiresAt = state.now + Number(ttl); return 1; }
      state.store.delete(key);
      return 1;
    }),
    del: vi.fn(async (key: string) => (state.store.delete(key) ? 1 : 0)),
  };
  return { state, live, client };
});

vi.mock('../../../shared/redis/client.js', async importOriginal => ({
  ...(await importOriginal<typeof import('../../../shared/redis/client.js')>()),
  getRedisClient: () => fake.client,
}));
vi.mock('../../../shared/sse/index.js', () => ({ eventBus: { emitSyncStarted: vi.fn(), emitSyncCompleted: vi.fn(), emitSyncFailed: vi.fn() } }));
vi.mock('../../../shared/jobs/queueFactory.js', () => ({ getReadinessDsaQueue: () => ({ add: vi.fn() }) }));
vi.mock('../../../modules/daily-challenge/daily-challenge.service.js', () => ({ checkChallengeCompletion: vi.fn().mockResolvedValue(false) }));

const owner = '000000000000000000000895';
const lockKey = `sse:sync:lock:${owner}:github`;
const LOCK_TTL_MS = 30_000;

// Move time forward in small steps so each renewal runs at its own moment, as it would in real time.
async function advance(ms: number) {
  const step = 1_000;
  for (let elapsed = 0; elapsed < ms; elapsed += step) {
    fake.state.now += step;
    await vi.advanceTimersByTimeAsync(step);
  }
}

beforeEach(() => {
  fake.state.now = 1_000_000;
  fake.state.store.clear();
  fake.client.status = 'ready';
  vi.clearAllMocks();
  // Only the renewal timers are faked, so database I/O keeps running normally.
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe('sync lock renewal', () => {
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
    fake.client.eval.mockClear();
    await advance(2 * LOCK_TTL_MS);
    expect(fake.client.eval).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('renews only with its own owner token and leaves a successor lock alone on release', async () => {
    await acquireSyncLock(owner, 'github');
    const token = fake.live(lockKey)!.value;
    expect(token).not.toBe('1');
    // Simulate the lease being lost and another worker taking over.
    fake.state.store.set(lockKey, { value: 'other-worker', expiresAt: fake.state.now + LOCK_TTL_MS });
    await advance(LOCK_TTL_MS / 3);
    expect(fake.client.eval).toHaveBeenCalledWith(EXTEND_LOCK_LUA_SCRIPT, 1, lockKey, token, LOCK_TTL_MS);
    expect(vi.getTimerCount()).toBe(0); // renewal gives up once ownership is gone
    expect(await releaseSyncLock(owner, 'github')).toBe(false);
    expect(fake.live(lockKey)?.value).toBe('other-worker');
    expect(fake.client.eval).not.toHaveBeenCalledWith(RELEASE_LOCK_LUA_SCRIPT, 1, lockKey, 'other-worker');
  });

  it('never deletes a lock this process did not acquire', async () => {
    fake.state.store.set(lockKey, { value: 'other-worker', expiresAt: fake.state.now + LOCK_TTL_MS });
    expect(await releaseSyncLock(owner, 'github')).toBe(false);
    expect(fake.live(lockKey)?.value).toBe('other-worker');
    expect(fake.client.del).not.toHaveBeenCalled();
  });

  it('keeps retrying renewal after a transient Redis error', async () => {
    await acquireSyncLock(owner, 'github');
    fake.client.eval.mockRejectedValueOnce(new Error('ECONNRESET'));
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

    // Three lock lifetimes pass while the upstream API is still answering.
    await advance(3 * LOCK_TTL_MS);
    expect(fake.live(lockKey)).toBeDefined();
    // A second worker still cannot take the lock, so it cannot write conflicting rows.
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
    expect(fake.client.set).not.toHaveBeenCalled();
  });
});
