// src/shared/mongo/sseEventStore.ts
// Cross-process SSE event relay backed by MongoDB (zero Redis dependency).
// Works identically on standalone MongoDB and replica sets.
//
// Ordering & concurrent-commit safety:
//   - Every event gets a globally unique, monotonic `seq` from an atomic MongoDB counter (`sse_counters`).
//   - Every event gets `committedAt` stamped by the single MongoDB server clock via `$currentDate`
//     (never the producer's OS clock), eliminating cross-host clock skew.
//   - Live polling uses a bounded overlap lookback window (`CURSOR_LOOKBACK_MS = 5_000`) relative
//     to the cursor (clamped to `initialFloor` so pre-connect events never leak as live pushes).
//     Combined with bounded `recentlyDeliveredIds` deduplication in EventBus, out-of-order commits
//     across concurrent OS processes are neither missed nor duplicated.
//   - Reconnect replay (`replayMissedSseEvents`) orders strictly by monotonic `seq`.
//   - Explicit `expiresAt: { $gt: now }` filtering enforces the 5-minute TTL immediately,
//     without waiting for MongoDB's asynchronous TTL monitor.

import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export const SSE_EVENT_TTL_MS = 5 * 60 * 1000;
export const SSE_CURSOR_LOOKBACK_MS = 5_000;
const COUNTER_DOC_ID = 'sse_event_seq';

interface SseCounterDoc extends Document<string> {
  _id: string;
  seq: number;
}

const sseCounterSchema = new Schema<SseCounterDoc>(
  {
    _id: { type: String, required: true },
    seq: { type: Number, required: true, default: 0 },
  },
  { collection: 'sse_counters', versionKey: false }
);

export const SseCounterModel: Model<SseCounterDoc> =
  (mongoose.models.SseCounter as Model<SseCounterDoc>) ||
  mongoose.model<SseCounterDoc>('SseCounter', sseCounterSchema);

export interface SseEventDoc extends Document<Types.ObjectId> {
  _id: Types.ObjectId;
  eventId: string;
  seq: number;
  origin: string;
  userId: string;
  type: string;
  timestamp: string;
  committedAt: Date;
  payload?: Record<string, unknown>;
  stats?: Record<string, unknown>;
  expiresAt: Date;
}

const sseEventSchema = new Schema<SseEventDoc>(
  {
    eventId: { type: String, required: true, unique: true },
    seq: { type: Number, required: true, unique: true },
    origin: { type: String, required: true },
    userId: { type: String, required: true },
    type: { type: String, required: true },
    timestamp: { type: String, required: true },
    committedAt: { type: Date, required: true, default: Date.now },
    payload: { type: Schema.Types.Mixed, default: undefined },
    stats: { type: Schema.Types.Mixed, default: undefined },
    expiresAt: { type: Date, required: true },
  },
  { collection: 'sse_events', versionKey: false }
);

// Serves live cross-process polling: userId $in + committedAt range + deterministic sort
sseEventSchema.index({ userId: 1, committedAt: 1, seq: 1 });
// Serves reconnect replay: userId equality + seq > anchor.seq + sort(seq: 1)
sseEventSchema.index({ userId: 1, seq: 1 });
// Serves cursor initialization: sort({ committedAt: -1 }).limit(1)
sseEventSchema.index({ committedAt: -1 });
// Background retention cleanup (checked explicitly in all queries as well)
sseEventSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const SseEventModel: Model<SseEventDoc> =
  (mongoose.models.SseEvent as Model<SseEventDoc>) ||
  mongoose.model<SseEventDoc>('SseEvent', sseEventSchema);

export interface StoredSseEventInput {
  eventId: string;
  origin: string;
  userId: string;
  type: string;
  timestamp: string;
  payload?: Record<string, unknown>;
  stats?: Record<string, unknown>;
}

export interface SseCursor {
  committedAt: Date;
  initialFloor: Date;
}

function isDupKey(err: unknown): boolean {
  return Boolean(err && typeof err === 'object' && (err as { code?: number }).code === 11000);
}

async function allocateNextSseSeq(): Promise<number> {
  const counter = await SseCounterModel.findOneAndUpdate(
    { _id: COUNTER_DOC_ID },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after' }
  ).lean();
  return counter?.seq ?? Date.now();
}

export async function getMongoServerTime(): Promise<Date> {
  const db = mongoose.connection?.db;
  if (!db) return new Date();
  try {
    const res = await db.command({ hello: 1 });
    if (res?.localTime instanceof Date) return res.localTime;
  } catch {
    // Fall back to local Date if command is unavailable in mock drivers.
  }
  return new Date();
}

export async function persistSseEvent(input: StoredSseEventInput): Promise<void> {
  if (mongoose.connection?.readyState !== 1) return;
  const seq = await allocateNextSseSeq();
  try {
    await SseEventModel.updateOne(
      { eventId: input.eventId },
      {
        $setOnInsert: {
          eventId: input.eventId,
          seq,
          origin: input.origin,
          userId: input.userId,
          type: input.type,
          timestamp: input.timestamp,
          payload: input.payload,
          stats: input.stats,
          expiresAt: new Date(Date.now() + SSE_EVENT_TTL_MS),
        },
        $currentDate: { committedAt: true },
      },
      { upsert: true }
    );
  } catch (err) {
    if (!isDupKey(err)) throw err;
  }
}

export async function getLatestSseCursor(): Promise<SseCursor | null> {
  if (mongoose.connection?.readyState !== 1) return null;
  const [doc, serverTime] = await Promise.all([
    SseEventModel.findOne().sort({ committedAt: -1 }).select('committedAt').lean(),
    getMongoServerTime(),
  ]);
  const floor = doc?.committedAt ? new Date(Math.max(doc.committedAt.getTime(), serverTime.getTime())) : serverTime;
  return { committedAt: floor, initialFloor: floor };
}

export async function fetchCrossProcessSseEvents(
  cursor: SseCursor | null,
  activeUserIds: string[],
  excludeOrigin: string,
  limit = 100
): Promise<SseEventDoc[]> {
  if (mongoose.connection?.readyState !== 1 || activeUserIds.length === 0) return [];
  const now = new Date();
  const filter: Record<string, unknown> = {
    userId: { $in: activeUserIds },
    origin: { $ne: excludeOrigin },
    expiresAt: { $gt: now },
  };
  if (cursor) {
    const lookbackMs = Math.max(
      cursor.initialFloor.getTime(),
      cursor.committedAt.getTime() - SSE_CURSOR_LOOKBACK_MS
    );
    filter.committedAt = { $gte: new Date(lookbackMs) };
  }
  return SseEventModel.find(filter)
    .sort({ committedAt: 1, seq: 1 })
    .limit(limit)
    .lean() as unknown as Promise<SseEventDoc[]>;
}

export async function replayMissedSseEvents(
  userId: string,
  lastEventId: string,
  limit = 100
): Promise<SseEventDoc[]> {
  if (mongoose.connection?.readyState !== 1 || !userId || !lastEventId) return [];
  const anchor = await SseEventModel.findOne({ userId, eventId: lastEventId }).select('seq').lean();
  if (!anchor) return [];
  return SseEventModel.find({
    userId,
    seq: { $gt: anchor.seq },
    expiresAt: { $gt: new Date() },
  })
    .sort({ seq: 1 })
    .limit(limit)
    .lean() as unknown as Promise<SseEventDoc[]>;
}
