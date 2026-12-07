import mongoose, { Types, type ClientSession } from 'mongoose';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { FocusSession, XpTransaction } from '../../../db/models/index.js';
import { readFocusXpForDay } from '../../../modules/xp/focusXpLedger.js';
import { decideFocusXp } from '../../../modules/activity/focusXpDecision.js';

const userId = new Types.ObjectId('000000000000000000000896');
let session: ClientSession;

beforeAll(async () => { await Promise.all([FocusSession.init(), XpTransaction.init()]); });
beforeEach(async () => { session = await mongoose.startSession(); });
afterEach(async () => { await session.endSession(); });

async function seedSession(completedAt: string, amount = 50) {
  const at = new Date(completedAt);
  await FocusSession.create({
    userId, status: 'completed', isOpen: false, startedAt: new Date(at.getTime() - 25 * 60_000),
    completedAt: at, plannedDurationMinutes: 25, xp: { amount, reason: 'qualified', capApplied: false },
  });
}

async function priorXp(completedAt: string, timezone?: string) {
  const rows = await readFocusXpForDay(userId, new Date(completedAt), session, timezone);
  return rows.reduce((sum, row) => sum + row.xpAwarded, 0);
}

const focusInput = { plannedSec: 1500, activeSec: 1500, coveredHeartbeatIntervals: 25 };

