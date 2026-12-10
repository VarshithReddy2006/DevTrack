// ============================================================================
// focusEngine.service.ts — Focus Engine Backend Service
// ============================================================================
// Manages deep work session persistence, quality scoring, and session history.
// ============================================================================

import { Types, type ClientSession, type HydratedDocument } from 'mongoose';
import { FocusSession, UnifiedRuntimeState, User, UserXp, type IFocusSession } from '../../db/models/index.js';
import { runInTransaction } from '../../db/transaction.js';
import { appendChainedAuditEvent } from '../audit/auditLedger.service.js';
import { logger } from '../../shared/logger.js';
import { writeOutboxEvent } from '../../shared/events/outbox.js';
import { focusSessionCompletedV1Schema } from '../../shared/events/eventContract.js';
import { getTraceMetadata } from '../../shared/tracing/tracing.js';
import { eventBus } from '../../shared/sse/index.js';
import { ensureUserXp, readFocusXpForDay } from '../xp/focusXpLedger.js';
import { computeActiveSec, decideFocusXp, FOCUS_HEARTBEAT_SECONDS } from './focusXpDecision.js';
import { analyzeKeystrokeEntropy, type KeystrokeAnalysis } from '../focus/keystrokeEntropy.service.js';
import { getCanonicalStreakData } from '../streak/streak.service.js';
import { localDateString, localDayBounds, resolveTimezone } from '../../shared/date.js';

export interface FocusSessionResult {
  sessionId: string;
  qualityScore: number;
  actualDuration: number;
  plannedDurationMinutes: number;
  coveredHeartbeatIntervals: number;
  activeDurationMs: number;
  session: HydratedDocument<IFocusSession>;
  replayed: boolean;
}

function completionResult(session: HydratedDocument<IFocusSession>, replayed: boolean): FocusSessionResult {
  return {
    sessionId: String(session._id),
    qualityScore: session.focusQualityScore,
    actualDuration: session.actualDurationMinutes,
    plannedDurationMinutes: session.plannedDurationMinutes,
    coveredHeartbeatIntervals: session.coveredHeartbeatIntervals ?? 0,
    activeDurationMs: session.activeDurationMs,
    session,
    replayed,
  };
}

export interface FocusTiming {
  activeDurationMs: number;
  lastResumedAt: Date | null;
}

export interface FocusHistoryOptions {
  status?: 'running' | 'paused' | 'completed' | 'abandoned' | 'all';
  mode?: string;
  limit?: number;
  offset?: number;
}

export interface FocusHistoryItem {
  id: string;
  mode: string;
  status: string;
  plannedDurationMinutes: number;
  actualDurationMinutes: number;
  activeDurationMs: number;
  focusQualityScore: number | null;
  startedAt: Date;
  completedAt: Date | null;
  heartbeatCount: number;
  /** Null until completion has decided the XP, which abandoned sessions never reach. */
  xpAwarded: number | null;
  xpReason: string | null;
}

export interface FocusHistoryResult {
  sessions: FocusHistoryItem[];
  total: number;
  limit: number;
  offset: number;
}

export interface FocusSummaryResult {
  totalSessions: number;
  completedSessions: number;
  abandonedSessions: number;
  totalDurationMinutes: number;
  averageQualityScore: number;
  modeBreakdown: Record<string, { sessions: number; totalMinutes: number }>;
  /** Completed sessions of the current calendar day in the user's timezone, whatever `days` is. */
  today: FocusDayTotals;
  currentStreak: number;
}

export interface FocusDayTotals {
  date: string;
  completedSessions: number;
  totalDurationMinutes: number;
}

/** Stale sessions handled per query pass of reapStaleSessions. */
export const REAP_BATCH_SIZE = 500;
/** A running session with no sign of life for this long is considered abandoned. */
export const RUNNING_STALE_MS = 15 * 60 * 1000;
/** A paused session is given far longer, since the user may step away on purpose. */
export const PAUSED_STALE_MS = 12 * 60 * 60 * 1000;

