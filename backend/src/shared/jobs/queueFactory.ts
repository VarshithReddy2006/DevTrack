// src/shared/jobs/queueFactory.ts — MongoDB-backed queue getters (zero Redis/BullMQ).
import type { MongoQueue as Queue } from '../mongo/jobQueue.js';
import { QueueNames } from './types.js';
import { QueueRegistry } from '../../infrastructure/queues/QueueRegistry.js';

export function getOrCreateQueue(name: string): Queue {
  return QueueRegistry.getOrCreateQueue(name);
}

export function getQueue(name: string): Queue | undefined {
  return QueueRegistry.getQueue(name);
}

export function getAllQueues(): Queue[] {
  return QueueRegistry.getAllQueues();
}

export async function closeAllQueues(): Promise<void> {
  const dlqClose = import('./dlq.service.js').then(({ dlqService }) => dlqService.close());
  const results = await Promise.allSettled([dlqClose, QueueRegistry.closeAllQueues()]);
  const errors = results.flatMap((result) => (result.status === 'rejected' ? [result.reason] : []));
  if (errors.length) throw new AggregateError(errors, 'Queue cleanup failed');
}

export function getPlatformSyncQueue(): Queue { return getOrCreateQueue(QueueNames.PLATFORM_SYNC); }
export function getStreakRecalcQueue(): Queue { return getOrCreateQueue(QueueNames.STREAK_RECALC); }
export function getSystemMaintenanceQueue(): Queue { return getOrCreateQueue(QueueNames.SYSTEM_MAINTENANCE); }
export function getXpProcessingQueue(): Queue { return getOrCreateQueue(QueueNames.XP_PROCESSING); }
export function getNotificationQueue(): Queue { return getOrCreateQueue(QueueNames.NOTIFICATIONS); }
export function getReadinessDsaQueue(): Queue { return getOrCreateQueue(QueueNames.READINESS_DSA); }
export function getReadinessProjectsQueue(): Queue { return getOrCreateQueue(QueueNames.READINESS_PROJECTS); }
export function getResumeUploadQueue(): Queue { return getOrCreateQueue(QueueNames.RESUME_UPLOAD); }
export function getResumeATSQueue(): Queue { return getOrCreateQueue(QueueNames.RESUME_ATS); }
export function getResumeEmbeddingQueue(): Queue { return getOrCreateQueue(QueueNames.RESUME_EMBEDDING); }
export function getResumeSemanticQueue(): Queue { return getOrCreateQueue(QueueNames.RESUME_SEMANTIC); }
export function getResumeRecommendationQueue(): Queue { return getOrCreateQueue(QueueNames.RESUME_RECOMMENDATION); }
