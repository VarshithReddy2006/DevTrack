// src/modules/platform-sync/sync.service.ts
import { VerifiedProjectIngestionService } from '../readiness/services/VerifiedProjectIngestionService.js';
import { cacheManager } from '../../shared/cache/cacheManager.js';
import { Types } from 'mongoose';
import { ConnectedPlatform, PlatformStats, SyncJob } from '../../db/models/index.js';
import { logger } from '../../shared/logger.js';
import { createActivity, incrementDailyActivity } from '../activity/activity.service.js';
import { eventBus } from '../../shared/sse/index.js';
import { acquireSyncLockWithRetry, releaseSyncLock } from '../../shared/redis/syncLock.service.js';
import { env } from '../../config/env.js';
import { getReadinessDsaQueue } from '../../shared/jobs/queueFactory.js';
import { getAdapter } from './adapters/index.js';
import type { FetchedPlatformStats } from './adapters/types.js';
import {
  persistSubmissions,
  persistHistoricalSolvedProblems,
  persistContests,
  updatePlatformTopicAnalytics,
  generateSyncActivityEvents,
} from './sync.persistence.js';

export interface SyncResult {
  platform: string;
  success: boolean;
  skipped?: boolean;
  stats?: {
    totalSolved: number;
    easySolved: number;
    mediumSolved: number;
    hardSolved: number;
    rating?: number;
    rank?: string;
    totalContests?: number;
    previousSolved?: number;
    deltaSolved?: number;
    isFirstSync?: boolean;
  };
  error?: string;
}

