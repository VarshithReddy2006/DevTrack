// The mission sweep keeps its lock for as long as it runs and records a durable per-period checkpoint.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const gen = vi.hoisted(() => ({ daily: vi.fn(async (_now?: Date) => {}), weekly: vi.fn(async (_now?: Date) => {}) }));
vi.mock('../../../modules/missions/missionGenerator.service.js', () => ({
  generateDailyMissions: gen.daily,
  generateWeeklyMissions: gen.weekly,
}));

import * as redisClientModule from '../../../shared/redis/client.js';
import {
  ACQUIRE_WITH_FENCE_LUA_SCRIPT,
  EXTEND_LOCK_LUA_SCRIPT,
  RELEASE_LOCK_LUA_SCRIPT,
  acquireDistributedLock,
} from '../../../shared/redis/distributedLock.js';
import { runScheduledMissionSweep } from '../../../shared/scheduler/missionScheduler.js';
import { MissionSweepCheckpoint } from '../../../db/models/missionSweepCheckpoint.model.js';

const SWEEP_TTL_MS = 15 * 60 * 1000;
const NOW = new Date('2026-12-08T00:05:00.000Z');
const LOCK_KEY = 'missions:scheduler:daily:2026-12-08';

describe('runScheduledMissionSweep', () => {
  let store: Map<string, { value: string; expiresAt: number }>;
  let fence = 0;
  let redisStatus = 'ready';

  const live = (key: string) => {
    const entry = store.get(key);
    if (entry && entry.expiresAt <= Date.now()) store.delete(key);
    return store.get(key) ?? null;
  };

  beforeAll(async () => {
    await MissionSweepCheckpoint.init();
  });

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout', 'Date'] });
    vi.setSystemTime(NOW);
    store = new Map();
    fence = 0;
    redisStatus = 'ready';
    gen.daily.mockReset().mockResolvedValue(undefined);
    gen.weekly.mockReset().mockResolvedValue(undefined);
    await MissionSweepCheckpoint.deleteMany({});
    const fakeRedis = {
      get status() { return redisStatus; },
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

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  const tryAcquireLikeAnotherReplica = () =>
    acquireDistributedLock('mission_sweep_daily', {
      lockKey: LOCK_KEY,
      ttlMs: SWEEP_TTL_MS,
      fallbackOnRedisUnavailable: false,
    });

  it('keeps the lock past its TTL while a slow sweep runs, so a second replica cannot start', async () => {
    let finish!: () => void;
    gen.daily.mockImplementationOnce(() => new Promise<void>((resolve) => { finish = resolve; }));

    const sweep = runScheduledMissionSweep('daily', NOW);
    await vi.waitFor(() => expect(gen.daily).toHaveBeenCalledOnce());

    // 2.5 TTLs later the un-renewed lock would have expired.
    await vi.advanceTimersByTimeAsync(SWEEP_TTL_MS * 2.5);
    expect(await tryAcquireLikeAnotherReplica()).toBeNull();

    // A concurrent tick on another replica is a no-op.
    await runScheduledMissionSweep('daily', NOW);
    expect(gen.daily).toHaveBeenCalledOnce();

    finish();
    await sweep;
  });

  it('records a durable checkpoint, releases the lock and stops renewing on success', async () => {
    await runScheduledMissionSweep('daily', NOW);

    const checkpoint = await MissionSweepCheckpoint.findOne({ periodKey: 'daily:2026-12-08' }).lean();
    expect(checkpoint).toMatchObject({ periodKey: 'daily:2026-12-08', type: 'daily' });
    expect(live(LOCK_KEY)).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('short-circuits an already completed period even when Redis is empty or unavailable', async () => {
    await runScheduledMissionSweep('daily', NOW);
    gen.daily.mockClear();

    // Redis restarted: no lock marker left.
    store.clear();
    await runScheduledMissionSweep('daily', NOW);
    expect(gen.daily).not.toHaveBeenCalled();

    redisStatus = 'end';
    await expect(runScheduledMissionSweep('daily', NOW)).resolves.toBeUndefined();
    expect(gen.daily).not.toHaveBeenCalled();
  });

  it('sweeps the next period after a completed one', async () => {
    await runScheduledMissionSweep('daily', NOW);
    await runScheduledMissionSweep('daily', new Date('2026-12-09T00:05:00.000Z'));
    expect(gen.daily).toHaveBeenCalledTimes(2);
    expect(await MissionSweepCheckpoint.countDocuments({})).toBe(2);
  });

  it('keeps weekly and daily checkpoints separate', async () => {
    await runScheduledMissionSweep('weekly', NOW);
    expect(gen.weekly).toHaveBeenCalledOnce();
    await runScheduledMissionSweep('daily', NOW);
    expect(gen.daily).toHaveBeenCalledOnce();
  });

  it('still requires Redis for a period that has not completed', async () => {
    redisStatus = 'end';
    await expect(runScheduledMissionSweep('daily', NOW)).rejects.toThrow('Redis unavailable');
    expect(gen.daily).not.toHaveBeenCalled();
  });

  it('releases the lock without a checkpoint when the sweep fails, so the retry can run', async () => {
    gen.daily.mockRejectedValueOnce(new Error('boom'));
    await expect(runScheduledMissionSweep('daily', NOW)).rejects.toThrow('boom');

    expect(await MissionSweepCheckpoint.countDocuments({})).toBe(0);
    expect(live(LOCK_KEY)).toBeNull();
    expect(vi.getTimerCount()).toBe(0);

    await runScheduledMissionSweep('daily', NOW);
    expect(gen.daily).toHaveBeenCalledTimes(2);
    expect(await MissionSweepCheckpoint.countDocuments({})).toBe(1);
  });

  it('keeps the lock as a marker and stops renewing when the checkpoint cannot be saved', async () => {
    vi.spyOn(MissionSweepCheckpoint, 'updateOne').mockRejectedValueOnce(new Error('mongo down') as never);

    await expect(runScheduledMissionSweep('daily', NOW)).resolves.toBeUndefined();

    expect(live(LOCK_KEY)).not.toBeNull();
    expect(vi.getTimerCount()).toBe(0);
    // Marker holds a second tick off until the TTL, then the sweep may rerun (generation is idempotent).
    await runScheduledMissionSweep('daily', NOW);
    expect(gen.daily).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(SWEEP_TTL_MS + 1);
    await runScheduledMissionSweep('daily', NOW);
    expect(gen.daily).toHaveBeenCalledTimes(2);
  });

  it('skips generation when another replica checkpointed between the first check and the lock', async () => {
    const exists = vi.spyOn(MissionSweepCheckpoint, 'exists');
    exists.mockResolvedValueOnce(null as never).mockResolvedValueOnce({ _id: 'x' } as never);

    await runScheduledMissionSweep('daily', NOW);

    expect(gen.daily).not.toHaveBeenCalled();
    expect(live(LOCK_KEY)).toBeNull();
  });
});
