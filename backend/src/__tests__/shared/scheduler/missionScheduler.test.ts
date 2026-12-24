// The mission sweep keeps its MongoDB distributed lock for as long as it runs and records a durable per-period checkpoint.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const gen = vi.hoisted(() => ({ daily: vi.fn(async (_now?: Date) => {}), weekly: vi.fn(async (_now?: Date) => {}) }));
vi.mock('../../../modules/missions/missionGenerator.service.js', () => ({
  generateDailyMissions: gen.daily,
  generateWeeklyMissions: gen.weekly,
}));

import { DistributedLockModel } from '../../../shared/mongo/distributedLock.js';
import { MissionSweepCheckpoint } from '../../../db/models/missionSweepCheckpoint.model.js';
import { runScheduledMissionSweep } from '../../../shared/scheduler/missionScheduler.js';

const NOW = new Date('2026-12-08T00:05:00.000Z');
const LOCK_KEY = 'missions:scheduler:daily:2026-12-08';

describe('runScheduledMissionSweep (MongoDB-backed, zero Redis)', () => {
  beforeAll(async () => {
    await Promise.all([MissionSweepCheckpoint.init(), DistributedLockModel.init()]);
  });

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout', 'Date'] });
    vi.setSystemTime(NOW);
    gen.daily.mockReset().mockResolvedValue(undefined);
    gen.weekly.mockReset().mockResolvedValue(undefined);
    await Promise.all([
      MissionSweepCheckpoint.deleteMany({}),
      DistributedLockModel.deleteMany({}),
    ]);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('runs daily and weekly sweeps without Redis and skips already-completed periods', async () => {
    await runScheduledMissionSweep('daily', NOW);
    await runScheduledMissionSweep('daily', NOW);
    expect(gen.daily).toHaveBeenCalledOnce();
    expect(await MissionSweepCheckpoint.countDocuments({ periodKey: 'daily:2026-12-08' })).toBe(1);

    await runScheduledMissionSweep('weekly', NOW);
    await runScheduledMissionSweep('weekly', NOW);
    expect(gen.weekly).toHaveBeenCalledOnce();
  });

  it('releases the MongoDB lock without a checkpoint when the sweep fails, so retry can run', async () => {
    gen.daily.mockRejectedValueOnce(new Error('boom'));
    await expect(runScheduledMissionSweep('daily', NOW)).rejects.toThrow('boom');

    expect(await MissionSweepCheckpoint.countDocuments({})).toBe(0);
    expect(await DistributedLockModel.findById(LOCK_KEY).lean()).toBeNull();
    expect(vi.getTimerCount()).toBe(0);

    await runScheduledMissionSweep('daily', NOW);
    expect(gen.daily).toHaveBeenCalledTimes(2);
    expect(await MissionSweepCheckpoint.countDocuments({})).toBe(1);
  });

  it('keeps the lock as a marker and stops renewing when the checkpoint cannot be saved', async () => {
    vi.spyOn(MissionSweepCheckpoint, 'updateOne').mockRejectedValueOnce(new Error('mongo down') as never);

    await expect(runScheduledMissionSweep('daily', NOW)).resolves.toBeUndefined();

    const marker = await DistributedLockModel.findById(LOCK_KEY).lean();
    expect(marker).not.toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('skips generation when another replica checkpointed between the first check and the lock', async () => {
    const exists = vi.spyOn(MissionSweepCheckpoint, 'exists');
    exists.mockResolvedValueOnce(null as never).mockResolvedValueOnce({ _id: 'x' } as never);

    await runScheduledMissionSweep('daily', NOW);

    expect(gen.daily).not.toHaveBeenCalled();
    expect(await DistributedLockModel.findById(LOCK_KEY).lean()).toBeNull();
  });
});