export class FocusSessionConflictError extends Error {
  statusCode = 409;
  code = 'FOCUS_SESSION_ALREADY_OPEN';
  data?: any;
  constructor(existingSession?: any) {
    super('A focus session is already open');
    this.name = 'FocusSessionConflictError';
    this.code = 'FOCUS_SESSION_ALREADY_OPEN';
    this.data = existingSession;
  }
}

export function computeActiveDuration(session: {
  startedAt: Date;
  status?: string;
  pauses?: Array<{ startedAt: Date; endedAt?: Date | null }>;
  now?: Date;
}): { activeSec: number; activeDurationMs: number } {
  const now = session.now ?? new Date();
  const startedAtMs = new Date(session.startedAt).getTime();
  const totalWallClockSec = Math.max(0, Math.floor((now.getTime() - startedAtMs) / 1000));

  let totalPausedSec = 0;
  if (Array.isArray(session.pauses)) {
    for (const pause of session.pauses) {
      const pStart = new Date(pause.startedAt).getTime();
      const pEnd = pause.endedAt ? new Date(pause.endedAt).getTime() : now.getTime();
      if (pEnd > pStart) {
        totalPausedSec += Math.floor((pEnd - pStart) / 1000);
      }
    }
  }

  const activeSec = Math.max(0, totalWallClockSec - totalPausedSec);
  return {
    activeSec,
    activeDurationMs: activeSec * 1000,
  };
}

function isDuplicateKeyError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: number }).code === 11000;
}

function staleFilter(now: Date, runningMs: number, pausedMs: number) {
  const runningCutoff = new Date(now.getTime() - runningMs);
  const pausedCutoff = new Date(now.getTime() - pausedMs);
  // Sessions written before lastHeartbeatAt existed fall back to startedAt.
  const idle = (cutoff: Date) => ({
    $or: [{ lastHeartbeatAt: { $lt: cutoff } }, { lastHeartbeatAt: { $exists: false }, startedAt: { $lt: cutoff } }],
  });
  return {
    $or: [
      { status: 'running', ...idle(runningCutoff) },
      { status: 'paused', ...idle(pausedCutoff) },
    ],
  };
}

