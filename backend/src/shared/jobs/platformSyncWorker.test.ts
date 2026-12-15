import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { startPlatformSyncWorker, stopPlatformSyncWorker, STREAK_RECALC_COALESCE_MS } from './platformSyncWorker.js';

const mocks = vi.hoisted(() => ({
  sync: vi.fn(), xp: vi.fn(), streak: vi.fn(), started: vi.fn(), completed: vi.fn(), failed: vi.fn(),
  processor: null as null | ((job: unknown) => Promise<unknown>),
}));
vi.mock('../../modules/platform-sync/sync.service.js', () => ({ syncPlatform: mocks.sync }));
vi.mock('./contestRatingSyncWorker.js', () => ({ startContestRatingSyncWorker: vi.fn(), scheduleContestRatingSync: vi.fn().mockResolvedValue(undefined), stopContestRatingSyncWorker: vi.fn() }));
vi.mock('../../infrastructure/queues/WorkerFactory.js', () => ({ WorkerFactory: {
  createWorker: (_queue: unknown, processor: (job: unknown) => Promise<unknown>) => {
    mocks.processor = processor; return { on: vi.fn(), close: vi.fn() };
  },
} }));
vi.mock('../redis/index.js', () => ({ getRedisClient: vi.fn() }));
vi.mock('../logger.js', () => ({ logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() } }));
vi.mock('../sse/index.js', () => ({ eventBus: {
  emitSyncStarted: mocks.started, emitSyncCompleted: mocks.completed, emitSyncFailed: mocks.failed,
} }));
vi.mock('../syncState.js', () => ({ syncState: { beginSync: vi.fn(), completeSync: vi.fn() } }));
vi.mock('./queueFactory.js', () => ({ getXpProcessingQueue: () => ({ add: mocks.xp }), getStreakRecalcQueue: () => ({ add: mocks.streak }) }));
vi.mock('./dlq.service.js', () => ({ dlqService: { quarantineJob: vi.fn() } }));
vi.mock('../tracing/tracing.js', () => ({
  injectTraceIntoJob: (data: unknown) => data,
  runJobInTrace: (_data: unknown, run: () => Promise<unknown>) => run(),
}));

beforeEach(() => { vi.clearAllMocks(); startPlatformSyncWorker(); });
afterEach(async () => { await stopPlatformSyncWorker(); });
const job = { id: 'synthetic', data: { userId: 'owner', platformName: 'leetcode' }, attemptsMade: 0 };

it('starts, schedules and drains contest rating synchronization with the sync pool', async () => {
  const ratings = await import('./contestRatingSyncWorker.js');
  expect(ratings.startContestRatingSyncWorker).toHaveBeenCalledTimes(1);
  expect(ratings.scheduleContestRatingSync).toHaveBeenCalledTimes(1);
  await stopPlatformSyncWorker();
  expect(ratings.stopContestRatingSyncWorker).toHaveBeenCalledTimes(1);
});

it.each([true, false])('does not duplicate coordinator notifications for success=%s', async success => {
  const result = { success, platform: 'leetcode', error: success ? undefined : 'provider unavailable' };
  mocks.sync.mockResolvedValueOnce(result);
  expect(await mocks.processor!(job)).toEqual(result);
  expect(mocks.started).not.toHaveBeenCalled();
  expect(mocks.completed).not.toHaveBeenCalled();
  expect(mocks.failed).not.toHaveBeenCalled();
  expect(mocks.xp).toHaveBeenCalledTimes(success ? 1 : 0);
  expect(mocks.streak).toHaveBeenCalledTimes(success ? 1 : 0);
});
it('still reports and propagates exceptional worker failures for queue retry handling', async () => {
  mocks.sync.mockRejectedValueOnce(new Error('unexpected failure'));
  await expect(mocks.processor!(job)).rejects.toThrow('unexpected failure');
  expect(mocks.failed).toHaveBeenCalledExactlyOnceWith('owner', 'leetcode', 'unexpected failure', 'synthetic');
});

