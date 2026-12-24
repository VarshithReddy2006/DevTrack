// src/modules/ai/quota.service.ts — Per-user daily AI quota enforcement
// Uses atomic MongoDB counters with explicit UTC midnight reset (zero Redis dependency).

import mongoose from 'mongoose';
import { AiDailyQuotaModel } from '../../shared/mongo/kvStore.js';
import { logger } from '../../shared/logger.js';

export const DEFAULT_REDIS_OP_TIMEOUT_MS = 2_000;
export const CONSUME_QUOTA_SCRIPT = '';
export const REFUND_QUOTA_SCRIPT = '';

export const DEFAULT_AI_QUOTAS: Record<string, number> = {
  resume_rewrite: 20,
  interview: 10,
  explanation: 30,
  roadmap: 15,
  general: 25,
  default: 25,
};

export class AIQuotaExceededError extends Error {
  statusCode = 429;
  code = 'AI_QUOTA_EXCEEDED';
  feature: string;
  limit: number;
  used: number;
  resetAt: Date;

  constructor(feature: string, limit: number, used: number, resetAt: Date) {
    super(`Daily AI quota exceeded for feature '${feature}'. Limit: ${limit}, used: ${used}. Resets at ${resetAt.toISOString()}`);
    this.name = 'AIQuotaExceededError';
    this.feature = feature;
    this.limit = limit;
    this.used = used;
    this.resetAt = resetAt;
  }
}

export interface QuotaCheckResult {
  allowed: boolean;
  used: number;
  remaining: number;
  limit: number;
  resetAt: Date;
}

function isDupKey(err: unknown): boolean {
  return Boolean(err && typeof err === 'object' && (err as { code?: number }).code === 11000);
}

export class QuotaService {
  private quotas: Record<string, number>;

  constructor(customQuotas?: Record<string, number>, _options: { redisTimeoutMs?: number } = {}) {
    this.quotas = { ...DEFAULT_AI_QUOTAS, ...(customQuotas || {}) };
  }

  getUtcDayBounds(now: Date = new Date()): { yyyymmdd: string; resetAt: Date; ttlSeconds: number } {
    const year = now.getUTCFullYear();
    const month = String(now.getUTCMonth() + 1).padStart(2, '0');
    const day = String(now.getUTCDate()).padStart(2, '0');
    const yyyymmdd = `${year}${month}${day}`;
    const resetAt = new Date(Date.UTC(year, now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0, 0));
    const ttlSeconds = Math.max(60, Math.floor((resetAt.getTime() - now.getTime()) / 1000));
    return { yyyymmdd, resetAt, ttlSeconds };
  }

  getQuotaKey(userId: string, feature: string, yyyymmdd: string): string {
    return `devtrack:ai:quota:${userId}:${feature}:${yyyymmdd}`;
  }

  getLimit(feature: string): number {
    const raw = this.quotas[feature];
    if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) return Math.floor(raw);
    const fallback = this.quotas.default;
    if (typeof fallback === 'number' && Number.isFinite(fallback) && fallback >= 0) return Math.floor(fallback);
    return DEFAULT_AI_QUOTAS.default;
  }

  async checkAndConsumeQuota(
    userId: string,
    feature: string = 'default',
    now: Date = new Date()
  ): Promise<QuotaCheckResult> {
    const limit = this.getLimit(feature);
    const { yyyymmdd, resetAt, ttlSeconds } = this.getUtcDayBounds(now);
    const key = this.getQuotaKey(userId, feature, yyyymmdd);
    const expiresAt = new Date(now.getTime() + (ttlSeconds + 60) * 1000);

    if (limit <= 0) {
      return { allowed: false, used: 0, remaining: 0, limit: 0, resetAt };
    }
    if (mongoose.connection?.readyState !== 1) {
      logger.warn('[QuotaService] MongoDB not ready, failing open');
      return { allowed: true, used: 0, remaining: limit, limit, resetAt };
    }

    try {
      const updated = await AiDailyQuotaModel.findOneAndUpdate(
        { _id: key, used: { $lt: limit } },
        {
          $inc: { used: 1 },
          $setOnInsert: { userId, feature, day: yyyymmdd, expiresAt },
        },
        { upsert: true, new: true }
      );
      const used = updated?.used ?? 1;
      return { allowed: true, used, remaining: Math.max(0, limit - used), limit, resetAt };
    } catch (err) {
      if (isDupKey(err)) {
        // Limit reached (existing doc had used >= limit so filter didn't match and upsert collided on _id)
        logger.warn('[QuotaService] User exceeded daily AI quota', { userId, feature, used: limit, limit, resetAt: resetAt.toISOString() });
        return { allowed: false, used: limit, remaining: 0, limit, resetAt };
      }
      logger.warn('[QuotaService] MongoDB quota check failed; failing open', {
        error: err instanceof Error ? err.message : String(err),
      });
      return { allowed: true, used: 0, remaining: limit, limit, resetAt };
    }
  }

  async getQuotaStatus(
    userId: string,
    features: string[] = ['resume_rewrite', 'interview', 'explanation', 'roadmap', 'general'],
    now: Date = new Date()
  ): Promise<Record<string, { used: number; limit: number; remaining: number; resetAt: Date }>> {
    const { yyyymmdd, resetAt } = this.getUtcDayBounds(now);
    const result: Record<string, { used: number; limit: number; remaining: number; resetAt: Date }> = {};

    const keys = features.map((f) => this.getQuotaKey(userId, f, yyyymmdd));
    const docs =
      mongoose.connection?.readyState === 1
        ? await AiDailyQuotaModel.find({ _id: { $in: keys } }).lean().catch(() => [])
        : [];
    const byId = new Map(docs.map((d) => [d._id, d.used]));

    for (const feature of features) {
      const limit = this.getLimit(feature);
      const used = Math.max(0, byId.get(this.getQuotaKey(userId, feature, yyyymmdd)) ?? 0);
      result[feature] = { used, limit, remaining: Math.max(0, limit - used), resetAt };
    }
    return result;
  }

  async refundQuota(userId: string, feature: string = 'default', now: Date = new Date()): Promise<void> {
    if (mongoose.connection?.readyState !== 1) return;
    const { yyyymmdd } = this.getUtcDayBounds(now);
    const key = this.getQuotaKey(userId, feature, yyyymmdd);
    try {
      await AiDailyQuotaModel.updateOne({ _id: key, used: { $gt: 0 } }, { $inc: { used: -1 } });
    } catch (err) {
      logger.warn('[QuotaService] MongoDB quota refund failed', {
        userId,
        feature,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  async resetQuota(userId: string, feature?: string, now: Date = new Date()): Promise<void> {
    if (mongoose.connection?.readyState !== 1) return;
    const { yyyymmdd } = this.getUtcDayBounds(now);
    try {
      if (feature) {
        await AiDailyQuotaModel.deleteOne({ _id: this.getQuotaKey(userId, feature, yyyymmdd) });
      } else {
        await AiDailyQuotaModel.deleteMany({ userId, day: yyyymmdd });
      }
    } catch (err) {
      logger.warn('[QuotaService] MongoDB quota reset failed', {
        userId,
        feature,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
}

export const quotaService = new QuotaService();
