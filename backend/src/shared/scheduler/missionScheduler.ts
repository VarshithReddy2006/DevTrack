// src/shared/scheduler/missionScheduler.ts
// Mission generation sweep. The daily (00:05 UTC) and weekly (Monday 00:05 UTC) schedules are
// BullMQ repeatables registered in shared/jobs/maintenanceWorker.ts, which calls this sweep.

import { generateDailyMissions, generateWeeklyMissions } from '../../modules/missions/missionGenerator.service.js';
import { getMissionPeriod, type MissionPeriodType } from '../../modules/missions/missionPeriod.js';
import { MissionSweepCheckpoint } from '../../db/models/missionSweepCheckpoint.model.js';
import { logger } from '../logger.js';
import { getRedisClient } from '../redis/client.js';
import { acquireDistributedLock } from '../redis/distributedLock.js';

const SWEEP_LOCK_TTL_MS = 15 * 60 * 1000;

async function isPeriodCompleted(periodKey: string): Promise<boolean> {
  return (await MissionSweepCheckpoint.exists({ periodKey })) !== null;
}

export async function runScheduledMissionSweep(type: MissionPeriodType, now = new Date()): Promise<void> {
  const period = getMissionPeriod(type, now);

  // The durable checkpoint outlives Redis restarts and lock expiry, so check it first.
  if (await isPeriodCompleted(period.key)) return;

  const redis = getRedisClient();
  if (redis.status !== 'ready') throw new Error('Redis unavailable for scheduled mission generation');

  const lock = await acquireDistributedLock(`mission_sweep_${type}`, {
    lockKey: `missions:scheduler:${period.key}`,
    ttlMs: SWEEP_LOCK_TTL_MS,
    // A sweep over every active user can outlast the TTL; keep the lease until it is released.
    autoRenew: true,
    fallbackOnRedisUnavailable: false,
  });
  if (!lock) return;

  // Keep the lock as a short-lived marker only when the sweep finished but its checkpoint could not be saved.
  let keepLockAsMarker = false;
  try {
    // Another replica may have finished between the first check and acquiring the lock.
    if (await isPeriodCompleted(period.key)) return;

    const generate = type === 'daily' ? generateDailyMissions : generateWeeklyMissions;
    await generate(now);

    try {
      await MissionSweepCheckpoint.updateOne(
        { periodKey: period.key },
        { $setOnInsert: { periodKey: period.key, type, completedAt: new Date() } },
        { upsert: true },
      );
    } catch (error) {
      keepLockAsMarker = true;
      logger.warn('[scheduler] Failed to persist mission sweep checkpoint', { type, period: period.key, error });
    }
  } finally {
    try {
      if (keepLockAsMarker) lock.stopAutoRenew();
      else await lock.release();
    } catch (error) {
      logger.warn('[scheduler] Failed to release mission sweep lock', { type, error });
    }
  }
}
