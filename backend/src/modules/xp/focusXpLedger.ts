import type { ClientSession, Types } from 'mongoose';
import { FocusSession, UserXp, XpTransaction } from '../../db/models/index.js';
import { localDateString, localDayBounds, resolveTimezone } from '../../shared/date.js';

export async function ensureUserXp(userId: Types.ObjectId): Promise<void> {
  try {
    await UserXp.updateOne({ userId }, { $setOnInsert: { userId } }, { upsert: true });
  } catch (error) {
    if ((error as { code?: number }).code !== 11000 || !await UserXp.exists({ userId })) throw error;
  }
}

/** The user's calendar day (YYYY-MM-DD) that a completion falls on, and that day's UTC bounds. */
export function focusCompletionDay(completedAt: Date, timezone?: string): { day: string; start: Date; end: Date } {
  const zone = resolveTimezone(timezone);
  const day = localDateString(completedAt, zone);
  return { day, ...localDayBounds(day, zone) };
}

export async function readFocusXpForDay(
  userId: Types.ObjectId, completedAt: Date, session: ClientSession, timezone?: string,
): Promise<{ xpAwarded: number }[]> {
  const { day, start, end } = focusCompletionDay(completedAt, timezone);
  const reserved = await FocusSession.find({
    userId, status: 'completed', completedAt: { $gte: start, $lt: end }, 'xp.amount': { $gt: 0 },
  }).select('xp.amount').session(session).lean();
  const legacy = await XpTransaction.find({
    userId, sourceType: 'focus_session', sourceId: /^focus_/, xpAwarded: { $gt: 0 },
    $or: [
      { 'metadata.focusCompletionDay': day },
      { 'metadata.focusCompletionDay': { $exists: false }, createdAt: { $gte: start, $lt: end } },
    ],
  }).select('xpAwarded').session(session).lean();
  return [...reserved.map(row => ({ xpAwarded: row.xp!.amount })), ...legacy];
}