const syncJob = (id: string, platformName = 'leetcode', userId = 'owner') =>
  ({ id, data: { userId, platformName }, attemptsMade: 0 });
const solved = (previousSolved: number, totalSolved: number) => ({
  success: true, platform: 'leetcode',
  stats: { totalSolved, previousSolved, deltaSolved: Math.max(0, totalSolved - previousSolved), isFirstSync: false },
});
const xpJobIds = () => mocks.xp.mock.calls.map(call => (call[2] as { jobId: string }).jobId);

it('coalesces streak recalculation for concurrent platform syncs of one user', async () => {
  mocks.sync.mockResolvedValue({ success: true, platform: 'x' });
  await Promise.all([
    mocks.processor!(syncJob('sync-leetcode-owner-1', 'leetcode')),
    mocks.processor!(syncJob('sync-codeforces-owner-1', 'codeforces')),
  ]);

  expect(mocks.streak).toHaveBeenCalledTimes(2);
  const [first, second] = mocks.streak.mock.calls.map(call => call[2]);
  // No timestamp in the job id: both enqueues carry the same per-user deduplication key.
  expect(first.jobId).toBeUndefined();
  expect(first.deduplication).toEqual({ id: 'streak-recalc-owner', ttl: STREAK_RECALC_COALESCE_MS });
  expect(second).toEqual(first);
  expect(first.delay).toBe(STREAK_RECALC_COALESCE_MS);
});

it('keeps streak deduplication keys separate per user', async () => {
  mocks.sync.mockResolvedValue({ success: true, platform: 'x' });
  await mocks.processor!(syncJob('a', 'leetcode', 'user-a'));
  await mocks.processor!(syncJob('b', 'leetcode', 'user-b'));
  const ids = mocks.streak.mock.calls.map(call => call[2].deduplication.id);
  expect(ids).toEqual(['streak-recalc-user-a', 'streak-recalc-user-b']);
});

it('gives a fluctuating solve count 10 -> 9 -> 10 distinct XP job ids for the new solve', async () => {
  mocks.sync
    .mockResolvedValueOnce(solved(0, 10))
    .mockResolvedValueOnce(solved(10, 9))
    .mockResolvedValueOnce(solved(9, 10));
  await mocks.processor!(syncJob('sync-leetcode-owner-100'));
  await mocks.processor!(syncJob('sync-leetcode-owner-200'));
  await mocks.processor!(syncJob('sync-leetcode-owner-300'));

  const ids = xpJobIds();
  expect(new Set(ids).size).toBe(3);
  const [firstTen, drop, backToTen] = mocks.xp.mock.calls.map(call => call[1].sourceId as string);
  expect(backToTen).not.toBe(firstTen);
  expect(backToTen).toBe('sync_owner_leetcode_9_10_sync-leetcode-owner-300');
  expect(drop).toBe('sync_owner_leetcode_9');
});

it('keeps the same XP job id when the same sync run is delivered twice', async () => {
  mocks.sync.mockResolvedValue(solved(5, 8));
  await mocks.processor!(syncJob('sync-leetcode-owner-100'));
  await mocks.processor!(syncJob('sync-leetcode-owner-100'));
  const [a, b] = xpJobIds();
  expect(a).toBe(b);
});

it('keeps a stable count-based key for syncs that found no new solves', async () => {
  mocks.sync.mockResolvedValue(solved(10, 10));
  await mocks.processor!(syncJob('sync-leetcode-owner-100'));
  await mocks.processor!(syncJob('sync-leetcode-owner-200'));
  const [a, b] = xpJobIds();
  expect(a).toBe(b);
  expect(a).toBe('xp-sync-leetcode-owner-sync_owner_leetcode_10');
});

it('does not fail the sync when the streak enqueue throws', async () => {
  mocks.sync.mockResolvedValueOnce({ success: true, platform: 'leetcode' });
  mocks.streak.mockRejectedValueOnce(new Error('redis down'));
  await expect(mocks.processor!(syncJob('s'))).resolves.toMatchObject({ success: true });
});
