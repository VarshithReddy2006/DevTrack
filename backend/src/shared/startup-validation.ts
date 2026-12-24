import { logger } from './logger.js';
import { isInferenceConfigured } from '../config/inferenceProviders.js';

export const DEFAULT_STARTUP_REDIS_TIMEOUT_MS = 3_000;

export async function validateStartup(_options: { redisTimeoutMs?: number } = {}) {
  logger.info('[StartupValidation] Starting environment and service checks...');

  // 1. Environment Variables
  const requiredEnvVars = ['MONGODB_URI'];
  for (const envVar of requiredEnvVars) {
    if (!process.env[envVar]) {
      logger.error(`[StartupValidation] CRITICAL ERROR: Missing ${envVar}`);
      throw new Error(`Missing ${envVar}`);
    }
  }

  // Redis and BullMQ have been removed; queues, locks, quotas, and rate limits are MongoDB-backed.
  logger.info('[StartupValidation] Running in MongoDB-only mode (Redis/BullMQ removed).');

  // 2. MongoDB Validation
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

  if (!isInferenceConfigured()) {
    logger.warn('[StartupValidation] Set NVIDIA_API_KEY or GROQ_API_KEY to enable AI providers');
  }

  logger.info('[StartupValidation] All startup checks passed successfully.');
}