describe('readFocusXpForDay uses the user local calendar day', () => {
  it('Asia/Kolkata (UTC+5:30): four evening sessions do not use up the cap after local midnight', async () => {
    // 21:50-23:50 IST on 10 June, and 00:10 IST on 11 June. All five share the UTC date 2025-06-10.
    for (const at of ['2025-06-10T16:20:00Z', '2025-06-10T16:50:00Z', '2025-06-10T17:20:00Z', '2025-06-10T18:20:00Z']) {
      await seedSession(at);
    }
    const afterMidnight = '2025-06-10T18:40:00Z';
    expect(await priorXp(afterMidnight, 'Asia/Kolkata')).toBe(0);
    expect(decideFocusXp(focusInput, await readFocusXpForDay(userId, new Date(afterMidnight), session, 'Asia/Kolkata')))
      .toMatchObject({ xpAmount: 50, reason: 'qualified', capApplied: false });
    // Still inside the same local day, the four sessions count and the cap is reached.
    expect(await priorXp('2025-06-10T18:25:00Z', 'Asia/Kolkata')).toBe(200);
    expect(decideFocusXp(focusInput, await readFocusXpForDay(userId, new Date('2025-06-10T18:25:00Z'), session, 'Asia/Kolkata')))
      .toMatchObject({ xpAmount: 0, reason: 'daily_cap_reached' });
  });

  it('Asia/Kolkata: sessions after local midnight but before UTC midnight belong to the new local day', async () => {
    await seedSession('2025-06-10T18:40:00Z');
    await seedSession('2025-06-10T19:40:00Z');
    expect(await priorXp('2025-06-10T20:00:00Z', 'Asia/Kolkata')).toBe(100);
    expect(await priorXp('2025-06-10T18:00:00Z', 'Asia/Kolkata')).toBe(0);
  });

  it('Asia/Kolkata: the day ends at 18:30 UTC, not at UTC midnight', async () => {
    await seedSession('2025-06-10T18:29:00Z');
    await seedSession('2025-06-10T18:31:00Z');
    expect(await priorXp('2025-06-10T10:00:00Z', 'Asia/Kolkata')).toBe(50);
    expect(await priorXp('2025-06-11T10:00:00Z', 'Asia/Kolkata')).toBe(50);
  });

  it('America/Los_Angeles (UTC-8): evening sessions on the previous local day are separate from the next local day', async () => {
    // January: PST. 19:30 and 23:30 PST on 14 Jan fall on the UTC date 15 Jan, as does 00:10 PST on 15 Jan.
    await seedSession('2025-01-15T03:30:00Z');
    await seedSession('2025-01-15T07:30:00Z');
    expect(await priorXp('2025-01-15T08:10:00Z', 'America/Los_Angeles')).toBe(0);
    expect(await priorXp('2025-01-15T07:45:00Z', 'America/Los_Angeles')).toBe(100);
    // With the UTC window the late-evening sessions wrongly count against 15 Jan.
    expect(await priorXp('2025-01-15T08:10:00Z', 'UTC')).toBe(100);
  });

  it('America/Los_Angeles: the local day started at 08:00 UTC, so earlier UTC-day sessions are excluded', async () => {
    await seedSession('2025-01-15T07:59:00Z'); // 14 Jan 23:59 PST
    await seedSession('2025-01-16T07:59:00Z'); // 15 Jan 23:59 PST
    expect(await priorXp('2025-01-15T20:00:00Z', 'America/Los_Angeles')).toBe(50);
    expect(await priorXp('2025-01-15T01:00:00Z', 'America/Los_Angeles')).toBe(50);
    // The UTC window would put both sessions on different UTC days than their local days.
    expect(await priorXp('2025-01-15T20:00:00Z', 'UTC')).toBe(50);
  });

  it('spring-forward day (23 hours) in America/New_York', async () => {
    // 9 Mar 2025: 05:00Z (00:00 EST) to 04:00Z on 10 Mar (00:00 EDT).
    await seedSession('2025-03-09T04:59:00Z'); // 8 Mar 23:59 EST
    await seedSession('2025-03-09T05:00:00Z'); // 9 Mar 00:00 EST
    await seedSession('2025-03-10T03:59:00Z'); // 9 Mar 23:59 EDT
    await seedSession('2025-03-10T04:00:00Z'); // 10 Mar 00:00 EDT
    expect(await priorXp('2025-03-09T12:00:00Z', 'America/New_York')).toBe(100);
    expect(await priorXp('2025-03-08T12:00:00Z', 'America/New_York')).toBe(50);
    expect(await priorXp('2025-03-10T12:00:00Z', 'America/New_York')).toBe(50);
  });

  it('fall-back day (25 hours) in America/New_York', async () => {
    // 2 Nov 2025: 04:00Z (00:00 EDT) to 05:00Z on 3 Nov (00:00 EST).
    await seedSession('2025-11-02T03:59:00Z'); // 1 Nov 23:59 EDT
    await seedSession('2025-11-02T04:00:00Z'); // 2 Nov 00:00 EDT
    await seedSession('2025-11-03T04:30:00Z'); // 2 Nov 23:30 EST, after a fixed 24 h window would end
    await seedSession('2025-11-03T05:00:00Z'); // 3 Nov 00:00 EST
    expect(await priorXp('2025-11-02T12:00:00Z', 'America/New_York')).toBe(100);
    expect(await priorXp('2025-11-03T12:00:00Z', 'America/New_York')).toBe(50);
  });

  it('keeps UTC behaviour when no timezone, an invalid timezone or UTC is given', async () => {
    await seedSession('2025-06-10T18:40:00Z');
    await seedSession('2025-06-11T00:10:00Z');
    expect(await priorXp('2025-06-10T20:00:00Z')).toBe(50);
    expect(await priorXp('2025-06-10T20:00:00Z', 'UTC')).toBe(50);
    expect(await priorXp('2025-06-10T20:00:00Z', 'Not/AZone')).toBe(50);
  });

  it('matches legacy ledger rows by the local completion day', async () => {
    await XpTransaction.create({
      userId, sourceType: 'focus_session', sourceId: `focus_${new Types.ObjectId()}`, xpAwarded: 50,
      previousTotalXp: 0, newTotalXp: 50, levelBefore: 1, levelAfter: 1, metadata: { focusCompletionDay: '2025-06-11' },
    });
    expect(await priorXp('2025-06-10T18:40:00Z', 'Asia/Kolkata')).toBe(50);
    expect(await priorXp('2025-06-10T18:20:00Z', 'Asia/Kolkata')).toBe(0);
  });
});
