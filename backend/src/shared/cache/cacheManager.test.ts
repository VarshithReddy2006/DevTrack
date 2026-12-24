import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cacheManager, CACHE_KEYS } from './cacheManager.js';
import { getMetricsSnapshot } from '../requestMetrics.js';

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

vi.mock('../logger.js', () => ({ logger: { debug: vi.fn(), warn: vi.fn() } }));

const key = CACHE_KEYS.dashboard('owner');

beforeEach(async () => {
  await cacheManager.invalidateDashboard('owner');
  await cacheManager.invalidateDashboard('other');
  vi.clearAllMocks();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it('coalesces ten simultaneous cold and expired reads into one load per batch', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const load = vi.fn(async () => ({ total: 1 }));
  for (let batch = 1; batch <= 2; batch++) {
    const results = await Promise.all(Array.from({ length: 10 }, () => cacheManager.getOrSet(key, load)));
    expect(results).toEqual(Array(10).fill({ total: 1 }));
    expect(load).toHaveBeenCalledTimes(batch);
    await cacheManager.getOrSet(key, load);
    expect(load).toHaveBeenCalledTimes(batch);
    vi.setSystemTime(Date.now() + 300_001);
  }
  expect(cacheManager.getReadStats().inFlight).toBe(0);
});

it('keeps users isolated and reloads only the invalidated dashboard', async () => {
  const otherKey = CACHE_KEYS.dashboard('other');
  const load = vi.fn(async () => 'owner');
  const otherLoad = vi.fn(async () => 'other');
  await cacheManager.getOrSet(key, load);
  await cacheManager.getOrSet(otherKey, otherLoad);
  await cacheManager.invalidateDashboard('owner');
  expect(await cacheManager.getOrSet(key, load)).toBe('owner');
  expect(await cacheManager.getOrSet(otherKey, otherLoad)).toBe('other');
  expect(load).toHaveBeenCalledTimes(2);
  expect(otherLoad).toHaveBeenCalledTimes(1);
});

it('detaches an invalidated load without letting its cleanup remove a newer load', async () => {
  const old = deferred<string>();
  const fresh = deferred<string>();
  const started = deferred<void>();
  const oldRead = cacheManager.getOrSet(key, () => { started.resolve(); return old.promise; });
  await started.promise;
  await cacheManager.invalidateDashboard('owner');
  const freshStarted = deferred<void>();
  const freshLoad = vi.fn(() => { freshStarted.resolve(); return fresh.promise; });
  const freshRead = cacheManager.getOrSet(key, freshLoad);
  await freshStarted.promise;
  old.resolve('old');
  expect(await oldRead).toBe('old');
  const joined = cacheManager.getOrSet(key, freshLoad);
  fresh.resolve('fresh');
  expect(await freshRead).toBe('fresh');
  expect(await joined).toBe('fresh');
  expect(freshLoad).toHaveBeenCalledTimes(1);
  expect(await cacheManager.getOrSet(key, async () => 'wrong')).toBe('fresh');
});

it('rejects a stale cache fill after invalidation', async () => {
  const old = deferred<string>();
  const started = deferred<void>();
  const read = cacheManager.getOrSet(key, () => { started.resolve(); return old.promise; });
  await started.promise;
  await cacheManager.invalidateDashboard('owner');
  old.resolve('stale');
  await read;
  expect(await cacheManager.getOrSet(key, async () => 'fresh')).toBe('fresh');
});

it('releases failed loaders and allows a subsequent retry', async () => {
  const fail = vi.fn(async () => { throw new Error('database unavailable'); });
  const results = await Promise.allSettled(Array.from({ length: 10 }, () => cacheManager.getOrSet(key, fail)));
  expect(results.every(result => result.status === 'rejected')).toBe(true);
  expect(fail).toHaveBeenCalledTimes(1);
  expect(cacheManager.getReadStats().inFlight).toBe(0);
  expect(await cacheManager.getOrSet(key, async () => 'recovered')).toBe('recovered');
});

it('does not throw when invalidating all user cache keys', async () => {
  await expect(cacheManager.invalidateAllUserCache('owner')).resolves.toBeUndefined();
});

it('reports cache counters in the existing request metrics snapshot', async () => {
  const before = getMetricsSnapshot().cache;
  await cacheManager.getOrSet(key, async () => 'data');
  await cacheManager.getOrSet(key, async () => 'wrong');
  const after = getMetricsSnapshot().cache;
  expect(after.hits - before.hits).toBe(1);
  expect(after.misses - before.misses).toBe(1);
  expect(after.loads - before.loads).toBe(1);
  expect(after.inFlight).toBe(0);
});

it('returns cache stats from bounded in-memory LRU cache', async () => {
  await cacheManager.getOrSet(key, async () => 'data');
  const stats = await cacheManager.getCacheStats('cache:dashboard:*');
  expect(stats.keys).toBeGreaterThanOrEqual(1);
  expect(stats.memory).toBe('in-memory-lru');
});

it('supports getStale and warmUserCache without external Redis', async () => {
  const stale = await cacheManager.getStale(key, async () => 'db-fallback');
  expect(stale).toEqual({ data: 'db-fallback', isStale: false });
  await expect(cacheManager.warmUserCache('u1', { analytics: {}, streak: {}, xp: {} })).resolves.toBeUndefined();
});
