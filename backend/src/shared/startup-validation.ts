import { logger } from './logger.js';
import { getRedisClient } from './redis/index.js';
import { isInferenceConfigured } from '../config/inferenceProviders.js';
import { Queue } from 'bullmq';
import { QueueNames } from './jobs/types.js';

export const DEFAULT_STARTUP_REDIS_TIMEOUT_MS = 3_000;

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), timeoutMs);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  });
}

export async function validateStartup(options: { redisTimeoutMs?: number } = {}) {
  const redisTimeoutMs = Math.max(1, options.redisTimeoutMs ?? DEFAULT_STARTUP_REDIS_TIMEOUT_MS);
  logger.info('[StartupValidation] Starting environment and service checks...');

  // 1. Environment Variables
  const requiredEnvVars = ['MONGODB_URI'];
  for (const envVar of requiredEnvVars) {
    if (!process.env[envVar]) {
      logger.error(`[StartupValidation] CRITICAL ERROR: Missing ${envVar}`);
      throw new Error(`Missing ${envVar}`);
    }
  }

  // Redis check
  if (process.env.NODE_ENV === 'production') {
    if (!process.env.REDIS_URL && !process.env.REDIS_HOST) {
      logger.error('[StartupValidation] CRITICAL ERROR: Missing REDIS_URL or REDIS_HOST in production');
      throw new Error('Missing REDIS_URL or REDIS_HOST');
    }
  }

  // 1.5 MongoDB Validation
  try {
    const mongoose = (await import('mongoose')).default;
    if (mongoose.connection.readyState !== 1) {
      logger.warn('[StartupValidation] MongoDB not connected yet. Waiting for orchestrator to handle connection...');
    } else {
      logger.info('[StartupValidation] MongoDB connection verified.');
    }
  } catch (err) {
    logger.error('[StartupValidation] CRITICAL ERROR: MongoDB validation failed', err);
    throw err;
  }

  // 2. Redis / Queue Bindings (optional in development)
  if (process.env.REDIS_URL || process.env.REDIS_HOST) {
    let testQueue: Queue | undefined;
    try {
      const redis = getRedisClient();
      await withTimeout(redis.ping(), redisTimeoutMs, 'Redis ping timed out');
      logger.info('[StartupValidation] Redis connectivity verified.');

      // Just check if we can instantiate a queue for a critical worker
      testQueue = new Queue(QueueNames.RESUME_SEMANTIC, { connection: redis });
      await withTimeout(testQueue.close(), redisTimeoutMs, 'Queue close timed out');
      testQueue = undefined;
      logger.info('[StartupValidation] Queue bindings verified.');
    } catch (err) {
      if (testQueue) {
        await withTimeout(testQueue.close(), redisTimeoutMs, 'Queue close timed out').catch(() => {});
      }
      logger.warn('[StartupValidation] Redis/Queue validation failed - running without Redis', err as Record<string, unknown>);
    }
  } else {
    logger.warn('[StartupValidation] Redis not configured - running without Redis (queues and SSE will be degraded)');
  }

  if (!isInferenceConfigured()) {
    logger.warn('[StartupValidation] Set NVIDIA_API_KEY or GROQ_API_KEY to enable AI providers');
  }

  logger.info('[StartupValidation] All startup checks passed successfully.');
}
