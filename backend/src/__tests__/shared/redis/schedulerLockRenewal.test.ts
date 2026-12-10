// The scheduler leader lock must outlive its TTL while a long sweep is still enqueueing.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as redisClientModule from '../../../shared/redis/client.js';
import {
  ACQUIRE_WITH_FENCE_LUA_SCRIPT,
  EXTEND_LOCK_LUA_SCRIPT,
  RELEASE_LOCK_LUA_SCRIPT,
} from '../../../shared/redis/distributedLock.js';
import { acquireSchedulerLock, releaseSchedulerLock } from '../../../shared/redis/syncLock.service.js';

const TTL_MS = 60_000;

describe('scheduler leader lock renewal', () => {
  let store: Map<string, { value: string; expiresAt: number }>;
  let fence = 0;

  const live = (key: string) => {
    const entry = store.get(key);
    if (entry && entry.expiresAt <= Date.now()) store.delete(key);
    return store.get(key) ?? null;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    store = new Map();
    fence = 0;
    const fakeRedis = {
      status: 'ready',
      set: vi.fn(),
      incr: vi.fn(),
      eval: vi.fn(async (script: string, _n: number, key: string, ...args: unknown[]) => {
        if (script === ACQUIRE_WITH_FENCE_LUA_SCRIPT) {
          if (live(key)) return 0;
          store.set(key, { value: String(args[1]), expiresAt: Date.now() + Number(args[2]) });
          return ++fence;
        }
        if (script === EXTEND_LOCK_LUA_SCRIPT) {
          const entry = live(key);
          if (!entry || entry.value !== args[0]) return 0;
          entry.expiresAt = Date.now() + Number(args[1]);
          return 1;
        }
        if (script === RELEASE_LOCK_LUA_SCRIPT) {
          const entry = live(key);
          if (!entry || entry.value !== args[0]) return 0;
          store.delete(key);
          return 1;
        }
        return 0;
      }),
    };
    vi.spyOn(redisClientModule, 'getRedisClient').mockReturnValue(fakeRedis as never);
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

    expect(store.size).toBe(1);
    expect(await acquireSchedulerLock(TTL_MS)).toBe(false);
  });

  it('stops renewing after release so the lock is free again', async () => {
    expect(await acquireSchedulerLock(TTL_MS)).toBe(true);
    await vi.advanceTimersByTimeAsync(TTL_MS * 2);
    expect(await releaseSchedulerLock()).toBe(true);
    expect(store.size).toBe(0);

    await vi.advanceTimersByTimeAsync(TTL_MS * 2);
    expect(store.size).toBe(0);
    expect(await acquireSchedulerLock(TTL_MS)).toBe(true);
  });
});
