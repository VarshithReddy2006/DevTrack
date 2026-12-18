// src/shared/jobs/platformSyncWorker.ts
import { Job, Worker } from 'bullmq';
import { WorkerFactory } from '../../infrastructure/queues/WorkerFactory.js';
import { getRedisClient } from '../redis/index.js';
import { logger } from '../logger.js';
import { eventBus } from '../sse/index.js';
import { syncState } from '../syncState.js';
import { syncPlatform } from '../../modules/platform-sync/sync.service.js';
import { PlatformSyncJobData, QueueNames, JobRetryConfig } from './types.js';
import { getXpProcessingQueue, getStreakRecalcQueue } from './queueFactory.js';
import { injectTraceIntoJob, runJobInTrace } from '../tracing/tracing.js';
import { startContestRatingSyncWorker, scheduleContestRatingSync, stopContestRatingSyncWorker } from './contestRatingSyncWorker.js';

/**
 * Post-sync streak recalculations for one user are coalesced inside this window: the job is
 * delayed by it and enqueues for the same user are dropped until it starts, so platforms that
 * finish together share one recalculation that reads all of their data.
 */
export const STREAK_RECALC_COALESCE_MS = 5_000;

/**
 * XP idempotency key for a sync. A sync that found new solves is scoped to its own run (the
 * platform sync job id, unique per scheduler window) so that a count that falls and rises again
 * (10 -> 9 -> 10) is not mistaken for an earlier award. Syncs without new solves keep the
 * count-based key, so repeated no-op syncs still collapse into one.
 */
export function buildSyncSourceId(params: {
  userId: string;
  platformName: string;
  totalSolved: number;
  previousSolved: number;
  deltaSolved: number;
  runId: string;
}): string {
  const { userId, platformName, totalSolved, previousSolved, deltaSolved, runId } = params;
  if (deltaSolved > 0) {
    return `sync_${userId}_${platformName}_${previousSolved}_${totalSolved}_${runId}`;
  }
  return `sync_${userId}_${platformName}_${totalSolved}`;
}

let _worker: Worker<PlatformSyncJobData> | null = null;
let ratingSchedule: Promise<void> | null = null;

