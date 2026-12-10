// backend/src/__tests__/modules/leagues/rolloverSaga.test.ts
// Comprehensive integration and adversarial failure-injection tests for the
// Two-Phase Commit Saga Orchestrator for weekly league cohort rollover.

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Types } from 'mongoose';
import {
  LeagueStanding,
  LeagueRolloverLog,
  ProfileAuditLog,
  UserSettings,
  XpTransaction,
  type LeagueDivision,
} from '../../../db/models/index.js';
import { cohortKey } from '../../../modules/leagues/leagues.constants.js';
import {
  joinCurrentWeek,
  recordXpAward,
} from '../../../modules/leagues/leagues.service.js';
import {
  runWeeklyRollover,
  RolloverSagaOrchestrator,
  type WeekFinalizedPayload,
} from '../../../modules/leagues/rollover.js';
import { eventBus } from '../../../shared/sse/index.js';
import { auditRowsFor, decryptChainedAuditEvent } from '../../../modules/audit/auditLedger.service.js';
import { logger } from '../../../shared/logger.js';
import { leagueSagaRollbacks } from '../../../shared/observability/metrics.js';
import { FakeScoreStore } from './fakeScoreStore.js';

const WEEK = '2026-11-15';
const NEXT = '2026-11-22';
const MID_WEEK = new Date('2026-11-18T12:00:00.000Z');
const ROLLOVER_AT = new Date('2026-11-22T00:00:05.000Z');

let store: FakeScoreStore;
let counter = 0;

beforeEach(async () => {
  store = new FakeScoreStore();
  counter = 0;
  vi.restoreAllMocks();
  await LeagueStanding.deleteMany({});
  await LeagueRolloverLog.deleteMany({});
  await UserSettings.deleteMany({});
  await ProfileAuditLog.deleteMany({});
  await XpTransaction.deleteMany({});
});

async function makeUsers(n: number, participate = true): Promise<string[]> {
  const ids = Array.from({ length: n }, () => new Types.ObjectId());
  await UserSettings.insertMany(ids.map(userId => ({ userId, leagues: { participate } })));
  return ids.map(id => id.toString());
}

async function makeCohort(division: LeagueDivision, cohortId: string, size = 10): Promise<string[]> {
  const ids = await makeUsers(size);
  await LeagueStanding.insertMany(
    ids.map(id => ({
      weekKey: WEEK,
      userId: new Types.ObjectId(id),
      division,
      cohortId,
      status: 'active' as const,
      joinedAt: new Date('2026-11-15T01:00:00Z'),
      points: 0,
      rank: null,
      cohortSize: null,
      outcome: null,
      nextDivision: null,
      finalizedAt: null,
    })),
  );
  for (const [i, id] of ids.entries()) {
    const points = (i + 1) * 10;
    await recordXpAward(
      { userId: id, sourceType: 'dsa_accepted', sourceId: `src-${++counter}`, xpAwarded: points, occurredAt: MID_WEEK },
      store,
      MID_WEEK,
    );
  }
  return ids;
}

const row = (userId: string, weekKey: string) =>
  LeagueStanding.findOne({ weekKey, userId: new Types.ObjectId(userId) }).lean();

