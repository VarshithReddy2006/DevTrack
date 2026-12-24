// src/shared/mongo/kvStore.ts
// MongoDB-backed atomic stores replacing Redis for:
//   - Fixed-window & sliding-window rate limiting
//   - Daily UTC AI quotas (atomic consume, refund, status, reset)
//   - RFC 9440 HTTP idempotency locks & response replay
//   - TTL ephemeral key-value entries (SSE tickets, WebRTC signaling, audio chunks, etc.)
//   - League leaderboard score store (atomic incrementOnce + indexed ranking)

import mongoose, { Schema, type Document, type Model } from 'mongoose';

// ── 1. Rate Limit Buckets ───────────────────────────────────────────────────
interface RateLimitBucketDoc extends Document<string> {
  _id: string;
  count: number;
  blockedUntil: Date | null;
  timestamps: number[];
  expiresAt: Date;
}

const rateLimitBucketSchema = new Schema<RateLimitBucketDoc>(
  {
    _id: { type: String, required: true },
    count: { type: Number, default: 0 },
    blockedUntil: { type: Date, default: null },
    timestamps: { type: [Number], default: [] },
    expiresAt: { type: Date, required: true },
  },
  { collection: 'rate_limit_buckets' }
);
rateLimitBucketSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RateLimitBucketModel: Model<RateLimitBucketDoc> =
  (mongoose.models.RateLimitBucket as Model<RateLimitBucketDoc>) ||
  mongoose.model<RateLimitBucketDoc>('RateLimitBucket', rateLimitBucketSchema);

// ── 2. Daily AI Quotas ──────────────────────────────────────────────────────
interface AiDailyQuotaDoc extends Document<string> {
  _id: string;
  userId: string;
  feature: string;
  day: string;
  used: number;
  expiresAt: Date;
}

const aiDailyQuotaSchema = new Schema<AiDailyQuotaDoc>(
  {
    _id: { type: String, required: true },
    userId: { type: String, required: true },
    feature: { type: String, required: true },
    day: { type: String, required: true },
    used: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  { collection: 'ai_daily_quotas' }
);
aiDailyQuotaSchema.index({ userId: 1, day: 1 });
aiDailyQuotaSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const AiDailyQuotaModel: Model<AiDailyQuotaDoc> =
  (mongoose.models.AiDailyQuota as Model<AiDailyQuotaDoc>) ||
  mongoose.model<AiDailyQuotaDoc>('AiDailyQuota', aiDailyQuotaSchema);

// ── 3. HTTP Idempotency Records ─────────────────────────────────────────────
interface IdempotencyRecordDoc extends Document<string> {
  _id: string;
  status: 'processing' | 'completed';
  lockToken: string;
  payloadHash: string;
  statusCode: number;
  body: string;
  headers: Record<string, string | undefined>;
  expiresAt: Date;
}

const idempotencyRecordSchema = new Schema<IdempotencyRecordDoc>(
  {
    _id: { type: String, required: true },
    status: { type: String, enum: ['processing', 'completed'], required: true },
    lockToken: { type: String, default: '' },
    payloadHash: { type: String, default: '' },
    statusCode: { type: Number, default: 200 },
    body: { type: String, default: '' },
    headers: { type: Schema.Types.Mixed, default: {} },
    expiresAt: { type: Date, required: true },
  },
  { collection: 'idempotency_records', minimize: false }
);
idempotencyRecordSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const IdempotencyRecordModel: Model<IdempotencyRecordDoc> =
  (mongoose.models.IdempotencyRecord as Model<IdempotencyRecordDoc>) ||
  mongoose.model<IdempotencyRecordDoc>('IdempotencyRecord', idempotencyRecordSchema);

// ── 4. Ephemeral TTL KV Store (SSE tickets, WebRTC signaling, audio, etc.) ──
interface EphemeralKvDoc extends Document<string> {
  _id: string;
  value: unknown;
  expiresAt: Date;
}

const ephemeralKvSchema = new Schema<EphemeralKvDoc>(
  {
    _id: { type: String, required: true },
    value: { type: Schema.Types.Mixed, default: null },
    expiresAt: { type: Date, required: true },
  },
  { collection: 'ephemeral_kv', minimize: false }
);
ephemeralKvSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const EphemeralKvModel: Model<EphemeralKvDoc> =
  (mongoose.models.EphemeralKv as Model<EphemeralKvDoc>) ||
  mongoose.model<EphemeralKvDoc>('EphemeralKv', ephemeralKvSchema);

export async function kvSet(key: string, value: unknown, ttlSeconds: number): Promise<void> {
  if (mongoose.connection?.readyState !== 1) return;
  const expiresAt = new Date(Date.now() + Math.max(1, ttlSeconds) * 1000);
  await EphemeralKvModel.updateOne({ _id: key }, { $set: { value, expiresAt } }, { upsert: true });
}

export async function kvGet<T = unknown>(key: string): Promise<T | null> {
  if (mongoose.connection?.readyState !== 1) return null;
  const doc = await EphemeralKvModel.findOne({ _id: key, expiresAt: { $gt: new Date() } }).lean();
  return doc ? (doc.value as T) : null;
}

export async function kvDelete(key: string): Promise<void> {
  if (mongoose.connection?.readyState !== 1) return;
  await EphemeralKvModel.deleteOne({ _id: key });
}

export async function kvConsumeOnce<T = unknown>(key: string): Promise<T | null> {
  if (mongoose.connection?.readyState !== 1) return null;
  const doc = await EphemeralKvModel.findOneAndDelete({ _id: key, expiresAt: { $gt: new Date() } }).lean();
  return doc ? (doc.value as T) : null;
}

// ── 5. League Score Store (replaces Redis sorted sets) ──────────────────────
interface LeagueScoreRowDoc extends Document {
  boardKey: string;
  member: string;
  score: number;
  expiresAt: Date | null;
}

const leagueScoreRowSchema = new Schema<LeagueScoreRowDoc>(
  {
    boardKey: { type: String, required: true },
    member: { type: String, required: true },
    score: { type: Number, required: true, default: 0 },
    expiresAt: { type: Date, default: null },
  },
  { collection: 'league_score_rows' }
);
leagueScoreRowSchema.index({ boardKey: 1, member: 1 }, { unique: true });
leagueScoreRowSchema.index({ boardKey: 1, score: -1 });
leagueScoreRowSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, sparse: true });

export const LeagueScoreRowModel: Model<LeagueScoreRowDoc> =
  (mongoose.models.LeagueScoreRow as Model<LeagueScoreRowDoc>) ||
  mongoose.model<LeagueScoreRowDoc>('LeagueScoreRow', leagueScoreRowSchema);

interface LeagueDedupeDoc extends Document<string> {
  _id: string;
  expiresAt: Date;
}

const leagueDedupeSchema = new Schema<LeagueDedupeDoc>(
  {
    _id: { type: String, required: true },
    expiresAt: { type: Date, required: true },
  },
  { collection: 'league_score_dedupe' }
);
leagueDedupeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const LeagueDedupeModel: Model<LeagueDedupeDoc> =
  (mongoose.models.LeagueDedupe as Model<LeagueDedupeDoc>) ||
  mongoose.model<LeagueDedupeDoc>('LeagueDedupe', leagueDedupeSchema);
