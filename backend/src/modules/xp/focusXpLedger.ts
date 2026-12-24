import { Types, type ClientSession } from 'mongoose';
import { FocusSession, UserXp, XpTransaction } from '../../db/models/index.js';
import { localDateString, localDayBounds, resolveTimezone } from '../../shared/date.js';

export async function ensureUserXp(userId: Types.ObjectId): Promise<void> {
  if (!userId || !Types.ObjectId.isValid(userId)) {
    throw Object.assign(new Error('Invalid userId for ensureUserXp'), { statusCode: 400 });
  }
  try {
    await UserXp.updateOne({ userId }, { $setOnInsert: { userId } }, { upsert: true });
  } catch (error) {
    if ((error as { code?: number }).code !== 11000 || !await UserXp.exists({ userId })) throw error;
  }
}

/** The user's calendar day (YYYY-MM-DD) that a completion falls on, and that day's UTC bounds. */
export function focusCompletionDay(completedAt: Date, timezone?: string): { day: string; start: Date; end: Date } {
  if (!(completedAt instanceof Date) || !Number.isFinite(completedAt.getTime())) {
    throw Object.assign(new Error('Invalid completedAt date for focus XP lookup'), { statusCode: 400 });
  }
  const zone = resolveTimezone(timezone);
  const day = localDateString(completedAt, zone);
  return { day, ...localDayBounds(day, zone) };
}

export async function readFocusXpForDay(
  userId: Types.ObjectId, completedAt: Date, session: ClientSession, timezone?: string,
): Promise<{ xpAwarded: number }[]> {
  if (!userId || !Types.ObjectId.isValid(userId)) {
    throw Object.assign(new Error('Invalid userId for readFocusXpForDay'), { statusCode: 400 });
  }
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

  const reservedEntries = reserved
    .map((row) => row?.xp?.amount)
    .filter((amount): amount is number => typeof amount === 'number' && Number.isFinite(amount) && amount > 0)
    .map((amount) => ({ xpAwarded: amount }));
  const legacyEntries = legacy
    .filter((row) => typeof row?.xpAwarded === 'number' && Number.isFinite(row.xpAwarded) && row.xpAwarded > 0)
    .map((row) => ({ xpAwarded: row.xpAwarded }));

  return [...reservedEntries, ...legacyEntries];
}
