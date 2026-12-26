// src/modules/streak/streak.service.ts — Streak Engine V2
// Timezone-safe streak computation with anti-cheat, deduplication, and freeze support.

import { Types, type ClientSession } from 'mongoose';
import { User, UserStreakLog, UserAnalytics, DailyActivity, type StreakType, type IUserStreakLog } from '../../db/models/index.js';
import { logger } from '../../shared/logger.js';
import { eventBus } from '../../shared/sse/index.js';
import { getXpProcessingQueue } from '../../shared/jobs/index.js';
import { cacheManager } from '../../shared/cache/cacheManager.js';
import { unifiedRuntimeStateService } from '../runtime-state/unifiedRuntimeState.service.js';

const STREAK_FREEZE_DAYS = 1; // Freeze grants 1 day of protection
const MAX_VALID_AGE_DAYS = 2; // Reject activity older than 2 days (anti-cheat)
const ALL_STREAK_TYPES: StreakType[] = ['dsa', 'github', 'focus', 'revision', 'unified'];

export interface RecordActivityPayload {
  userId: string;
  streakType: StreakType;
  source: string; // submissionId, commit SHA, etc.
  activityDate?: Date;
  timezone?: string;
  metadata?: Record<string, unknown>;
}

export interface StreakStatus {
  currentStreak: number;
  bestStreak: number;
  streakType: StreakType;
  lastActiveDate: Date | null;
  isActiveToday: boolean;
  streakFreezeUntil: Date | null;
}

export interface CanonicalStreakData {
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string;
  streakStartDate: string;
  isActiveToday: boolean;
}

export interface StreakDayItem {
  date: Date;
  activityCount?: number;
}

// ─── Core streak recorder ─────────────────────────────────────────────────────

export async function recordActivity(
  payload: RecordActivityPayload,
  options?: Pick<StreakRecalcOptions, 'session' | 'deferEffects'> & { trustedCompletion?: boolean }
): Promise<void> {
  const { userId, streakType, source, activityDate = new Date(), metadata = {} } = payload;
  if (typeof userId !== 'string' || !Types.ObjectId.isValid(userId)) {
    throw Object.assign(new Error('Invalid userId for streak activity'), { statusCode: 400 });
  }
  const normalizedSource = typeof source === 'string' ? source.trim() : '';
  if (!normalizedSource) {
    throw Object.assign(new Error('Invalid source for streak activity'), { statusCode: 400 });
  }
  if (!(activityDate instanceof Date) || !Number.isFinite(activityDate.getTime())) {
    throw Object.assign(new Error('Invalid activityDate for streak activity'), { statusCode: 400 });
  }

  const session = options?.session;
  const timezone = payload.timezone && payload.timezone !== 'UTC'
    ? payload.timezone
    : (await getUserTimezone(userId, session)) || 'UTC';
  const userObjId = new Types.ObjectId(userId);

  // ── Step 1: Normalize date to user's timezone midnight ───────────────────
  const normalizedDate = normalizeToUserDate(activityDate, timezone);
  const dateKey = normalizedDate.toISOString().split('T')[0];

  // ── Step 2: Anti-cheat validation ─────────────────────────────────────────
  const now = new Date();
  const todayNormalized = normalizeToUserDate(now, timezone);
  const daysDiff = Math.round((todayNormalized.getTime() - normalizedDate.getTime()) / (1000 * 60 * 60 * 24));
  // Reject untrusted activities older than MAX_VALID_AGE_DAYS or any local calendar day after today
  if (!options?.trustedCompletion && (daysDiff > MAX_VALID_AGE_DAYS || daysDiff < 0)) {
    logger.warn('[streak] Activity rejected by anti-cheat window', {
      event: daysDiff < 0 ? 'streak_rejected_future' : 'streak_rejected_old',
      userId,
      streakType,
      activityDate: normalizedDate.toISOString(),
      daysDiff,
    });
    return;
  }

  // ── Step 3: Atomic Deduplication & Upsert ──────────────────────────────────
  const filter = {
    userId: userObjId,
    date: normalizedDate,
    streakType,
  };

  const updatePipeline = [
    {
      $set: {
        userId: userObjId,
        date: normalizedDate,
        dateKey,
        streakType,
        timezone,
        metadata: { $ifNull: ['$metadata', metadata] },
        createdAt: { $ifNull: ['$createdAt', '$$NOW'] },
        activityCount: {
          $cond: {
            if: { $in: [source, { $ifNull: ['$sources', []] }] },
            then: { $ifNull: ['$activityCount', 1] },
            else: { $add: [{ $ifNull: ['$activityCount', 0] }, 1] },
          },
        },
        sources: {
          $cond: {
            if: { $in: [source, { $ifNull: ['$sources', []] }] },
            then: { $ifNull: ['$sources', []] },
            else: { $concatArrays: [{ $ifNull: ['$sources', []] }, [source]] },
          },
        },
      },
    },
  ];

  let attempts = 0;
  while (attempts < 3) {
    try {
      await UserStreakLog.findOneAndUpdate(filter, updatePipeline, {
        upsert: true,
        new: true,
        session,
      });
      break;
    } catch (err: any) {
      if (!session && err?.code === 11000 && attempts < 2) {
        attempts++;
        continue;
      }
      throw err;
    }
  }

  // ── Step 4: Recalculate streak ────────────────────────────────────────────
  await recalculateStreak(userId, streakType, { session, deferEffects: options?.deferEffects });
}