export class FocusEngine {
  /**
   * Starts a new focus session and persists it. A user may hold only one live
   * (running or paused) session; the partial unique index enforces that even
   * for simultaneous requests, and a stale one of the user's own is reaped
   * first so an abandoned session never locks them out.
   * Throws FocusSessionConflictError (409) when another session is still live.
   */
  async startSession(
    userId: string,
    modeOrOptions?: string | { mode?: string; plannedDurationMinutes?: number; plannedSec?: number },
    durationMinutes?: number
  ): Promise<{ sessionId: string; startedAt: Date; session?: any }> {
    const userObjId = new Types.ObjectId(userId);
    await this.reapStaleSessions({ userId });

    let mode = 'deep_work';
    let plannedMin = 25;
    let plannedSec = 1500;

    if (typeof modeOrOptions === 'object' && modeOrOptions !== null) {
      mode = modeOrOptions.mode || 'deep_work';
      if (modeOrOptions.plannedSec) {
        plannedSec = modeOrOptions.plannedSec;
        plannedMin = Math.round(plannedSec / 60);
      } else if (modeOrOptions.plannedDurationMinutes) {
        plannedMin = modeOrOptions.plannedDurationMinutes;
        plannedSec = plannedMin * 60;
      }
    } else if (typeof modeOrOptions === 'string') {
      mode = modeOrOptions;
      plannedMin = durationMinutes ?? 25;
      plannedSec = plannedMin * 60;
    }

    const startedAt = new Date();
    try {
      const session = await FocusSession.create({
        userId: userObjId,
        mode,
        status: 'running',
        isOpen: true,
        startedAt,
        lastResumedAt: startedAt,
        lastHeartbeatAt: startedAt,
        activeDurationMs: 0,
        activeSec: 0,
        plannedDurationMinutes: plannedMin,
        plannedSec,
        pauses: [],
      });
      return { sessionId: session._id.toString(), startedAt, session };
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        const active = await FocusSession.findOne({
          userId: userObjId,
          isOpen: true,
        }).lean();
        throw new FocusSessionConflictError(active);
      }
      throw err;
    }
  }

  /**
   * Marks stale running/paused sessions abandoned and clears the matching
   * runtime-state context. Stale sessions are handled in bounded batches with
   * one conditional `updateMany` per batch, so a sweep over N sessions costs
   * about N / batchSize writes instead of N round-trips. The update repeats the
   * staleness filter, so a heartbeat that lands after the scan keeps its
   * session alive, and concurrent or repeated runs are safe.
   * Pass `userId` to limit it to one user (session-start self-healing).
   */
  async reapStaleSessions(
    options: { userId?: string; now?: Date; runningMs?: number; pausedMs?: number; batchSize?: number } = {}
  ): Promise<number> {
    const now = options.now ?? new Date();
    const batchSize = Math.max(1, Math.floor(options.batchSize ?? REAP_BATCH_SIZE));
    const filter = {
      ...(options.userId ? { userId: new Types.ObjectId(options.userId) } : {}),
      ...staleFilter(now, options.runningMs ?? RUNNING_STALE_MS, options.pausedMs ?? PAUSED_STALE_MS),
    };
    let total = 0;
    for (;;) {
      const batch = await FocusSession.find(filter).select('_id').limit(batchSize).lean();
      if (!batch.length) break;
      const ids = batch.map(({ _id }) => _id);
      // Re-check staleness in the update itself: a heartbeat that landed after
      // the scan makes the filter miss and that session survives.
      const { modifiedCount } = await FocusSession.updateMany(
        { _id: { $in: ids }, ...filter },
        { $set: { status: 'abandoned', isOpen: false, completedAt: now, lastResumedAt: null } }
      );
      if (modifiedCount > 0) {
        // Only sessions that really ended up abandoned lose their runtime context.
        const abandoned = await FocusSession.find({ _id: { $in: ids }, status: 'abandoned' }).select('_id').lean();
        await UnifiedRuntimeState.updateMany(
          { 'sessionContext.sessionId': { $in: abandoned.map(({ _id }) => String(_id)) }, 'sessionContext.isActive': true },
          { $set: { 'sessionContext.isActive': false, 'sessionContext.status': 'abandoned', 'sessionContext.lastResumedAt': null } }
        );
        total += modifiedCount;
      }
      // A short batch means the scan is drained; zero modified means nothing is left to flip.
      if (batch.length < batchSize || modifiedCount === 0) break;
    }
    if (total) {
      logger.info('[focus] Reaped stale focus sessions', { count: total, userId: options.userId });
    }
    return total;
  }

  async pauseSession(sessionId: string, userId: string): Promise<FocusTiming | null> {
    const session = await FocusSession.findOne({ _id: new Types.ObjectId(sessionId), userId: new Types.ObjectId(userId) });
    if (!session || (session.status !== 'running' && session.status !== 'active')) return null;
    const now = new Date();
    const pauses = Array.isArray(session.pauses) ? [...session.pauses] : [];
    pauses.push({ startedAt: now, endedAt: null });

    const { activeSec, activeDurationMs } = computeActiveDuration({
      startedAt: session.startedAt,
      status: 'paused',
      pauses,
      now,
    });

    const paused = await FocusSession.findOneAndUpdate(
      { _id: session._id, userId: session.userId, status: session.status },
      { $set: { status: 'paused', pauses, activeSec, activeDurationMs, lastResumedAt: null, lastHeartbeatAt: now } },
      { new: true }
    );
    if (!paused) return null;

    await this.syncRuntimeSessionTransition({
      sessionId: String(paused._id),
      userId,
      status: 'paused',
      isActive: true,
      lastResumedAt: null,
      activeDurationMs,
      lastHeartbeat: now,
    });
    return { activeDurationMs, lastResumedAt: null };
  }

  async resumeSession(sessionId: string, userId: string): Promise<FocusTiming | null> {
    const session = await FocusSession.findOne({ _id: new Types.ObjectId(sessionId), userId: new Types.ObjectId(userId) });
    if (!session || session.status !== 'paused') return null;
    const now = new Date();
    const pauses = Array.isArray(session.pauses) ? [...session.pauses] : [];
    for (const p of pauses) {
      if (!p.endedAt) p.endedAt = now;
    }

    const { activeSec, activeDurationMs } = computeActiveDuration({
      startedAt: session.startedAt,
      status: 'running',
      pauses,
      now,
    });

    const resumed = await FocusSession.findOneAndUpdate(
      { _id: session._id, userId: session.userId, status: 'paused' },
      { $set: { status: 'running', pauses, activeSec, activeDurationMs, lastResumedAt: now, lastHeartbeatAt: now } },
      { new: true }
    );
    if (!resumed) return null;

    const resumedActiveMs = resumed.activeDurationMs ?? 0;
    await this.syncRuntimeSessionTransition({
      sessionId: String(resumed._id),
      userId,
      status: 'running',
      isActive: true,
      lastResumedAt: now,
      activeDurationMs: resumedActiveMs,
      lastHeartbeat: now,
    });
    return { activeDurationMs: resumedActiveMs, lastResumedAt: now };
  }

  /** Reconciles UnifiedRuntimeState, dashboard cache, and SSE subscribers on session lifecycle transitions. */
  private async syncRuntimeSessionTransition(params: {
    sessionId: string;
    userId: string;
    status: 'paused' | 'running' | 'abandoned';
    isActive: boolean;
    lastResumedAt: Date | null;
    activeDurationMs: number;
    lastHeartbeat?: Date;
  }): Promise<void> {
    const setFields: Record<string, unknown> = {
      'sessionContext.isActive': params.isActive,
      'sessionContext.status': params.status,
      'sessionContext.lastResumedAt': params.lastResumedAt,
      'sessionContext.activeDurationMs': params.activeDurationMs,
    };
    if (params.lastHeartbeat) {
      setFields['sessionContext.lastHeartbeat'] = params.lastHeartbeat;
    }

    const runtime = await UnifiedRuntimeState.findOneAndUpdate(
      { 'sessionContext.sessionId': params.sessionId, 'sessionContext.isActive': true },
      { $set: setFields },
      { new: true }
    );

    try {
      const { cacheManager } = await import('../../shared/cache/cacheManager.js');
      await cacheManager.invalidateDashboard(params.userId);
    } catch (err) {
      logger.warn('[focus] Failed to invalidate dashboard cache on session transition', {
        userId: params.userId,
        status: params.status,
        error: err instanceof Error ? err.message : String(err),
      });
    }

    if (runtime) {
      try {
        await eventBus.emitRuntimeStatePatch(params.userId, { sessionContext: runtime.sessionContext });
      } catch (err) {
        logger.warn('[focus] Failed to emit runtime state patch on session transition', {
          userId: params.userId,
          status: params.status,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }
  }

  /**
   * Records a heartbeat to verify active focus.
   */
  async recordHeartbeat(
    sessionId: string,
    userId: string,
    enforceThrottle = false
  ): Promise<{ success: boolean; throttled?: boolean; session?: any; notFound?: boolean }> {
    const session = await FocusSession.findOne({
      _id: new Types.ObjectId(sessionId),
      userId: new Types.ObjectId(userId),
    });
    if (!session) return { success: false, notFound: true };
    if (!session.isOpen) return { success: false, throttled: false, session };

    const now = new Date();
    if (enforceThrottle && session.lastHeartbeatAt) {
      const elapsedMs = now.getTime() - new Date(session.lastHeartbeatAt).getTime();
      if (elapsedMs < 45_000) {
        return { success: false, throttled: true, session };
      }
    }

    const activeMs = { $add: [
      { $ifNull: ['$activeDurationMs', 0] },
      { $max: [0, { $subtract: [now, { $ifNull: ['$lastResumedAt', '$startedAt'] }] }] },
    ] };
    const interval = { $ceil: { $divide: [activeMs, FOCUS_HEARTBEAT_SECONDS * 1000] } };
    const coversNewInterval = { $and: [
      { $eq: ['$status', 'running'] },
      { $gt: [interval, { $ifNull: ['$lastCoveredHeartbeatInterval', 0] }] },
    ] };

    const updated = await FocusSession.findOneAndUpdate(
      { _id: new Types.ObjectId(sessionId), userId: new Types.ObjectId(userId), status: { $in: ['running', 'paused'] } },
      [{ $set: {
        heartbeatCount: { $add: [{ $ifNull: ['$heartbeatCount', 0] }, 1] },
        heartbeatsCount: { $add: [{ $ifNull: ['$heartbeatsCount', 0] }, 1] },
        lastHeartbeatAt: { $max: [now, '$lastHeartbeatAt'] },
        coveredHeartbeatIntervals: { $add: [
          { $ifNull: ['$coveredHeartbeatIntervals', 0] },
          { $cond: [coversNewInterval, 1, 0] },
        ] },
        lastCoveredHeartbeatInterval: { $cond: [
          coversNewInterval, interval, '$lastCoveredHeartbeatInterval',
        ] },
      } }],
      { new: true }
    );

    return { success: true, throttled: false, session: updated };
  }

  /**
   * Abandons an active/paused focus session.
   */
  async abandonSession(sessionId: string, userId: string): Promise<any | null> {
    const session = await FocusSession.findOne({
      _id: new Types.ObjectId(sessionId),
      userId: new Types.ObjectId(userId),
    });
    if (!session || !['running', 'paused', 'active'].includes(session.status)) return null;

    const now = new Date();
    const pauses = Array.isArray(session.pauses) ? [...session.pauses] : [];
    for (const p of pauses) {
      if (!p.endedAt) p.endedAt = now;
    }

    const { activeSec, activeDurationMs } = computeActiveDuration({
      startedAt: session.startedAt,
      status: 'abandoned',
      pauses,
      now,
    });

    const abandoned = await FocusSession.findOneAndUpdate(
      { _id: session._id, userId: session.userId, status: session.status },
      {
        $set: {
          status: 'abandoned',
          isOpen: false,
          completedAt: now,
          pauses,
          activeSec,
          activeDurationMs,
          actualDurationMinutes: Math.round(activeSec / 60),
          lastResumedAt: null,
        },
      },
      { new: true }
    );

    if (abandoned) {
      await this.syncRuntimeSessionTransition({
        sessionId: String(abandoned._id),
        userId,
        status: 'abandoned',
        isActive: false,
        lastResumedAt: null,
        activeDurationMs,
      });
    }

    return abandoned;
  }

  /**
   * Returns current active/open focus session for user.
   */
  async getActiveSession(userId: string): Promise<any | null> {
    const session = await FocusSession.findOne({
      userId: new Types.ObjectId(userId),
      isOpen: true,
    });
    if (!session) return null;

    const { activeSec, activeDurationMs } = computeActiveDuration({
      startedAt: session.startedAt,
      status: session.status,
      pauses: session.pauses,
    });

    const obj = session.toObject ? session.toObject() : session;
    return { ...obj, activeSec, activeDurationMs };
  }

  /**
   * Atomically records completion, reserves XP and writes the domain event.
   * `interactionData` carries the client-submitted keystroke inter-event gaps and keys so the
   * entropy validator can reject scripted/stuck-key activity before any XP is committed.
   */
  async completeSession(
    sessionId: string,
    userId: string,
    interactionData?: { gaps?: number[]; keys?: string[] }
  ): Promise<FocusSessionResult | null> {
    const ownerId = new Types.ObjectId(userId);
    const filter = { _id: sessionId, userId: ownerId };
    const initial = await FocusSession.findOne(filter);
    if (initial?.status === 'completed') return completionResult(initial, true);
    if (!initial || !['running', 'paused', 'active'].includes(initial.status)) return null;

    await ensureUserXp(ownerId);
    const traceContext = getTraceMetadata();
    const { result, runtime } = await runInTransaction(async dbSession => {
      const session = await FocusSession.findOne(filter).session(dbSession);
      if (session?.status === 'completed') return { result: completionResult(session, true), runtime: null };
      if (!session || !['running', 'paused', 'active'].includes(session.status)) return { result: null, runtime: null };
      return this.persistCompletion(session, dbSession, traceContext, interactionData);
    });
    if (runtime) {
      try {
        await eventBus.emitRuntimeStatePatch(userId, { sessionContext: runtime.sessionContext });
      } catch (error) {
        logger.warn('[focus] Runtime patch delivery failed after completion', { userId, error });
      }
    }
    return result;
  }

  private async persistCompletion(
    session: HydratedDocument<IFocusSession>, dbSession: ClientSession, traceContext: Record<string, string>,
    interactionData?: { gaps?: number[]; keys?: string[] },
  ) {
    const completedAt = new Date();
    const pauses = Array.isArray(session.pauses) ? [...session.pauses] : [];
    for (const p of pauses) {
      if (!p.endedAt) p.endedAt = completedAt;
    }

    const activeDurationMs = (session.activeDurationMs ?? 0) + (session.status === 'running'
      ? Math.max(0, completedAt.getTime() - (session.lastResumedAt ?? session.startedAt).getTime()) : 0);
    const activeSec = Math.round(activeDurationMs / 1000);
    const actualDurationMinutes = Math.round(activeDurationMs / 60000);
    
    // Quality Score Heuristics
    // 1. Completion Rate (0-50 pts)
    const completionRate = Math.min(1, actualDurationMinutes / (session.plannedDurationMinutes || 25));
    let score = completionRate * 50;

    // 2. Heartbeat Consistency (0-30 pts)
    // Expected 1 heartbeat every 30s. Buffer allowed.
    const expectedHeartbeats = actualDurationMinutes * 2;
    if (expectedHeartbeats > 0) {
      const heartbeatConsistency = Math.min(1, (session.heartbeatCount || session.heartbeatsCount || 0) / expectedHeartbeats);
      score += heartbeatConsistency * 30;
    } else {
      score += 30; // Short session fallback
    }

    // 3. Deep Work Bonus (0-20 pts)
    if (actualDurationMinutes >= 45) score += 20;
    else if (actualDurationMinutes >= 25) score += 10;

    const qualityScore = Math.min(100, Math.max(0, Math.round(score)));

    const user = await User.findById(session.userId).select('timezone').session(dbSession).lean();

    // Serialize decisions with legacy XP workers that may still settle this day's prior sessions.
    await UserXp.updateOne({ userId: session.userId }, { $inc: { focusReservationVersion: 1 } }, { session: dbSession });

    // Behavioural entropy validation: reject scripted/stuck-key activity before any XP is committed.
    const analysis: KeystrokeAnalysis = analyzeKeystrokeEntropy(interactionData?.gaps ?? [], interactionData?.keys ?? []);
    let decision: ReturnType<typeof decideFocusXp>;
    if (analysis.verdict === 'synthetic_activity_detected') {
      decision = { qualified: false, xpAmount: 0, reason: 'anti_gaming', capApplied: false };
      await appendChainedAuditEvent({
        userId: session.userId,
        eventType: 'anti_gaming_check',
        triggeredBy: 'system',
        details: {
          reason: analysis.reason,
          cv: analysis.cv,
          spectralEntropy: analysis.spectralEntropy,
          repeatRate: analysis.repeatRate,
          samples: analysis.samples,
          sessionId: String(session._id),
        },
        suspicionScoreBefore: null,
        suspicionScoreAfter: null,
      }, dbSession);
      logger.info('[focus] Synthetic activity detected, XP denied', {
        userId: String(session.userId), sessionId: String(session._id), reason: analysis.reason,
      });
    } else {
      const prior = await readFocusXpForDay(session.userId, completedAt, dbSession, resolveTimezone(user?.timezone));
      decision = decideFocusXp({
        plannedSec: session.$isDefault('plannedSec') ? session.plannedDurationMinutes * 60 : session.plannedSec,
        activeSec: computeActiveSec(activeDurationMs),
        coveredHeartbeatIntervals: session.coveredHeartbeatIntervals ?? 0,
      }, prior);
    }
    const completed = await FocusSession.findOneAndUpdate(
      { _id: session._id, userId: session.userId, status: session.status },
      {
        $set: {
          status: 'completed',
          isOpen: false,
          completedAt,
          pauses,
          activeSec,
          actualDurationMinutes,
          activeDurationMs,
          lastResumedAt: null,
          focusQualityScore: qualityScore,
          xp: { amount: decision.xpAmount, reason: decision.reason, capApplied: decision.capApplied },
        },
      },
      { new: true, session: dbSession }
    );
    if (!completed) throw new Error('Focus session disappeared during completion');

    const payload = focusSessionCompletedV1Schema.parse({
      sessionId: String(completed._id),
      plannedDurationMinutes: session.plannedDurationMinutes,
      coveredHeartbeatIntervals: completed.coveredHeartbeatIntervals ?? 0,
      activeDurationMs,
      completedAt: completedAt.toISOString(),
      mode: completed.mode,
      timezone: user?.timezone || 'UTC',
      qualified: decision.qualified,
    });
    await writeOutboxEvent(dbSession, {
      type: 'focus.session.completed', schemaVersion: 1, aggregateType: 'focus_session',
      aggregateId: payload.sessionId, userId: String(session.userId), payload, traceContext,
    });
    const runtime = await UnifiedRuntimeState.findOneAndUpdate(
      { userId: session.userId, 'sessionContext.sessionId': payload.sessionId },
      { $set: {
        'sessionContext.isActive': false, 'sessionContext.status': 'completed',
        'sessionContext.activeDurationMs': activeDurationMs, 'sessionContext.lastResumedAt': null,
        'sessionContext.lastHeartbeat': completedAt,
      } },
      { new: true, session: dbSession },
    );
    return { result: completionResult(completed, false), runtime };
  }

  /**
   * Aborts a focus session (e.g. user manually cancelled early).
   * Delegates to abandonSession so pauses, active durations, runtime state, and cache stay consistent.
   */
  async abortSession(sessionId: string, userId: string): Promise<boolean> {
    const abandoned = await this.abandonSession(sessionId, userId);
    return Boolean(abandoned);
  }

  /**
   * Gets recent focus sessions for the user.
   */
  async getSessionHistory(userId: string, limit = 10) {
    return FocusSession.find({ userId: new Types.ObjectId(userId), status: 'completed' })
      .sort({ startedAt: -1 })
      .limit(limit)
      .lean();
  }

  /**
   * Gets paginated focus session history with optional status and mode filters.
   */
  async getUserFocusHistory(
    userId: string,
    options: FocusHistoryOptions = {}
  ): Promise<FocusHistoryResult> {
    const userObjId = new Types.ObjectId(userId);
    const limit = typeof options.limit === 'number' && Number.isFinite(options.limit)
      ? Math.min(100, Math.max(1, Math.trunc(options.limit)))
      : 20;
    const offset = typeof options.offset === 'number' && Number.isFinite(options.offset)
      ? Math.max(0, Math.trunc(options.offset))
      : 0;

    const query: Record<string, unknown> = {
      userId: userObjId,
    };

    if (options.status && options.status !== 'all') {
      query.status = options.status;
    }

    if (options.mode) {
      query.mode = options.mode;
    }

    const [total, sessions] = await Promise.all([
      FocusSession.countDocuments(query),
      FocusSession.find(query)
        .sort({ startedAt: -1, _id: -1 })
        .skip(offset)
        .limit(limit)
        .lean(),
    ]);

    return {
      sessions: sessions.map((s) => ({
        id: s._id.toString(),
        mode: s.mode,
        status: s.status,
        plannedDurationMinutes: s.plannedDurationMinutes,
        actualDurationMinutes: s.actualDurationMinutes ?? 0,
        activeDurationMs: s.activeDurationMs ?? 0,
        focusQualityScore: s.focusQualityScore ?? null,
        startedAt: s.startedAt,
        completedAt: s.completedAt ?? null,
        heartbeatCount: s.heartbeatCount ?? 0,
        xpAwarded: s.xp?.amount ?? null,
        xpReason: s.xp?.reason ?? null,
      })),
      total,
      limit,
      offset,
    };
  }

  /**
   * Calculates aggregated focus session statistics for the user over the given lookback days.
   */
  async getUserFocusSummary(userId: string, days = 30): Promise<FocusSummaryResult> {
    const userObjId = new Types.ObjectId(userId);
    const safeDays = typeof days === 'number' && Number.isFinite(days) && days >= 0
      ? Math.trunc(days)
      : 30;
    const query: Record<string, unknown> = {
      userId: userObjId,
    };

    if (safeDays > 0) {
      const since = new Date(Date.now() - safeDays * 24 * 60 * 60 * 1000);
      query.startedAt = { $gte: since };
    }

    const [sessions, today, streak] = await Promise.all([
      FocusSession.find(query).lean(),
      this.getFocusDayTotals(userObjId, new Date()),
      getCanonicalStreakData(userId),
    ]);

    let completedSessions = 0;
    let abandonedSessions = 0;
    let totalDurationMinutes = 0;
    let qualityScoreSum = 0;
    let qualityScoreCount = 0;
    const modeBreakdown: Record<string, { sessions: number; totalMinutes: number }> = {};

    for (const session of sessions) {
      const modeKey = session.mode || 'default';
      if (!modeBreakdown[modeKey]) {
        modeBreakdown[modeKey] = { sessions: 0, totalMinutes: 0 };
      }
      modeBreakdown[modeKey].sessions += 1;

      if (session.status === 'completed') {
        completedSessions += 1;
        const duration = session.actualDurationMinutes ?? Math.round((session.activeDurationMs ?? 0) / 60000);
        totalDurationMinutes += duration;
        modeBreakdown[modeKey].totalMinutes += duration;

        if (typeof session.focusQualityScore === 'number') {
          qualityScoreSum += session.focusQualityScore;
          qualityScoreCount += 1;
        }
      } else if (session.status === 'abandoned') {
        abandonedSessions += 1;
      }
    }

    const averageQualityScore = qualityScoreCount > 0 ? Math.round(qualityScoreSum / qualityScoreCount) : 0;

    return {
      totalSessions: sessions.length,
      completedSessions,
      abandonedSessions,
      totalDurationMinutes,
      averageQualityScore,
      modeBreakdown,
      today,
      currentStreak: streak.currentStreak,
    };
  }

  /** A session counts on the local day it was completed. */
  private async getFocusDayTotals(userId: Types.ObjectId, now: Date): Promise<FocusDayTotals> {
    const user = await User.findById(userId).select('timezone').lean();
    const timezone = resolveTimezone(user?.timezone);
    const date = localDateString(now, timezone);
    const { start, end } = localDayBounds(date, timezone);
    const sessions = await FocusSession.find({ userId, status: 'completed', completedAt: { $gte: start, $lt: end } })
      .select('actualDurationMinutes activeDurationMs')
      .lean();
    return {
      date,
      completedSessions: sessions.length,
      totalDurationMinutes: sessions.reduce(
        (total, s) => total + (s.actualDurationMinutes ?? Math.round((s.activeDurationMs ?? 0) / 60000)), 0),
    };
  }
}

export const focusEngine = new FocusEngine();
