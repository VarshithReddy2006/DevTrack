// src/shared/locks/syncLock.service.ts
// Distributed mutex for platform sync operations backed by MongoDB distributed_locks (zero Redis dependency).

import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { logger } from '../logger.js';
import {
  DistributedLockModel,
  acquireMongoLock,
  renewMongoLock,
  releaseMongoLock,
} from '../mongo/distributedLock.js';
import {
  trackSyncLockAcquisition,
  trackSyncLockFailure,
  trackSyncLockRelease,
  trackStaleLocksCleaned,
} from '../monitoring.js';
import { acquireDistributedLock, type DistributedLockHandle } from './distributedLock.js';

const LOCK_TIMEOUT_MS = 30_000;
const LOCK_RENEW_INTERVAL_MS = Math.floor(LOCK_TIMEOUT_MS / 3);
const LOCK_RETRY_DELAY_MS = 500;
const MAX_LOCK_RETRIES = 10;
const SCHEDULER_LOCK_KEY = 'sse:sync:scheduler:leader';
const SCHEDULER_LOCK_TIMEOUT_MS = 60_000;

let activeSchedulerLockHandle: DistributedLockHandle | null = null;
const heldSyncLocks = new Map<string, { token: string; renewTimer: NodeJS.Timeout }>();

function syncLockKey(userId: string, platform: string): string {
  return `sync:lock:${userId}:${platform}`;
}

export async function acquireSchedulerLockHandle(
  ttlMs: number = SCHEDULER_LOCK_TIMEOUT_MS
): Promise<DistributedLockHandle | null> {
  try {
    return await acquireDistributedLock('platform_sync_scheduler', {
      lockKey: SCHEDULER_LOCK_KEY,
      ttlMs,
      autoRenew: true,
      fallbackOnRedisUnavailable: false,
    });
  } catch (err) {
    logger.warn('[syncLock] Error acquiring scheduler lock', {
      error: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

export async function acquireSchedulerLock(ttlMs: number = SCHEDULER_LOCK_TIMEOUT_MS): Promise<boolean> {
  const handle = await acquireSchedulerLockHandle(ttlMs);
  if (handle) {
    activeSchedulerLockHandle = handle;
    return true;
  }
  return false;
}

export async function releaseSchedulerLock(handle?: DistributedLockHandle | null): Promise<boolean> {
  const targetHandle = handle ?? activeSchedulerLockHandle;
  if (!targetHandle) return false;
  try {
    return await targetHandle.release();
  } catch (err) {
    logger.warn('[syncLock] Error releasing scheduler lock handle', {
      error: err instanceof Error ? err.message : String(err),
    });
    return false;
  } finally {
    if (targetHandle === activeSchedulerLockHandle) activeSchedulerLockHandle = null;
  }
}

function startLockRenewal(lockKey: string, token: string): NodeJS.Timeout {
  const timer = setInterval(() => {
    void renewMongoLock(lockKey, token, LOCK_TIMEOUT_MS)
      .then((renewed) => {
        if (!renewed) {
          clearInterval(timer);
          if (heldSyncLocks.get(lockKey)?.token === token) {
            heldSyncLocks.delete(lockKey);
          }
        }
      })
      .catch(() => {});
  }, LOCK_RENEW_INTERVAL_MS);
  timer.unref?.();
  return timer;
}

export async function acquireSyncLock(userId: string, platform: string): Promise<boolean> {
  const key = syncLockKey(userId, platform);
  const token = randomUUID();
  try {
    if (mongoose.connection?.readyState !== 1) return false;
    const res = await acquireMongoLock(key, token, LOCK_TIMEOUT_MS);
    if (!res.acquired) {
      trackSyncLockFailure(userId, platform);
      return false;
    }
    const renewTimer = startLockRenewal(key, token);
    heldSyncLocks.set(key, { token, renewTimer });
    trackSyncLockAcquisition(userId, platform);
    return true;
  } catch (err) {
    logger.warn('[syncLock] Error acquiring sync lock', {
      userId,
      platform,
      error: err instanceof Error ? err.message : String(err),
    });
    trackSyncLockFailure(userId, platform);
    return false;
  }
}

export async function releaseSyncLock(userId: string, platform: string): Promise<boolean> {
  const key = syncLockKey(userId, platform);
  const held = heldSyncLocks.get(key);
  if (!held) return false;
  clearInterval(held.renewTimer);
  heldSyncLocks.delete(key);
  try {
    const released = await releaseMongoLock(key, held.token);
    if (released) trackSyncLockRelease(userId, platform);
    return released;
  } catch (err) {
    logger.warn('[syncLock] Error releasing sync lock', {
      userId,
      platform,
      error: err instanceof Error ? err.message : String(err),
    });
    return false;
  }
}

export async function isSyncLocked(userId: string, platform: string): Promise<boolean> {
  if (mongoose.connection?.readyState !== 1) return false;
  const doc = await DistributedLockModel.findOne({
    _id: syncLockKey(userId, platform),
    expiresAt: { $gt: new Date() },
  }).lean();
  return Boolean(doc);
}

export async function acquireSyncLockWithRetry(
  userId: string,
  platform: string,
  maxRetries: number = MAX_LOCK_RETRIES,
  retryDelayMs: number = LOCK_RETRY_DELAY_MS
): Promise<boolean> {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    if (await acquireSyncLock(userId, platform)) return true;
    if (attempt + 1 < maxRetries) {
      await new Promise((r) => setTimeout(r, retryDelayMs));
    }
  }
  return false;
}

export async function cleanupStaleLocks(): Promise<number> {
  if (mongoose.connection?.readyState !== 1) return 0;
  const res = await DistributedLockModel.deleteMany({
    _id: /^sync:lock:/,
    expiresAt: { $lte: new Date() },
  });
  const cleaned = res.deletedCount ?? 0;
  if (cleaned > 0) trackStaleLocksCleaned(cleaned);
  return cleaned;
}