// ─── Activity logs ─────────────────────────────────────────────────────────

async function loadStreakLogs(
  userObjId: Types.ObjectId,
  streakType: StreakType,
  session?: ClientSession
): Promise<(IUserStreakLog | StreakDayItem)[]> {
  // Get all logs for this user and streak type, sorted by date descending.
  // Nothing writes 'unified' logs, so 'unified' is the union of every type's days.
  const isUnified = streakType === 'unified';
  const logs = await UserStreakLog.find({
    userId: userObjId,
    streakType: isUnified ? { $in: ALL_STREAK_TYPES } : streakType,
  })
    .sort({ date: -1 })
    .limit(365 * (isUnified ? ALL_STREAK_TYPES.length : 1))
    .session(session ?? null); // Cap at 1 year of days for performance

  if (logs.length > 0) return logs;

  const dailyActivities = await DailyActivity.find({
    userId: userObjId,
    count: { $gt: 0 },
  })
    .sort({ date: -1 })
    .limit(365)
    .session(session ?? null);

  return dailyActivities.map((da) => ({
    date: da.date,
    activityCount: da.count,
  }));
}

/**
 * Current unified streak computed from the activity logs. Unlike recalculateStreak
 * this only reads: nothing is written to UserAnalytics and no events are emitted.
 */
export async function readCurrentStreak(userId: string, timezone: string): Promise<number> {
  const userObjId = new Types.ObjectId(userId);
  const [logs, analytics] = await Promise.all([
    loadStreakLogs(userObjId, 'unified'),
    UserAnalytics.findOne({ userId: userObjId }).select('streakFreezeUntil').lean(),
  ]);
  return calculateCurrentStreak(logs, timezone, analytics?.streakFreezeUntil ?? null).currentStreak;
}

// ─── Recalculation ─────────────────────────────────────────────────────────

/**
 * deferEffects receives the milestone side effects (SSE event, XP jobs). Callers that run inside
 * a transaction pass it and invoke the collected effects only after the transaction commits.
 */
export interface StreakRecalcOptions {
  skipCacheInvalidation?: boolean;
  session?: ClientSession;
  deferEffects?: (effect: () => Promise<void>) => void;
}