export function startPlatformSyncWorker(): Worker<PlatformSyncJobData> {
  if (_worker) return _worker;

  const redis = getRedisClient();

  _worker = WorkerFactory.createWorker<PlatformSyncJobData>(
    QueueNames.PLATFORM_SYNC,
    async (job: Job<PlatformSyncJobData>) => {
      // Restore distributed trace context from job data so all logs/spans are correlated
      return runJobInTrace(job.data as unknown as Record<string, unknown>, async () => {
        const { userId, platformName, requestId } = job.data;
        const jobId = job.id ?? 'unknown';
        const startTime = Date.now();

        logger.info('[worker] Processing platform sync job', {
          event: 'job_started',
          queue: QueueNames.PLATFORM_SYNC,
          jobId,
          userId,
          platform: platformName,
          requestId: requestId ?? jobId,
          attempt: job.attemptsMade + 1,
        });

        syncState.beginSync();

        try {
          const result = await syncPlatform(userId, platformName, { scheduled: true });

          const durationMs = Date.now() - startTime;
          if (result.skipped) {
            syncState.completeSync('success', durationMs);
            return result;
          }
          logger.info('[worker] Platform sync job completed', {
            event: 'job_completed',
            queue: QueueNames.PLATFORM_SYNC,
            jobId,
            userId,
            platform: platformName,
            requestId: requestId ?? jobId,
            durationMs,
            success: result.success,
            stats: result.stats ?? null,
            error: result.error ?? null,
          });

          syncState.completeSync(result.success ? 'success' : 'failed', durationMs);

          if (result.success) {

            // Enqueue XP award — inject current trace so XP worker logs are correlated
            try {
              const xpQueue = getXpProcessingQueue();
              const statsRecord = result.stats as (Record<string, unknown> | undefined);
              const totalSolved = (statsRecord?.totalSolved as number) ?? 0;
              const previousSolved = (statsRecord?.previousSolved as number) ?? 0;
              const deltaSolved = (statsRecord?.deltaSolved as number) ?? 0;
              const isFirstSync = Boolean(statsRecord?.isFirstSync);

              const syncSourceId = buildSyncSourceId({
                userId, platformName, totalSolved, previousSolved, deltaSolved, runId: String(jobId),
              });
              const xpJobData = injectTraceIntoJob({
                userId,
                sourceType: 'sync_completed',
                sourceId: syncSourceId,
                metadata: {
                  platform: platformName,
                  stats: result.stats,
                  totalSolved,
                  previousSolved,
                  deltaSolved,
                  isFirstSync,
                },
                requestId: requestId ?? jobId,
              });
              await xpQueue.add(
                'sync-completed-xp',
                xpJobData,
                { jobId: `xp-sync-${platformName}-${userId}-${syncSourceId}` }
              );
              logger.debug('[worker] XP job enqueued for sync completion', {
                event: 'xp_job_enqueued',
                userId,
                platform: platformName,
                syncSourceId,
              });
            } catch (xpErr) {
              // XP failure must NOT fail the sync pipeline
              logger.warn('[worker] XP enqueue failed (non-fatal)', {
                event: 'xp_enqueue_failed',
                userId,
                platform: platformName,
                error: xpErr instanceof Error ? xpErr.message : String(xpErr),
              });
            }

            // Enqueue streak recalculation after sync
            try {
              const streakQueue = getStreakRecalcQueue();
              await streakQueue.add(
                'post-sync-recalc',
                {
                  userId,
                  streakType: 'unified' as const,
                  requestId: requestId ?? jobId,
                },
                {
                  delay: STREAK_RECALC_COALESCE_MS,
                  deduplication: { id: `streak-recalc-${userId}`, ttl: STREAK_RECALC_COALESCE_MS },
                }
              );
              logger.debug('[worker] Streak recalc enqueued', {
                event: 'streak_recalc_enqueued',
                userId,
                platform: platformName,
              });
            } catch (streakErr) {
              logger.warn('[worker] Streak recalc enqueue failed (non-fatal)', {
                event: 'streak_enqueue_failed',
                userId,
                error: streakErr instanceof Error ? streakErr.message : String(streakErr),
              });
            }
          }

          return result;
        } catch (err) {
          const durationMs = Date.now() - startTime;
          const errorMessage = err instanceof Error ? err.message : String(err);

          logger.error('[worker] Platform sync job failed', err, {
            event: 'job_failed',
            queue: QueueNames.PLATFORM_SYNC,
            jobId,
            userId,
            platform: platformName,
            requestId: requestId ?? jobId,
            durationMs,
            attempt: job.attemptsMade + 1,
            maxAttempts: JobRetryConfig.platformSync.attempts,
          });

          syncState.completeSync('failed', durationMs);
          eventBus.emitSyncFailed(userId, platformName, errorMessage, jobId);

          throw err;
        }
      });
    },
    { concurrency: 5, ...JobRetryConfig.platformSync }
  );

  _worker.on('completed', (job: Job<PlatformSyncJobData>) => {
    logger.info('[worker] Job completed', {
      event: 'job_completed_event',
      queue: QueueNames.PLATFORM_SYNC,
      jobId: job.id,
      userId: job.data.userId,
    });
  });

  // Route permanently-failed jobs to the DLQ — previously this only logged
  _worker.on('failed', (job: Job<PlatformSyncJobData> | undefined, err: Error) => {
    logger.error('[worker] Job failed permanently', err, {
      event: 'job_failed_permanently',
      queue: QueueNames.PLATFORM_SYNC,
      jobId: job?.id,
      userId: job?.data.userId,
      attempt: job?.attemptsMade,
    });
  });

  _worker.on('error', (err: Error) => {
    logger.error('[worker] Worker error', err, { event: 'worker_error' });
  });

  logger.info('[worker] Platform sync worker started', {
    event: 'worker_started',
    queue: QueueNames.PLATFORM_SYNC,
    concurrency: 5,
  });

  // Start contest workers in the sync pool (also used by workers/worker-sync.ts).
  startContestRatingSyncWorker();
  ratingSchedule = scheduleContestRatingSync().catch(error => logger.warn('[sync] Failed scheduling contest rating synchronization', { error }));
  void import('./contestRefreshWorker.js')
    .then(({ startContestRefreshWorker, scheduleContestRefreshTask }) => {
      startContestRefreshWorker();
      return scheduleContestRefreshTask();
    })
    .catch((err) => {
      logger.warn('[sync] Failed starting contest refresh worker', { err });
    });

  return _worker;
}

export async function stopPlatformSyncWorker(): Promise<void> {
  if (!_worker) return;

  logger.info('[worker] Stopping platform sync worker', { event: 'worker_stopping' });
  const results = await Promise.allSettled([
    _worker.close(),
    (async () => { await ratingSchedule; await stopContestRatingSyncWorker(); })(),
  ]);
  _worker = null;
  ratingSchedule = null;
  try {
    const { stopContestRefreshWorker } = await import('./contestRefreshWorker.js');
    await stopContestRefreshWorker();
  } catch (err) {
    logger.warn('[sync] Failed stopping contest refresh worker', { err });
  }
  logger.info('[worker] Platform sync worker stopped', { event: 'worker_stopped' });
  const errors = results.flatMap(result => result.status === 'rejected' ? [result.reason] : []);
  if (errors.length) throw new AggregateError(errors, 'Sync worker shutdown failed');
}

export function getWorkerStatus(): { running: boolean } {
  return { running: _worker !== null };
}
