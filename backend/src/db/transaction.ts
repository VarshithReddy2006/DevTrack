// src/db/transaction.ts — run a unit of work in one MongoDB transaction.
import mongoose, { type ClientSession } from 'mongoose';

export function isTransactionUnsupportedError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { code?: unknown; codeName?: unknown; message?: unknown };
  if (err.code === 20 || err.codeName === 'IllegalOperation') return true;
  return typeof err.message === 'string' && /Transaction numbers are only allowed on a replica set/i.test(err.message);
}

/**
 * Runs `fn` inside a transaction with snapshot reads and majority writes.
 * Falls back to running without a session when connected to a standalone MongoDB
 * instance (no replica set) so local single-node dev setups continue working.
 */
export async function runInTransaction<T>(fn: (session: ClientSession) => Promise<T>): Promise<T> {
  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(
      async () => {
        result = await fn(session);
      },
      { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } },
    );
    return result;
  } catch (error) {
    if (isTransactionUnsupportedError(error)) {
      return fn(undefined as unknown as ClientSession);
    }
    throw error;
  } finally {
    await session.endSession();
  }
}