export async function recalculateStreak(
  userId: string,
  streakType: StreakType,
  options?: StreakRecalcOptions
): Promise<StreakStatus> {
  const userObjId = new Types.ObjectId(userId);
  const session = options?.session;
  const timezone = await getUserTimezone(userId, session);

  const isUnified = streakType === 'unified';
  const logs = await loadStreakLogs(userObjId, streakType, session);

  if (logs.length === 0) {
    // currentStreak is one field per user. Only reset it when the user has no
    // activity at all; a single type without logs must not zero the others' streak.
    if (isUnified) return resetStreak(userId, streakType, session);
    const existing = await UserAnalytics.findOne({ userId: userObjId }).session(session ?? null).lean();
    return {
      currentStreak: 0,
      bestStreak: existing?.bestStreak ?? 0,
      streakType,
      lastActiveDate: null,
      isActiveToday: false,
      streakFreezeUntil: existing?.streakFreezeUntil ?? null,
    };
  }

  // Fetch analytics for freeze data before calculating streak
  const analytics = await UserAnalytics.findOne({ userId: userObjId }).session(session ?? null);

  // Calculate current streak (freeze-aware)
  const { currentStreak, streakDays, freezeConsumed } = calculateCurrentStreak(
    logs, timezone, analytics?.streakFreezeUntil ?? null
  );

  // Update best streak if current exceeds it
  const bestStreak = Math.max(analytics?.bestStreak ?? 0, currentStreak);

  // Determine if streak is active today
  const today = normalizeToUserDate(new Date(), timezone);
  const isActiveToday = streakDays.length > 0 &&
    streakDays[0].getTime() === today.getTime();

  // Build streak status
  const status: StreakStatus = {
    currentStreak,
    bestStreak,
    streakType,
    lastActiveDate: streakDays[0] ?? null,
    isActiveToday,
    streakFreezeUntil: freezeConsumed ? null : (analytics?.streakFreezeUntil ?? null),
  };

  // ── Step 5: Update UserAnalytics ─────────────────────────────────────────
  // currentStreak is one field shared by every type, so a typed recalculation only
  // takes it over with an equal or longer streak. The type that already holds the
  // field can still lower it, that is a real broken streak, and so can anyone if no
  // type holds it yet. Without this, one day of focus would knock a 10 day dsa streak
  // back to 1 and milestones would fire again.
  const previousShared = analytics?.currentStreak ?? 0;
  const sharedStreakHolder = analytics?.currentStreakType ?? null;
  const holdsSharedStreak = isUnified || sharedStreakHolder === null || sharedStreakHolder === streakType;
  const updatesSharedStreak = holdsSharedStreak || currentStreak >= previousShared;

  const update: Record<string, unknown> = {
    bestStreak,
    updatedAt: new Date(),
    computedAt: new Date(),
  };

  if (updatesSharedStreak) {
    update.currentStreak = currentStreak;
    update.currentStreakType = streakType;
    update.lastActiveDate = streakDays[0] ?? null;
  } else if (streakDays[0] && (!analytics?.lastActiveDate || streakDays[0] > analytics.lastActiveDate)) {
    // Still real activity, it just didn't win the shared counter. Only move this forward.
    update.lastActiveDate = streakDays[0];
  }

  // Consume streak freeze if it was used during calculation
  if (freezeConsumed) {
    update.streakFreezeUntil = null;
  }

  // Handle streak freeze expiry
  if (analytics?.streakFreezeUntil && analytics.streakFreezeUntil < new Date()) {
    update.streakFreezeUntil = null;
  }

  await UserAnalytics.findOneAndUpdate(
    { userId: userObjId },
    { $set: update },
    { upsert: true, new: true, session }
  );

  // Invalidate before events can trigger dashboard reloads.
  if (!options?.skipCacheInvalidation) {
    try {
      await cacheManager.invalidateUserStreak(userId);
      await cacheManager.invalidateDashboard(userId);
    } catch (err) {
      logger.warn('[streak] Cache invalidation failed (non-fatal)', { error: err });
    }
  }

  // ── Step 6: Emit streak milestone events and trigger XP ───────────────
  const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100, 365];
  const previousStreak = analytics?.currentStreak ?? 0;
  const crossedMilestones = STREAK_MILESTONES.filter(
    (m) => currentStreak >= m && previousStreak < m
  );

  if (crossedMilestones.length > 0 && !options?.skipCacheInvalidation) {
    const streakStart = streakDays[streakDays.length - 1].toISOString().split('T')[0];
    const emitMilestoneEffects = async (): Promise<void> => {
      eventBus.emitStreakMilestone(userId, currentStreak, streakType);
      // Trigger streak bonus XP via queue, one job per crossed milestone. The ledger key is the
      // milestone plus the day this streak started, so recalculating the same streak again (or
      // from a different type) hits the XpTransaction unique index instead of paying twice.
      try {
        const queue = getXpProcessingQueue();
        for (const milestone of crossedMilestones) {
          await queue.add('streak-milestone', {
            userId,
            sourceType: 'daily_streak',
            sourceId: `streak_${milestone}_${streakStart}`,
            metadata: { streakDays: currentStreak, streakType },
          });
        }
        logger.info('[streak] XP bonus queued for milestone', {
          event: 'streak_xp_queued',
          userId,
          streakDays: currentStreak,
          milestones: crossedMilestones,
        });
      } catch (err) {
        logger.warn('[streak] Failed to queue XP bonus', { error: err });
      }
    };
    if (session?.inTransaction() && options?.deferEffects) {
      options.deferEffects(emitMilestoneEffects);
    } else {
      await emitMilestoneEffects();
    }
  }

  // ── Step 7: Runtime state sync ──────────────────────────────────────────
  // Note: streak_at_risk notifications are scheduled by maintenanceWorker (once per local day
  // within the evening window) rather than emitted here on read/recalculation paths.
  if (!options?.skipCacheInvalidation) {
    try {
      await unifiedRuntimeStateService.updateFromEvent({
        eventId: `streak_${streakType}_${Date.now()}`,
        eventType: 'streak_updated',
        userId,
        timestamp: new Date(),
        data: status as unknown as Record<string, unknown>,
      });
    } catch (err) {
      logger.warn('[streak] Runtime state sync failed (non-fatal)', { error: err });
    }
  }

  logger.info('[streak] Recalculated', {
    event: 'streak_recalculated',
    userId,
    streakType,
    currentStreak,
    bestStreak,
    isActiveToday,
    freezeConsumed,
  });

  return status;
}