describe('RolloverSagaOrchestrator — Adversarial Integration Tests', () => {
  it('happy path: executes multi-cohort rollover with durable checkpoint logging and event emission', async () => {
    const goldIds = await makeCohort('gold', 'c1', 10);
    const silverIds = await makeCohort('silver', 'c1', 10);

    const eventListener = vi.fn();
    eventBus.on('league.rollover_completed', eventListener);

    const result = await runWeeklyRollover(WEEK, { store, now: ROLLOVER_AT });

    expect(result).toMatchObject({
      weekKey: WEEK,
      nextWeekKey: NEXT,
      finalized: 20,
      promoted: 4, // 2 from gold, 2 from silver
      demoted: 4,  // 2 from gold, 2 from silver
      assigned: 20,
      compensatedCohorts: 0,
      stalledRecovered: 0,
    });

    // Checkpoint ledger verification in LeagueRolloverLog
    const logs = await LeagueRolloverLog.find({ weekKey: WEEK }).sort({ division: 1 });
    expect(logs).toHaveLength(2);

    for (const log of logs) {
      expect(log.status).toBe('committed');
      expect(log.currentStep).toBe('seed_next_cohorts');
      expect(log.attempts).toBe(1);
      expect(log.error).toBeNull();
      expect(log.snapshot?.board.length).toBe(10);
      expect(log.snapshot?.standings.length).toBe(10);
    }

    // Verify next-week records exist and Redis was seeded
    const nextWeekRows = await LeagueStanding.find({ weekKey: NEXT });
    expect(nextWeekRows).toHaveLength(20);
    for (const r of nextWeekRows) {
      expect(r.status).toBe('active');
      expect(r.points).toBe(0);
    }

    // Verify lifecycle completion event emission
    expect(eventListener).toHaveBeenCalledTimes(1);
    expect(eventListener).toHaveBeenCalledWith(
      expect.objectContaining({
        weekKey: WEEK,
        upcomingWeekKey: NEXT,
        totalFinalized: 20,
        totalAssigned: 20,
      }),
    );

    eventBus.off('league.rollover_completed', eventListener);
  });

  it('idempotency: re-executing rollover on committed cohorts is a safe no-op without duplicate rows', async () => {
    const ids = await makeCohort('gold', 'c1', 10);

    // Initial run
    const result1 = await runWeeklyRollover(WEEK, { store, now: ROLLOVER_AT });
    expect(result1.finalized).toBe(10);
    expect(result1.assigned).toBe(10);

    // Re-execution
    const result2 = await runWeeklyRollover(WEEK, { store, now: ROLLOVER_AT });
    expect(result2.finalized).toBe(0);
    expect(result2.assigned).toBe(0);
    expect(result2.compensatedCohorts).toBe(0);

    // Verify exactly 10 rows exist for WEEK and 10 rows for NEXT
    const weekCount = await LeagueStanding.countDocuments({ weekKey: WEEK });
    const nextCount = await LeagueStanding.countDocuments({ weekKey: NEXT });
    expect(weekCount).toBe(10);
    expect(nextCount).toBe(10);

    // Checkpoint ledger remains committed with attempts = 1
    const logs = await LeagueRolloverLog.find({ weekKey: WEEK });
    expect(logs).toHaveLength(1);
    expect(logs[0].status).toBe('committed');
  });

  it('mid-saga failure at persist_standings triggers inverse compensation and preserves database consistency', async () => {
    const ids = await makeCohort('silver', 'c1', 10);

    // Spy on LeagueStanding.bulkWrite to simulate database write failure during persist_standings
    const originalBulkWrite = LeagueStanding.bulkWrite.bind(LeagueStanding);
    let failOnce = true;
    vi.spyOn(LeagueStanding, 'bulkWrite').mockImplementation(async (ops: any[], options?: any) => {
      // Check if this bulkWrite is the standings persistence
      if (failOnce && ops?.[0]?.updateOne?.update?.$set?.status === 'finalized') {
        failOnce = false;
        throw new Error('Database disk full / network partition during persist_standings');
      }
      return originalBulkWrite(ops, options);
    });

    const eventListener = vi.fn();
    eventBus.on('league.rollover_completed', eventListener);

    const result = await runWeeklyRollover(WEEK, { store, now: ROLLOVER_AT });

    // Should report compensated failure
    expect(result.compensatedCohorts).toBe(1);
    expect(result.finalized).toBe(0);
    expect(result.assigned).toBe(0);
    expect(result.cohortResults[0]).toMatchObject({
      cohortId: 'c1',
      division: 'silver',
      status: 'compensated',
      error: 'Database disk full / network partition during persist_standings',
    });

    // Inverse compensation: all rows must still be active with 0 finalized
    const activeRows = await LeagueStanding.find({ weekKey: WEEK, status: 'active' });
    expect(activeRows).toHaveLength(10);
    const finalizedRows = await LeagueStanding.find({ weekKey: WEEK, status: 'finalized' });
    expect(finalizedRows).toHaveLength(0);

    // Ledger records compensated state with step and error
    const log = await LeagueRolloverLog.findOne({ weekKey: WEEK, division: 'silver', cohortId: 'c1' });
    expect(log).not.toBeNull();
    expect(log?.status).toBe('compensated');
    expect(log?.currentStep).toBe('persist_standings');
    expect(log?.error?.message).toContain('Database disk full');

    // Lifecycle completion event must NOT be emitted on compensation
    expect(eventListener).not.toHaveBeenCalled();

    // Now restore bulkWrite and retry: should recover cleanly
    vi.restoreAllMocks();

    const retryResult = await runWeeklyRollover(WEEK, { store, now: ROLLOVER_AT });
    expect(retryResult.finalized).toBe(10);
    expect(retryResult.assigned).toBe(10);
    expect(retryResult.compensatedCohorts).toBe(0);

    // Ledger should now be committed
    const recoveredLog = await LeagueRolloverLog.findOne({ weekKey: WEEK, division: 'silver', cohortId: 'c1' });
    expect(recoveredLog?.status).toBe('committed');
    expect(recoveredLog?.attempts).toBe(2);

    eventBus.off('league.rollover_completed', eventListener);
  });

  it('mid-saga failure at seed_next_cohorts rolls back partial next-week records and recovers cleanly on retry', async () => {
    const ids = await makeCohort('gold', 'c1', 10);

    // Simulate Redis failure during next-week seeding
    const originalSeed = store.seed.bind(store);
    let failSeed = true;
    vi.spyOn(store, 'seed').mockImplementation(async (key: string, memberIds: string[]) => {
      if (failSeed && key.startsWith(cohortKey(NEXT, 'gold', 'c1')) || key.includes(NEXT)) {
        failSeed = false;
        throw new Error('Redis connection drop during next-week board seeding');
      }
      return originalSeed(key, memberIds);
    });

    // First attempt: should fail during seedNextWeekCohorts and rollback upcoming standings
    await expect(runWeeklyRollover(WEEK, { store, now: ROLLOVER_AT })).rejects.toThrow(
      'Redis connection drop during next-week board seeding',
    );

    // Standings for current week were finalized cleanly
    const weekFinalized = await LeagueStanding.find({ weekKey: WEEK, status: 'finalized' });
    expect(weekFinalized).toHaveLength(10);

    // But upcoming week standings must be cleanly rolled back (0 rows) to prevent orphan state
    const nextWeekRows = await LeagueStanding.find({ weekKey: NEXT });
    expect(nextWeekRows).toHaveLength(0);

    // Now restore store.seed and re-run (simulating retry worker or scheduled resume)
    vi.restoreAllMocks();

    const recoverResult = await runWeeklyRollover(WEEK, { store, now: ROLLOVER_AT });
    expect(recoverResult.finalized).toBe(0); // already finalized
    expect(recoverResult.assigned).toBe(10); // cleanly assigned on retry

    // Upcoming week now has exactly 10 rows and no duplicates
    const recoveredNextRows = await LeagueStanding.find({ weekKey: NEXT });
    expect(recoveredNextRows).toHaveLength(10);
  });

  it('crash recovery: safely reconciles stalled cohorts left in in_progress status by crashed workers', async () => {
    const ids = await makeCohort('gold', 'c1', 10);

    // Simulate an aborted/crashed worker with an expired lease
    await LeagueRolloverLog.create({
      weekKey: WEEK,
      division: 'gold',
      cohortId: 'c1',
      idempotencyKey: `rollover:${WEEK}:gold:c1`,
      status: 'in_progress',
      currentStep: 'persist_standings',
      attempts: 1,
      startedAt: new Date('2026-11-22T00:00:01.000Z'),
    });

    // Also simulate that 3 of the 10 users were marked 'finalized' by the crashed worker before dying
    await LeagueStanding.updateMany(
      { weekKey: WEEK, userId: { $in: ids.slice(0, 3).map(id => new Types.ObjectId(id)) } },
      { $set: { status: 'finalized', finalizedAt: ROLLOVER_AT } },
    );

    // Run rollover with stalledLeaseTimeoutMs: 0 to force immediate crash recovery
    const result = await runWeeklyRollover(WEEK, { store, now: ROLLOVER_AT, stalledLeaseTimeoutMs: 0 });

    // Should detect stalled cohort, compensate the aborted state, and then process cleanly
    expect(result.stalledRecovered).toBe(1);
    expect(result.finalized).toBe(10);
    expect(result.assigned).toBe(10);

    // Checkpoint ledger is now committed
    const log = await LeagueRolloverLog.findOne({ weekKey: WEEK, division: 'gold', cohortId: 'c1' });
    expect(log?.status).toBe('committed');
  });

  it('concurrency: parallel workers racing on the same cohort execute safely without errors or split-brain', async () => {
    const ids = await makeCohort('diamond', 'c1', 10);

    // Launch two workers simultaneously against the same week and cohort
    const [resultA, resultB] = await Promise.all([
      runWeeklyRollover(WEEK, { store, now: ROLLOVER_AT }),
      runWeeklyRollover(WEEK, { store, now: ROLLOVER_AT }),
    ]);

    // One worker executes and finalizes the cohort; the other skips cleanly
    const totalFinalized = resultA.finalized + resultB.finalized;
    expect(totalFinalized).toBe(10);

    // Exactly 10 rows in WEEK finalized, exactly 10 rows in NEXT created
    const weekCount = await LeagueStanding.countDocuments({ weekKey: WEEK, status: 'finalized' });
    const nextCount = await LeagueStanding.countDocuments({ weekKey: NEXT, status: 'active' });
    expect(weekCount).toBe(10);
    expect(nextCount).toBe(10);

    // Checkpoint ledger committed with exactly 1 entry and no duplicate key errors
    const logs = await LeagueRolloverLog.find({ weekKey: WEEK, division: 'diamond', cohortId: 'c1' });
    expect(logs).toHaveLength(1);
    expect(logs[0].status).toBe('committed');
  });

  it('lease protection: active running worker within lease window is NOT rolled back by concurrent recovery', async () => {
    const ids = await makeCohort('platinum', 'c1', 10);

    // Simulate an actively running worker whose lease has NOT expired (lease window 60s)
    await LeagueRolloverLog.create({
      weekKey: WEEK,
      division: 'platinum',
      cohortId: 'c1',
      idempotencyKey: `rollover:${WEEK}:platinum:c1`,
      status: 'in_progress',
      currentStep: 'snapshot_scores',
      attempts: 1,
      startedAt: new Date(),
    });

    // Run rollover with stalledLeaseTimeoutMs: 60,000 (1 minute)
    const result = await runWeeklyRollover(WEEK, { store, now: ROLLOVER_AT, stalledLeaseTimeoutMs: 60_000 });

    // Active worker must NOT be considered stalled or rolled back
    expect(result.stalledRecovered).toBe(0);

    // Cohort should be skipped by the second worker since active lease is held
    const log = await LeagueRolloverLog.findOne({ weekKey: WEEK, division: 'platinum', cohortId: 'c1' });
    expect(log?.status).toBe('in_progress');
  });

  it('dispatches notifications in bounded concurrent batches and isolates failures', async () => {
    const userIds = await makeCohort('gold', 'c1', 30);
    const failedIds = new Set(userIds.slice(0, 2));
    const notifiedUsers = new Set<string>();
    let activeNotifications = 0;
    let maxActiveNotifications = 0;

    const notifySpy = vi.fn(async (userId: string, _payload: WeekFinalizedPayload) => {
      activeNotifications++;
      maxActiveNotifications = Math.max(maxActiveNotifications, activeNotifications);
      await new Promise(resolve => setTimeout(resolve, 5));
      activeNotifications--;
      if (failedIds.has(userId)) throw new Error('simulated notification failure');
      notifiedUsers.add(userId);
    });

    await runWeeklyRollover(WEEK, { store, now: ROLLOVER_AT, notify: notifySpy });

    expect(notifySpy).toHaveBeenCalledTimes(30);
    expect(maxActiveNotifications).toBe(25);
    expect(notifiedUsers.size).toBe(28);
    expect(await LeagueStanding.countDocuments({ weekKey: WEEK, notifiedAt: ROLLOVER_AT })).toBe(28);
    expect(await LeagueStanding.countDocuments({ weekKey: WEEK, notifiedAt: null })).toBe(2);
    expect((await LeagueRolloverLog.findOne({ weekKey: WEEK, status: 'committed' }))?.notifiedAt).toBeNull();
  });

  it('persists completed notification batches before a later batch is interrupted', async () => {
    await makeCohort('gold', 'c1', 30);
    const originalUpdateMany = LeagueStanding.updateMany.bind(LeagueStanding);
    let notificationWrites = 0;
    vi.spyOn(LeagueStanding, 'updateMany').mockImplementation((filter: any, update: any) => {
      if (update?.$set?.notifiedAt) {
        notificationWrites++;
        if (notificationWrites === 2) throw new Error('simulated interruption');
      }
      return originalUpdateMany(filter, update);
    });

    const firstNotify = vi.fn(async (_userId: string) => {});
    await expect(runWeeklyRollover(WEEK, { store, now: ROLLOVER_AT, notify: firstNotify }))
      .rejects.toThrow('simulated interruption');

    const persisted = await LeagueStanding.find({ weekKey: WEEK, notifiedAt: ROLLOVER_AT }).select('userId').lean();
    const pending = await LeagueStanding.find({ weekKey: WEEK, notifiedAt: null }).select('userId').lean();
    expect(persisted).toHaveLength(25);
    expect(pending).toHaveLength(5);
    expect(firstNotify).toHaveBeenCalledTimes(30);

    vi.restoreAllMocks();
    const retryNotify = vi.fn(async (_userId: string) => {});
    await runWeeklyRollover(WEEK, { store, now: ROLLOVER_AT, notify: retryNotify });

    expect(retryNotify).toHaveBeenCalledTimes(5);
    expect(new Set(retryNotify.mock.calls.map((call: [string]) => call[0]))).toEqual(
      new Set(pending.map((standing: { userId: Types.ObjectId }) => standing.userId.toString())),
    );
    expect(await LeagueStanding.countDocuments({ weekKey: WEEK, notifiedAt: ROLLOVER_AT })).toBe(30);
    expect((await LeagueRolloverLog.findOne({ weekKey: WEEK, status: 'committed' }))?.notifiedAt).toEqual(ROLLOVER_AT);
  });

  it('partial cohort failure preserves unnotified standings across retries and delivers notifications to all members', async () => {
    const goldIds = await makeCohort('gold', 'c1', 10);
    const silverIds = await makeCohort('silver', 'c1', 10);

    const notifiedUsers = new Set<string>();
    const notifySpy = vi.fn(async (userId: string, _payload: WeekFinalizedPayload) => {
      notifiedUsers.add(userId);
    });

    const completedEvents: any[] = [];
    const eventListener = vi.fn((evt: any) => completedEvents.push(evt));
    eventBus.on('league.rollover_completed', eventListener);

    // Fail silver cohort during persist_standings on first run
    const originalBulkWrite = LeagueStanding.bulkWrite.bind(LeagueStanding);
    let failSilver = true;
    vi.spyOn(LeagueStanding, 'bulkWrite').mockImplementation(async (ops: any[], options?: any) => {
      const isSilverFinalize = ops?.some((op: any) =>
        silverIds.some((sid) => op?.updateOne?.filter?.userId?.toString() === sid) &&
        op?.updateOne?.update?.$set?.status === 'finalized'
      );
      if (failSilver && isSilverFinalize) {
        failSilver = false;
        throw new Error('Simulated transient failure on silver cohort');
      }
      return originalBulkWrite(ops, options);
    });

    // Run 1: Gold succeeds, Silver fails -> partial failure, no notifications sent
    const run1 = await runWeeklyRollover(WEEK, { store, now: ROLLOVER_AT, notify: notifySpy });
    expect(run1.compensatedCohorts).toBe(1);
    expect(run1.finalized).toBe(10); // gold finalized
    expect(notifiedUsers.size).toBe(0);
    expect(eventListener).not.toHaveBeenCalled();

    // Restore bulkWrite and run retry
    vi.restoreAllMocks();

    // Run 2 (retry): Silver succeeds.
    // Both Gold (finalized in run 1) and Silver (finalized in run 2) must receive notifications!
    const run2 = await runWeeklyRollover(WEEK, { store, now: ROLLOVER_AT, notify: notifySpy });
    expect(run2.compensatedCohorts).toBe(0);
    expect(run2.finalized).toBe(10); // silver finalized in run 2
    expect(run2.assigned).toBe(20);

    // All 20 members (10 gold + 10 silver) received notifications
    expect(notifiedUsers.size).toBe(20);
    for (const gid of goldIds) {
      expect(notifiedUsers.has(gid)).toBe(true);
    }
    for (const sid of silverIds) {
      expect(notifiedUsers.has(sid)).toBe(true);
    }

    // Lifecycle completion event emitted with totalFinalized = 20
    expect(eventListener).toHaveBeenCalledTimes(1);
    expect(completedEvents[0].totalFinalized).toBe(20);
    expect(completedEvents[0].totalAssigned).toBe(20);

    eventBus.off('league.rollover_completed', eventListener);
  });

  it('detects last-minute sniping burst in pre-rollover ranking, damps XP, and writes ProfileAuditLog', async () => {
    const userIds = await makeUsers(10);
    await LeagueStanding.insertMany(
      userIds.map(id => ({
        weekKey: WEEK,
        userId: new Types.ObjectId(id),
        division: 'gold' as const,
        cohortId: 'c-sniper',
        status: 'active' as const,
        joinedAt: new Date('2026-11-15T01:00:00Z'),
        points: 0,
        rank: null,
        cohortSize: null,
        outcome: null,
        nextDivision: null,
        finalizedAt: null,
      })),
    );

    // Regular users earn points mid-week
    for (let i = 1; i < 10; i++) {
      const uid = userIds[i];
      const pts = (i + 1) * 20;
      await recordXpAward(
        { userId: uid, sourceType: 'dsa_accepted', sourceId: `src-${++counter}`, xpAwarded: pts, occurredAt: MID_WEEK },
        store,
        MID_WEEK,
      );
      await XpTransaction.create({
        userId: new Types.ObjectId(uid),
        sourceType: 'dsa_accepted',
        sourceId: `tx-${counter}`,
        xpAwarded: pts,
        previousTotalXp: 0,
        newTotalXp: pts,
        levelBefore: 1,
        levelAfter: 1,
        metadata: {},
        createdAt: MID_WEEK,
      });
    }

    // Sniper user (userIds[0]) earns 20 XP mid-week and dumps 1000 XP in last 30 minutes before rollover
    const sniperId = userIds[0];
    const sniperStart = new Date('2026-11-21T23:35:00.000Z');
    await recordXpAward(
      { userId: sniperId, sourceType: 'dsa_accepted', sourceId: `src-${++counter}`, xpAwarded: 20, occurredAt: MID_WEEK },
      store,
      MID_WEEK,
    );
    await XpTransaction.create({
      userId: new Types.ObjectId(sniperId),
      sourceType: 'dsa_accepted',
      sourceId: `tx-${counter}`,
      xpAwarded: 20,
      previousTotalXp: 0,
      newTotalXp: 20,
      levelBefore: 1,
      levelAfter: 1,
      metadata: {},
      createdAt: MID_WEEK,
    });

    for (let j = 0; j < 40; j++) {
      const burstTime = new Date(sniperStart.getTime() + j * 1000);
      await recordXpAward(
        { userId: sniperId, sourceType: 'dsa_accepted', sourceId: `src-${++counter}`, xpAwarded: 25, occurredAt: burstTime },
        store,
        burstTime,
      );
      await XpTransaction.create({
        userId: new Types.ObjectId(sniperId),
        sourceType: 'dsa_accepted',
        sourceId: `tx-${counter}`,
        xpAwarded: 25,
        previousTotalXp: 20 + j * 25,
        newTotalXp: 20 + (j + 1) * 25,
        levelBefore: 1,
        levelAfter: 1,
        metadata: {},
        createdAt: burstTime,
      });
    }

    const result = await runWeeklyRollover(WEEK, { store, now: ROLLOVER_AT });
    expect(result.finalized).toBe(10);

    // Sniper should have their XP damped down from 1020
    const sniperStanding = await row(sniperId, WEEK);
    expect(sniperStanding).not.toBeNull();
    expect(sniperStanding!.points).toBeLessThan(1020);
    expect(sniperStanding!.outcome).not.toBe('promoted');

    // ProfileAuditLog should have recorded the sniping detection
    const auditLog = await ProfileAuditLog.findOne({
      ...await auditRowsFor(new Types.ObjectId(sniperId)),
      eventType: 'anti_gaming_check',
    }).lean();
    expect(auditLog).not.toBeNull();
    expect(await decryptChainedAuditEvent(auditLog!, sniperId)).toMatchObject({ reason: 'leaderboard_sniping_detected' });
  });

  it('TOCTOU protection: committed cohort is never reverted to in_progress and partial committed recovery is mutually exclusive', async () => {
    const ids = await makeCohort('gold', 'c1', 10);

    // First rollover commits cleanly
    const first = await runWeeklyRollover(WEEK, { store, now: ROLLOVER_AT });
    expect(first.finalized).toBe(10);

    const logBefore = await LeagueRolloverLog.findOne({ weekKey: WEEK, division: 'gold', cohortId: 'c1' }).lean();
    expect(logBefore?.status).toBe('committed');
    const attemptsBefore = logBefore?.attempts ?? 1;

    // Concurrent re-runs on a committed cohort with 0 active rows must skip without mutating attempts or status
    const [r1, r2] = await Promise.all([
      runWeeklyRollover(WEEK, { store, now: ROLLOVER_AT }),
      runWeeklyRollover(WEEK, { store, now: ROLLOVER_AT }),
    ]);
    expect(r1.finalized).toBe(0);
    expect(r2.finalized).toBe(0);

    const logAfter = await LeagueRolloverLog.findOne({ weekKey: WEEK, division: 'gold', cohortId: 'c1' }).lean();
    expect(logAfter?.status).toBe('committed');
    expect(logAfter?.attempts).toBe(attemptsBefore);

    // Simulate a partial committed state where 2 rows are still active and 2 workers race to recover
    await LeagueStanding.updateMany(
      { weekKey: WEEK, userId: { $in: ids.slice(0, 2).map(id => new Types.ObjectId(id)) } },
      { $set: { status: 'active', finalizedAt: null } },
    );

    const [rec1, rec2] = await Promise.all([
      runWeeklyRollover(WEEK, { store, now: ROLLOVER_AT }),
      runWeeklyRollover(WEEK, { store, now: ROLLOVER_AT }),
    ]);
    // Exactly one worker recovers the partial cohort; the other skips
    expect(rec1.finalized + rec2.finalized).toBe(2);
    const finalLog = await LeagueRolloverLog.findOne({ weekKey: WEEK, division: 'gold', cohortId: 'c1' }).lean();
    expect(finalLog?.status).toBe('committed');
    expect(finalLog?.attempts).toBe(attemptsBefore + 1);
  });

  it('compensation rollback: deletes seeded Redis cohort sorted sets and resets checkpoint logs when seeding fails midway', async () => {
    await makeCohort('gold', 'c1', 10);
    await makeCohort('silver', 'c1', 10);

    const originalSeed = store.seed.bind(store);
    const seededNextKeys: string[] = [];
    let nextCallCount = 0;

    vi.spyOn(store, 'seed').mockImplementation(async (key: string, memberIds: string[]) => {
      if (key.includes(NEXT)) {
        nextCallCount++;
        if (nextCallCount === 1) {
          seededNextKeys.push(key);
          return originalSeed(key, memberIds);
        }
        throw new Error('Redis connection drop on second next-week cohort');
      }
      return originalSeed(key, memberIds);
    });

    await expect(runWeeklyRollover(WEEK, { store, now: ROLLOVER_AT })).rejects.toThrow(
      'Redis connection drop on second next-week cohort',
    );

    expect(seededNextKeys).toHaveLength(1);
    const firstSeededKey = seededNextKeys[0];

    // MongoDB next-week standings must be rolled back
    expect(await LeagueStanding.find({ weekKey: NEXT })).toHaveLength(0);

    // Already-seeded Redis sorted set must also be deleted by inverse compensation
    expect(await store.exists(firstSeededKey)).toBe(false);
    expect(await store.ranked(firstSeededKey, 0, -1)).toEqual([]);

    // Checkpoint logs must be reset from 'seed_next_cohorts' back to 'persist_standings' with error context
    const logs = await LeagueRolloverLog.find({ weekKey: WEEK }).lean();
    expect(logs.length).toBeGreaterThan(0);
    for (const log of logs) {
      expect(log.status).toBe('committed');
      expect(log.currentStep).toBe('persist_standings');
      expect(log.error?.step).toBe('seed_next_cohorts');
      expect(log.error?.message).toContain('Redis connection drop on second next-week cohort');
    }

    // Retry after Redis recovers succeeds cleanly
    vi.restoreAllMocks();
    const retryResult = await runWeeklyRollover(WEEK, { store, now: ROLLOVER_AT });
    expect(retryResult.assigned).toBe(20);
    expect(await store.exists(firstSeededKey)).toBe(true);
    expect(await LeagueStanding.find({ weekKey: NEXT })).toHaveLength(20);
  });

  it('partial cohort promotion rollback: purges partially seeded Redis members, reverts MongoDB promotions, records saga log, and emits alert telemetry on target capacity failure', async () => {
    const goldIds = await makeCohort('gold', 'c1', 10);
    const silverIds = await makeCohort('silver', 'c1', 10);
    const allUserIds = [...goldIds, ...silverIds];

    const rollbackEvents: any[] = [];
    const rollbackListener = vi.fn((evt: any) => rollbackEvents.push(evt));
    eventBus.on('league.saga_rollback', rollbackListener);
    const loggerErrorSpy = vi.spyOn(logger, 'error');
    const metricBefore = await leagueSagaRollbacks.get();
    const initialCount = metricBefore.values.reduce((sum, v) => sum + v.value, 0);

    // Simulate partial Redis seeding on target cohorts and failure on the 3rd cohort/member batch
    // (e.g. target division cohort capacity exhaustion or Redis drop after writing first 2 members)
    const originalSeed = store.seed.bind(store);
    let nextSeedCalls = 0;
    const partiallySeededKeys: string[] = [];

    vi.spyOn(store, 'seed').mockImplementation(async (key: string, memberIds: string[]) => {
      if (key.includes(NEXT)) {
        nextSeedCalls++;
        partiallySeededKeys.push(key);
        if (nextSeedCalls < 3) {
          return originalSeed(key, memberIds);
        }
        // Partially seed the first 2 members on the 3rd cohort before failing on member #3
        await originalSeed(key, memberIds.slice(0, 2));
        throw new Error('Target division cohort capacity reached during Redis seeding at member #3');
      }
      return originalSeed(key, memberIds);
    });

    await expect(runWeeklyRollover(WEEK, { store, now: ROLLOVER_AT })).rejects.toThrow(
      'Target division cohort capacity reached during Redis seeding at member #3',
    );

    // 1. All promoted/relegated next-week MongoDB documents must be rolled back (no split-brain)
    expect(await LeagueStanding.find({ weekKey: NEXT })).toHaveLength(0);

    // 2. All Redis keys (including the partially seeded 3rd cohort key) must be completely purged
    expect(partiallySeededKeys.length).toBeGreaterThanOrEqual(3);
    for (const key of partiallySeededKeys) {
      expect(await store.exists(key)).toBe(false);
      expect(await store.ranked(key, 0, -1)).toEqual([]);
    }

    // 3. Saga log records exact modified user IDs, prior states, placement audit, and rollback record
    const logs = await LeagueRolloverLog.find({ weekKey: WEEK }).lean();
    expect(logs).toHaveLength(2);
    const loggedNextWeekUsers = new Set<string>();
    const loggedPriorUsers = new Set<string>();
    for (const log of logs) {
      expect(log.status).toBe('committed');
      expect(log.currentStep).toBe('persist_standings');
      expect(log.snapshot?.previousStandings).toHaveLength(10);
      for (const prev of log.snapshot?.previousStandings ?? []) {
        loggedPriorUsers.add(prev.userId);
        expect(prev.division).toBe(log.division);
        expect(prev.cohortId).toBe(log.cohortId);
        expect(prev.status).toBe('active');
      }
      for (const placement of log.snapshot?.nextWeekPlacements ?? []) {
        loggedNextWeekUsers.add(placement.userId);
        expect(placement.existedPrior).toBe(false);
      }
      expect(log.lastRollback?.phase).toBe('next_week_seeding');
      expect(log.lastRollback?.step).toBe('seed_next_cohorts');
      expect(log.lastRollback?.affectedUserIds).toHaveLength(20);
      expect(log.lastRollback?.purgedRedisKeys).toEqual(expect.arrayContaining(partiallySeededKeys));
    }
    expect(loggedPriorUsers.size).toBe(20);
    expect(loggedNextWeekUsers.size).toBe(20);
    for (const uid of allUserIds) {
      expect(loggedPriorUsers.has(uid)).toBe(true);
      expect(loggedNextWeekUsers.has(uid)).toBe(true);
    }

    // 4. Structured error log and alert telemetry must be emitted
    expect(loggerErrorSpy).toHaveBeenCalledWith(
      '[saga] League rollover saga rollback executed',
      expect.objectContaining({
        event: 'league_saga_rollback',
        phase: 'next_week_seeding',
        weekKey: WEEK,
        upcomingWeekKey: NEXT,
        step: 'seed_next_cohorts',
        affectedUsers: 20,
      }),
    );
    expect(rollbackListener).toHaveBeenCalledTimes(1);
    expect(rollbackEvents[0]).toMatchObject({
      phase: 'next_week_seeding',
      weekKey: WEEK,
      upcomingWeekKey: NEXT,
      step: 'seed_next_cohorts',
      affectedUsers: 20,
    });
    const metricAfter = await leagueSagaRollbacks.get();
    const afterCount = metricAfter.values.reduce((sum, v) => sum + v.value, 0);
    expect(afterCount).toBe(initialCount + 1);

    eventBus.off('league.saga_rollback', rollbackListener);

    // 5. Re-running rollover after fixing Redis succeeds idempotently
    vi.restoreAllMocks();
    const retryResult = await runWeeklyRollover(WEEK, { store, now: ROLLOVER_AT });
    expect(retryResult.finalized).toBe(0);
    expect(retryResult.assigned).toBe(20);
    expect(await LeagueStanding.find({ weekKey: NEXT })).toHaveLength(20);
    for (const key of partiallySeededKeys) {
      expect(await store.exists(key)).toBe(true);
    }
  });

  it('preserves pre-existing next-week early-joiner standings and Redis scores when seeding rollback occurs', async () => {
    const goldIds = await makeCohort('gold', 'c1', 10);
    const [earlyJoiner] = await makeUsers(1);

    // Early joiner joins NEXT week in gold:c1 and earns 50 points before rollover runs
    const nextMid = new Date('2026-11-22T00:00:01.000Z');
    await LeagueStanding.create({
      weekKey: NEXT,
      userId: new Types.ObjectId(earlyJoiner),
      division: 'gold',
      cohortId: 'c1',
      status: 'active',
      joinedAt: nextMid,
      points: 0,
    });
    const preExistingKey = cohortKey(NEXT, 'gold', 'c1');
    await store.seed(preExistingKey, [earlyJoiner]);
    await store.incrementOnce(preExistingKey, earlyJoiner, 50, {
      setKey: `league:${NEXT}:applied`,
      id: `${earlyJoiner}|dsa|early`,
    });

    // Fail Redis seeding on the 2nd NEXT cohort (e.g., platinum:c1)
    const originalSeed = store.seed.bind(store);
    let nextSeedCalls = 0;
    vi.spyOn(store, 'seed').mockImplementation(async (key: string, memberIds: string[]) => {
      if (key.includes(NEXT)) {
        nextSeedCalls++;
        if (nextSeedCalls === 2) {
          throw new Error('Simulated Redis outage on second cohort');
        }
      }
      return originalSeed(key, memberIds);
    });

    await expect(runWeeklyRollover(WEEK, { store, now: ROLLOVER_AT })).rejects.toThrow(
      'Simulated Redis outage on second cohort',
    );

    // Rolled-back users from WEEK must be removed from NEXT, but earlyJoiner remains intact
    const remainingNext = await LeagueStanding.find({ weekKey: NEXT }).lean();
    expect(remainingNext).toHaveLength(1);
    expect(remainingNext[0].userId.toString()).toBe(earlyJoiner);

    // Pre-existing Redis sorted set must keep earlyJoiner with score 50, while rolled-back members are removed
    expect(await store.exists(preExistingKey)).toBe(true);
    expect(store.score(preExistingKey, earlyJoiner)).toBe(50);
    for (const gid of goldIds) {
      expect(store.score(preExistingKey, gid)).toBeUndefined();
    }

    vi.restoreAllMocks();
    const retryResult = await runWeeklyRollover(WEEK, { store, now: ROLLOVER_AT });
    expect(retryResult.assigned).toBe(10);
    expect(await LeagueStanding.find({ weekKey: NEXT })).toHaveLength(11);
    expect(store.score(preExistingKey, earlyJoiner)).toBe(50);
  });

  it('crash recovery restores original division and cohortId from persisted saga log previousStandings and emits telemetry', async () => {
    const ids = await makeCohort('gold', 'c1', 10);

    const rollbackListener = vi.fn();
    eventBus.on('league.saga_rollback', rollbackListener);

    // Simulate a crashed worker that persisted previousStandings in LeagueRolloverLog,
    // partially mutated user[0]'s division/cohortId/status, and died before committing
    await LeagueRolloverLog.create({
      weekKey: WEEK,
      division: 'gold',
      cohortId: 'c1',
      idempotencyKey: `rollover:${WEEK}:gold:c1`,
      status: 'in_progress',
      currentStep: 'persist_standings',
      attempts: 1,
      startedAt: new Date('2026-11-22T00:00:01.000Z'),
      snapshot: {
        board: [],
        standings: ids.map((id, i) => ({ userId: id, points: (i + 1) * 10 })),
        previousStandings: ids.map(id => ({
          userId: id,
          division: 'gold' as const,
          cohortId: 'c1',
          status: 'active' as const,
          points: 0,
          rank: null,
          cohortSize: null,
          outcome: null,
          nextDivision: null,
          finalizedAt: null,
          notifiedAt: null,
        })),
      },
    });

    await LeagueStanding.updateOne(
      { weekKey: WEEK, userId: new Types.ObjectId(ids[0]) },
      { $set: { division: 'platinum', cohortId: 'c99', status: 'finalized', finalizedAt: ROLLOVER_AT } },
    );

    const result = await runWeeklyRollover(WEEK, { store, now: ROLLOVER_AT, stalledLeaseTimeoutMs: 0 });
    expect(result.stalledRecovered).toBe(1);
    expect(result.finalized).toBe(10);
    expect(result.assigned).toBe(10);

    // Rollback telemetry emitted during stalled crash recovery
    expect(rollbackListener).toHaveBeenCalledWith(
      expect.objectContaining({
        phase: 'cohort_finalization',
        weekKey: WEEK,
        division: 'gold',
        cohortId: 'c1',
      }),
    );

    // user[0] was restored to original division 'gold' and cohortId 'c1' before re-finalization
    const restored = await row(ids[0], WEEK);
    expect(restored?.division).toBe('gold');
    expect(restored?.cohortId).toBe('c1');
    expect(restored?.status).toBe('finalized');

    eventBus.off('league.saga_rollback', rollbackListener);
  });
});
