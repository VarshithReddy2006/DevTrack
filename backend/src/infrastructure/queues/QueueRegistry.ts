// src/infrastructure/queues/QueueRegistry.ts — MongoDB-backed queue registry (zero Redis/BullMQ).
import { MongoQueue, type QueueOptions } from '../../shared/mongo/jobQueue.js';
import { logger } from '../../shared/logger.js';
import { RetryPolicy } from './RetryPolicy.js';
import { QueueNames } from '../../shared/jobs/types.js';

interface QueueEntry {
  queue: MongoQueue;
  name: string;
}

export class QueueRegistry {
  private static registry = new Map<string, QueueEntry>();

  static createQueueConfig(defaultJobOptions?: Record<string, unknown>): QueueOptions {
    return {
      defaultJobOptions: {
        attempts: RetryPolicy.MAX_ATTEMPTS,
        backoff: RetryPolicy.getStandardBackoff(),
        removeOnComplete: { count: 100 },
        removeOnFail: { count: 500 },
        ...defaultJobOptions,
      },
    };
  }

  static getOrCreateQueue(name: string): MongoQueue {
    const existing = this.registry.get(name);
    if (existing) return existing.queue;
    logger.info(`[QueueRegistry] Creating MongoDB queue: ${name}`);
    const queue = new MongoQueue(name, this.createQueueConfig());
    this.registry.set(name, { queue, name });
    return queue;
  }

  static getQueue(name: string): MongoQueue | undefined {
    const existing = this.registry.get(name);
    if (existing) return existing.queue;
    const isKnown = Object.values(QueueNames).includes(name as any);
    if (isKnown) return this.getOrCreateQueue(name);
    return undefined;
  }

  static getAllQueues(): MongoQueue[] {
    for (const name of Object.values(QueueNames)) {
      this.getOrCreateQueue(name);
    }
    return Array.from(this.registry.values()).map((e) => e.queue);
  }

  static async closeAllQueues(): Promise<void> {
    const queues = Array.from(this.registry.values()).map((e) => e.queue);
    await Promise.all(queues.map((q) => q.close()));
    this.registry.clear();
    logger.info('[QueueRegistry] All queues closed');
  }
}