export function calculateCurrentStreak(
  logs: (IUserStreakLog | StreakDayItem)[],
  timezone: string,
  streakFreezeUntil: Date | null
): { currentStreak: number; longestStreak: number; streakDays: Date[]; freezeConsumed: boolean } {
  const streakDays: Date[] = [];
  let streakCount = 0;
  let freezeConsumed = false;

  // Group by date
  const dateMap = new Map<string, number>();
  for (const log of logs) {
    const dateKey = (log as any).dateKey ?? log.date.toISOString().split('T')[0];
    const existing = dateMap.get(dateKey) ?? 0;
    dateMap.set(dateKey, existing + (log.activityCount || 1));
  }

  // Sort dates descending
  const sortedDates = Array.from(dateMap.keys()).sort().reverse();

  const today = normalizeToUserDate(new Date(), timezone);
  let expectedDate = new Date(today);

  // Determine if freeze is currently active
  const freezeActive = streakFreezeUntil !== null && streakFreezeUntil >= new Date();

  for (const dateKey of sortedDates) {
    const logDate = new Date(dateKey + 'T00:00:00.000Z');
    const daysDiff = Math.round((expectedDate.getTime() - logDate.getTime()) / (1000 * 60 * 60 * 24));

    // Today may still be incomplete, but that grace applies only to the first log.
    const initialGraceDays = streakCount === 0 ? 1 : 0;
    if (daysDiff > initialGraceDays) {
      // Gap detected — check if freeze covers it
      if (freezeActive && !freezeConsumed && daysDiff === initialGraceDays + STREAK_FREEZE_DAYS) {
        // Freeze covers exactly one missed day — consume it and continue
        freezeConsumed = true;
      } else {
        // No freeze available or gap too large — streak breaks
        break;
      }
    }

    // Valid streak day
    streakDays.push(logDate);
    streakCount++;
    expectedDate = new Date(logDate.getTime() - 24 * 60 * 60 * 1000);
  }

  // Calculate longest consecutive streak from all distinct dates
  let longestStreak = 0;
  if (sortedDates.length > 0) {
    const sortedAscending = [...sortedDates].reverse();
    let currentRun = 1;
    longestStreak = 1;
    for (let i = 1; i < sortedAscending.length; i++) {
      const prev = new Date(sortedAscending[i - 1] + 'T00:00:00.000Z');
      const curr = new Date(sortedAscending[i] + 'T00:00:00.000Z');
      const dayDiff = Math.round((curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
      if (dayDiff === 1) {
        currentRun++;
        if (currentRun > longestStreak) longestStreak = currentRun;
      } else if (dayDiff > 1) {
        currentRun = 1;
      }
    }
  }
  longestStreak = Math.max(longestStreak, streakCount);

  return { currentStreak: streakCount, longestStreak, streakDays, freezeConsumed };
}

// ─── Reset streak ────────────────────────────────────────────────────────────

async function resetStreak(userId: string, streakType: StreakType, session?: ClientSession): Promise<StreakStatus> {
  await UserAnalytics.findOneAndUpdate(
    { userId: new Types.ObjectId(userId) },
    {
      $set: {
        currentStreak: 0,
        currentStreakType: streakType,
        lastActiveDate: null,
        updatedAt: new Date(),
      },
    },
    { upsert: true, session }
  );

  return {
    currentStreak: 0,
    bestStreak: 0,
    streakType,
    lastActiveDate: null,
    isActiveToday: false,
    streakFreezeUntil: null,
  };
}

// ─── Freeze management ─────────────────────────────────────────────────────

export async function activateStreakFreeze(userId: string): Promise<void> {
  const freezeUntil = new Date();
  freezeUntil.setDate(freezeUntil.getDate() + STREAK_FREEZE_DAYS);

  await UserAnalytics.findOneAndUpdate(
    { userId: new Types.ObjectId(userId) },
    {
      $set: {
        streakFreezeUntil: freezeUntil,
        updatedAt: new Date(),
      },
    },
    { upsert: true }
  );

  logger.info('[streak] Freeze activated', {
    event: 'streak_freeze_activated',
    userId,
    freezeUntil,
  });
}

// ─── Unified streak computation ────────────────────────────────────────────

export async function getUnifiedStreak(userId: string): Promise<StreakStatus> {
  return recalculateStreak(userId, 'unified');
}

export async function getCanonicalStreakData(userId: string): Promise<CanonicalStreakData> {
  const status = await recalculateStreak(userId, 'unified', { skipCacheInvalidation: true });
  const userObjId = new Types.ObjectId(userId);
  const timezone = await getUserTimezone(userId);

  let streakStartDate = '';
  if (status.currentStreak > 0 && status.lastActiveDate) {
    let logs: (IUserStreakLog | StreakDayItem)[] = await UserStreakLog.find({
      userId: userObjId,
      streakType: { $in: ALL_STREAK_TYPES },
    })
      .sort({ date: -1 })
      .limit(365 * ALL_STREAK_TYPES.length);

    if (logs.length === 0) {
      const dailyActivities = await DailyActivity.find({
        userId: userObjId,
        count: { $gt: 0 },
      })
        .sort({ date: -1 })
        .limit(365);
      if (dailyActivities.length > 0) {
        logs = dailyActivities.map((da) => ({
          date: da.date,
          activityCount: da.count,
        }));
      }
    }

    const { streakDays } = calculateCurrentStreak(logs, timezone, status.streakFreezeUntil);
    if (streakDays.length > 0) {
      streakStartDate = streakDays[streakDays.length - 1].toISOString().split('T')[0];
    }
  }

  return {
    currentStreak: status.currentStreak,
    longestStreak: status.bestStreak,
    lastActiveDate: status.lastActiveDate ? status.lastActiveDate.toISOString().split('T')[0] : '',
    streakStartDate,
    isActiveToday: status.isActiveToday,
  };
}

// ─── Helpers ───────────────────────────────────────────────────────────────

export function normalizeToUserDate(date: Date, timezone: string): Date {
  // Get the calendar date string in the user's timezone using Intl API
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const dateStr = formatter.format(date); // "YYYY-MM-DD"
    return new Date(dateStr + 'T00:00:00.000Z');
  } catch (err) {
    logger.debug('[streak] Invalid timezone, using UTC fallback', { timezone, error: err instanceof Error ? err.message : String(err) });
    const d = new Date(date);
    d.setUTCHours(0, 0, 0, 0);
    return d;
  }
}

async function getUserTimezone(userId: string, session?: ClientSession): Promise<string> {
  try {
    const user = await User.findById(userId).select('timezone').session(session ?? null).lean();
    return (user as Record<string, unknown>)?.timezone as string || 'UTC';
  } catch (err) {
    logger.warn('[streak] Failed to fetch user timezone', { userId, error: err instanceof Error ? err.message : String(err) });
    return 'UTC';
  }
}

// ─── Streak status getter ──────────────────────────────────────────────────

export async function getStreakStatus(userId: string, streakType?: StreakType): Promise<StreakStatus> {
  if (streakType) {
    return recalculateStreak(userId, streakType);
  }
  return getUnifiedStreak(userId);
}

// ─── Streak history getter ──────────────────────────────────────────────────

export async function getStreakHistory(userId: string): Promise<any[]> {
  const userObjId = new Types.ObjectId(userId);
  const timezone = await getUserTimezone(userId);
  
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const normalizedThirtyDaysAgo = normalizeToUserDate(thirtyDaysAgo, timezone);

  // Group by date across all streak types for simplicity, or just return unified
  const logs = await UserStreakLog.find({ 
    userId: userObjId,
    date: { $gte: normalizedThirtyDaysAgo }
  }).sort({ date: 1 });

  // Map to the history format
  const historyMap = new Map<string, { count: number; active: boolean }>();
  
  for (const log of logs) {
    const dateStr = log.date.toISOString().split('T')[0];
    const current = historyMap.get(dateStr) || { count: 0, active: false };
    historyMap.set(dateStr, {
      count: current.count + log.activityCount,
      active: true
    });
  }

  // Fill in empty days
  const history = [];
  const currentDate = new Date(normalizedThirtyDaysAgo);
  const today = normalizeToUserDate(new Date(), timezone);
  
  while (currentDate <= today) {
    const dateStr = currentDate.toISOString().split('T')[0];
    const data = historyMap.get(dateStr) || { count: 0, active: false };
    history.push({
      date: dateStr,
      count: data.count,
      active: data.active
    });
    currentDate.setDate(currentDate.getDate() + 1);
  }

  return history;
}