export async function syncAllPlatforms(userId: string, options?: { force?: boolean; dsaOnly?: boolean }): Promise<SyncResult[]> {
  if (!Types.ObjectId.isValid(userId)) throw new Error('Invalid user id');
  const t0 = Date.now();
  const platforms = await ConnectedPlatform.find({
    userId: new Types.ObjectId(userId),
    isConnected: true,
    ...(options?.dsaOnly ? { platformName: { $in: ['leetcode', 'codeforces', 'codechef'] } } : {}),
  });
  logger.perf('syncAllPlatforms_find_connected', Date.now() - t0, { userId, count: platforms.length });

  const results: SyncResult[] = [];

  for (const platform of platforms) {
    try {
      const result = await syncPlatform(userId, platform.platformName, options);
      results.push(result);
    } catch (error) {
      logger.error(`Sync failed for ${platform.platformName}`, error);
      results.push({
        platform: platform.platformName,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }
  const succeeded = results.filter((r) => r.success);
  const failed = results.filter((r) => !r.success);
  try {
    await createActivity(userId, {
      type: 'github_sync_completed',
      title: 'Platform Sync',
      description: failed.length === 0
        ? `Synced ${succeeded.length} platform(s) successfully`
        : `Synced ${succeeded.length}/${results.length} platform(s). Failed: ${failed.map((f) => f.platform).join(', ')}`,
      platform: 'devtrack',
      url: null,
      tags: ['sync'],
      metadata: {
        platformsSynced: results.length,
        successCount: succeeded.length,
        failedCount: failed.length,
      },
    });
  } catch (err) {
    logger.warn('Failed to log sync activity event', { error: err instanceof Error ? err.message : String(err) });
  }

  return results;
}

export async function syncPlatform(
  userId: string,
  platformName: string,
  options?: { force?: boolean; scheduled?: boolean }
): Promise<SyncResult> {
  if (!Types.ObjectId.isValid(userId)) {
    return { platform: platformName, success: false, error: 'Invalid user id' };
  }
  const lockAcquired = await acquireSyncLockWithRetry(userId, platformName, 10);
  
  if (!lockAcquired) {
    logger.warn('[syncLock] Failed to acquire lock, rejecting sync', {
      event: 'sync_lock_rejected',
      userId,
      platformName,
    });
    return {
      platform: platformName,
      success: false,
      error: 'Another sync is already running for this platform. Please wait and try again.',
    };
  }

  try {
    const result = await syncPlatformWithLock(userId, platformName, options);
    if (result.success && platformName === 'github') await VerifiedProjectIngestionService.queueRefresh(userId);
    if (result.success && ['leetcode', 'codeforces', 'codechef'].includes(platformName)) {
      let queued = false;
      try {
        await getReadinessDsaQueue().add('post-sync-readiness', { userId, platform: platformName });
        queued = true;
      } catch (error) {
        logger.warn('[sync] DSA readiness enqueue failed (non-fatal)', {
          userId, platform: platformName, error: error instanceof Error ? error.message : String(error),
        });
      }
      try {
        const { isRedisConfigured } = await import('../../shared/redis/client.js');
        if (!queued || !isRedisConfigured()) {
          const { DsaIntelligenceEngine } = await import('../readiness/intelligence/DsaIntelligenceEngine.js');
          await DsaIntelligenceEngine.generateIntelligence({ userId, platform: platformName as 'leetcode' | 'codeforces' | 'codechef' });
        }
      } catch (intelErr) {
        logger.warn('[sync] Inline DSA readiness generation failed (non-fatal)', {
          userId, platform: platformName, error: intelErr instanceof Error ? intelErr.message : String(intelErr),
        });
      }
    }
    return result;
  } finally {
    try {
      await releaseSyncLock(userId, platformName);
      logger.info('[syncLock] Lock released', {
        event: 'sync_lock_released',
        userId,
        platformName,
      });
    } catch (releaseErr) {
      logger.error('[syncLock] Failed to release lock', releaseErr as Error, {
        userId,
        platformName,
        error: releaseErr instanceof Error ? releaseErr.message : String(releaseErr),
      });
    }
  }
}

/**
 * Internal sync implementation — MUST be called with lock held
 * Do not call directly; use syncPlatform() which handles locking
 */
async function syncPlatformWithLock(
  userId: string,
  platformName: string,
  options?: { force?: boolean; scheduled?: boolean }
): Promise<SyncResult> {
  const syncStartedAt = Date.now();
  const platform = await ConnectedPlatform.findOne({ userId: new Types.ObjectId(userId), platformName, isConnected: true });

  if (!platform) {
    return { platform: platformName, success: false, error: 'Platform not connected' };
  }

  const existingStats = await PlatformStats.findOne({
    userId: new Types.ObjectId(userId),
    platformName,
  }).lean();

  const missingLeetCodeTagCounts =
    platformName === 'leetcode' &&
    Boolean(existingStats && existingStats.totalSolved > 0) &&
    !(existingStats?.rawData as Record<string, unknown> | undefined)?.tagProblemCounts;

  const COOLDOWN_MS = 5 * 60 * 1000;
  const CODEFORCES_SCHEDULE_MS = env.CODEFORCES_SYNC_INTERVAL_HOURS * 60 * 60 * 1000;
  const timeSinceLastSync = platform.lastSyncedAt ? Date.now() - new Date(platform.lastSyncedAt).getTime() : Infinity;

  if (
    options?.scheduled &&
    !options?.force &&
    platformName === 'codeforces' &&
    platform.syncStatus === 'success' &&
    platform.historyBackfillStatus === 'complete' &&
    timeSinceLastSync < CODEFORCES_SCHEDULE_MS
  ) {
    logger.debug('[sync] Skipping scheduled Codeforces sync within 24h window', {
      userId,
      hoursRemaining: Number(((CODEFORCES_SCHEDULE_MS - timeSinceLastSync) / 3_600_000).toFixed(2)),
    });
    return { platform: platformName, success: true, skipped: true };
  }

  if (!options?.force && !missingLeetCodeTagCounts && timeSinceLastSync < COOLDOWN_MS && platform.syncStatus === 'success') {
    const remainingSec = Math.ceil((COOLDOWN_MS - timeSinceLastSync) / 1000);
    logger.info(`Sync cooldown active for ${platformName}`, { userId, remainingSec });
    return {
      platform: platformName,
      success: false,
      error: `Cooldown active. Please wait ${remainingSec}s before syncing ${platformName} again.`
    };
  }

  await ConnectedPlatform.updateOne({ _id: platform._id }, { syncStatus: 'syncing', syncError: null });
  const previousSolved = existingStats?.totalSolved ?? 0;
  const isFirstSync = !existingStats;

  const job = await SyncJob.create({
    userId: new Types.ObjectId(userId),
    platformName: platformName as 'leetcode' | 'codeforces' | 'github' | 'codechef',
    status: 'running',
  });
  const syncJobId = job._id.toString();

  try {
    eventBus.emitSyncStarted(userId, platformName);
    const adapter = getAdapter(platformName);
    const result = await adapter.sync(platform.username);
    if (!result.success) throw new Error(result.error || 'Platform adapter sync failed');
    // The handle can be cleared or replaced while the provider is being fetched.
    if (!await ConnectedPlatform.exists({ _id: platform._id, isConnected: true, username: platform.username })) {
      throw new Error('Platform connection changed during sync. Sync again.');
    }
    const fetched: FetchedPlatformStats = {
      username: platform.username, totalSolved: result.stats.totalSolved,
      easySolved: result.stats.easySolved, mediumSolved: result.stats.mediumSolved,
      hardSolved: result.stats.hardSolved, rating: result.stats.rating ?? null,
      rank: result.stats.rank ?? null, totalContests: result.stats.totalContests ?? 0,
      rawData: result.stats.rawData ?? {},
    };

    await PlatformStats.findOneAndUpdate(
      { userId: new Types.ObjectId(userId), platformName },
      {
        username: fetched.username,
        totalSolved: fetched.totalSolved,
        easySolved: fetched.easySolved,
        mediumSolved: fetched.mediumSolved,
        hardSolved: fetched.hardSolved,
        rating: fetched.rating,
        rank: fetched.rank,
        totalContests: fetched.totalContests,
        rawData: fetched.rawData,
        fetchedAt: new Date(),
      },
      { upsert: true, new: true }
    );

    try {
      await incrementDailyActivity(userId, new Date(), 'sync');
    } catch (actErr) {
    }

    let historyBackfillStatus: 'idle' | 'complete' | 'partial' | undefined;
    if (platformName !== 'github') {
      try {
        await persistSubmissions(userId, result.submissions, platform.username);
        if (platformName === 'codeforces') {
          if (result.historicalSolvedProblems?.length) {
            await persistHistoricalSolvedProblems(
              userId,
              'codeforces',
              platform.username,
              result.historicalSolvedProblems
            );
            historyBackfillStatus = 'complete';
          } else if (fetched.totalSolved === 0) {
            historyBackfillStatus = 'complete';
          } else {
            historyBackfillStatus = 'partial';
          }
        }
        await persistContests(userId, platformName, result.contests ?? []);
        await updatePlatformTopicAnalytics(userId, platformName, fetched);
        await generateSyncActivityEvents(userId, platformName, fetched);
      } catch (ingestionErr) {
        if (platformName === 'codeforces') historyBackfillStatus = 'partial';
        logger.warn(`DSA ingestion failed for ${platformName} (non-fatal)`, {
          error: ingestionErr instanceof Error ? ingestionErr.message : String(ingestionErr),
        });
      }
    }

    if (platformName === 'github') {
      try {
        const raw = fetched.rawData as Record<string, unknown>;
        await createActivity(userId, {
          type: 'github_sync_completed',
          title: 'GitHub Profile Synced',
          description: `Synced ${raw.public_repos ?? 0} repos, ${raw.followers ?? 0} followers, ${raw.following ?? 0} following`,
          platform: 'github',
          url: (raw.html_url as string) ?? null,
          tags: ['sync', 'github'],
          metadata: {
            public_repos: Number(raw.public_repos ?? 0),
            followers: Number(raw.followers ?? 0),
            following: Number(raw.following ?? 0),
          },
        });
      } catch (err) {
        logger.warn('Failed to create GitHub sync activity (non-fatal)', {
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    await ConnectedPlatform.findOneAndUpdate(
      { userId: new Types.ObjectId(userId), platformName },
      {
        syncStatus: 'success',
        lastSyncedAt: new Date(),
        syncError: null,
        ...(historyBackfillStatus ? { historyBackfillStatus } : {}),
      }
    );

    await SyncJob.findByIdAndUpdate(job._id, {
      status: 'completed',
      completedAt: new Date(),
      itemsProcessed: fetched.totalSolved,
      itemsUpdated: fetched.totalSolved,
    });

    const syncDurationMs = Date.now() - syncStartedAt;
    const deltaSolved = Math.max(0, fetched.totalSolved - previousSolved);

    // Refresh before notifying clients that may immediately reload the dashboard.
    await cacheManager.invalidateDashboard(userId);

    // Emit SSE completion event with actual duration
    eventBus.emitSyncCompleted(userId, platformName, {
      totalSolved: fetched.totalSolved,
      easySolved: fetched.easySolved,
      mediumSolved: fetched.mediumSolved,
      hardSolved: fetched.hardSolved,
      rating: fetched.rating ?? undefined,
      totalContests: fetched.totalContests,
    }, syncDurationMs);

    return {
      platform: platformName,
      success: true,
      stats: {
        totalSolved: fetched.totalSolved,
        easySolved: fetched.easySolved,
        mediumSolved: fetched.mediumSolved,
        hardSolved: fetched.hardSolved,
        rating: fetched.rating ?? undefined,
        rank: fetched.rank ?? undefined,
        totalContests: fetched.totalContests,
        previousSolved,
        deltaSolved,
        isFirstSync,
      },
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    // A connection that changed meanwhile keeps its own sync state.
    await ConnectedPlatform.findOneAndUpdate(
      { _id: platform._id, isConnected: true, username: platform.username },
      { syncStatus: 'error', syncError: errorMessage }
    );

    await SyncJob.findByIdAndUpdate(job._id, {
      status: 'failed',
      completedAt: new Date(),
      errorMessage,
    });

    eventBus.emitSyncFailed(userId, platformName, errorMessage);

    return { platform: platformName, success: false, error: errorMessage };
  } finally {
    await cacheManager.invalidateDashboard(userId);
  }
}

export interface SyncStatusItem {
  platformName: string;
  username: string;
  isConnected: boolean;
  syncStatus: string;
  syncError: string | null;
  lastSyncedAt: string | null;
  stats: {
    totalSolved: number;
    easySolved: number;
    mediumSolved: number;
    hardSolved: number;
    rating: number | null;
    rank: string | null;
    totalContests: number;
  } | null;
}

export async function getSyncStatus(userId: string): Promise<SyncStatusItem[]> {
  const t0 = Date.now();
  const platforms = await ConnectedPlatform.find({
    userId: new Types.ObjectId(userId),
  });

  const results: SyncStatusItem[] = [];

  for (const platform of platforms) {
    const stats = await PlatformStats.findOne({
      userId: new Types.ObjectId(userId),
      platformName: platform.platformName,
    });

    results.push({
      platformName: platform.platformName,
      username: platform.username,
      isConnected: platform.isConnected,
      syncStatus: platform.syncStatus,
      syncError: platform.syncError,
      lastSyncedAt: platform.lastSyncedAt?.toISOString() ?? null,
      stats: stats
        ? {
            totalSolved: stats.totalSolved,
            easySolved: stats.easySolved,
            mediumSolved: stats.mediumSolved,
            hardSolved: stats.hardSolved,
            rating: stats.rating,
            rank: stats.rank,
            totalContests: stats.totalContests,
          }
        : null,
    });
  }

  logger.perf('getSyncStatus', Date.now() - t0, { userId, platforms: platforms.length });
  return results;
}

export async function ingestLeetCodeSubmissions(userId: string, username: string): Promise<number> {
  return persistSubmissions(userId, await getAdapter('leetcode').fetchSubmissions(username));
}
export async function ingestLeetCodeContests(userId: string, fetched: FetchedPlatformStats): Promise<number> {
  const adapter = getAdapter('leetcode');
  return persistContests(userId, 'leetcode', await adapter.fetchContests!(fetched.username,
    { ...fetched, platform: 'leetcode', fetchedAt: new Date() }));
}
