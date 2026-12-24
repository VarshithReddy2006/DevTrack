// src/shared/mongo/distributedLock.ts
// Atomic MongoDB-backed distributed lock with monotonic fencing tokens.
// Uses explicit expiresAt checks on every acquisition/renewal (never relies on async TTL alone).

import mongoose, { Schema, type Document, type Model } from 'mongoose';

export interface DistributedLockDoc extends Document<string> {
  _id: string;
  ownerToken: string;
  fencingToken: number;
  expiresAt: Date;
  updatedAt: Date;
}

const distributedLockSchema = new Schema<DistributedLockDoc>(
  {
    _id: { type: String, required: true },
    ownerToken: { type: String, required: true },
    fencingToken: { type: Number, required: true, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, collection: 'distributed_locks' }
);

distributedLockSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const DistributedLockModel: Model<DistributedLockDoc> =
  (mongoose.models.DistributedLock as Model<DistributedLockDoc>) ||
  mongoose.model<DistributedLockDoc>('DistributedLock', distributedLockSchema);

function isDupKey(err: unknown): boolean {
  return Boolean(err && typeof err === 'object' && (err as { code?: number }).code === 11000);
}

export async function acquireMongoLock(
  lockKey: string,
  ownerToken: string,
  ttlMs: number
): Promise<{ acquired: boolean; fencingToken: number | null }> {
  if (mongoose.connection?.readyState !== 1) {
    throw new Error('MongoDB is not ready for distributed lock acquisition');
  }
  const now = new Date();
  const expiresAt = new Date(now.getTime() + Math.max(100, ttlMs));
  try {
    const doc = await DistributedLockModel.findOneAndUpdate(
      {
        _id: lockKey,
        $or: [{ expiresAt: { $lte: now } }, { ownerToken }],
      },
      {
        $set: { ownerToken, expiresAt },
        $inc: { fencingToken: 1 },
      },
      { upsert: true, new: true }
    );
    if (!doc) {
      return { acquired: false, fencingToken: null };
    }
    return { acquired: true, fencingToken: doc.fencingToken };
  } catch (err) {
    if (isDupKey(err)) {
      return { acquired: false, fencingToken: null };
    }
    throw err;
  }
}

export async function renewMongoLock(
  lockKey: string,
  ownerToken: string,
  ttlMs: number
): Promise<boolean> {
  if (mongoose.connection?.readyState !== 1) return false;
  const now = new Date();
  const res = await DistributedLockModel.updateOne(
    { _id: lockKey, ownerToken, expiresAt: { $gt: now } },
    { $set: { expiresAt: new Date(now.getTime() + Math.max(100, ttlMs)) } }
  );
  return res.modifiedCount > 0;
}

export async function releaseMongoLock(lockKey: string, ownerToken: string): Promise<boolean> {
  if (mongoose.connection?.readyState !== 1) return false;
  const res = await DistributedLockModel.deleteOne({ _id: lockKey, ownerToken });
  return res.deletedCount > 0;
}
