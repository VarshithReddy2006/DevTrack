import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { FocusSession, UnifiedRuntimeState, User, UserXp } from '../../../db/models/index.js';
import { OutboxEvent } from '../../../db/models/outboxEvent.model.js';
import { FocusEngine } from '../../../modules/activity/focusEngine.service.js';

vi.mock('../../../shared/sse/index.js', () => ({ eventBus: { emitRuntimeStatePatch: vi.fn() } }));
vi.mock('../../../shared/logger.js', () => ({ logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

const engine = new FocusEngine();
const userId = '000000000000000000000896';

beforeAll(async () => {
  await Promise.all([User.init(), UserXp.init(), FocusSession.init(), OutboxEvent.init(), UnifiedRuntimeState.init()]);
});
beforeEach(async () => {
  await UserXp.create({ userId });
});
afterEach(() => { vi.useRealTimers(); });

async function createUser(timezone: string) {
  await User.create({ _id: userId, clerkId: 'clerk_focus_tz', username: 'focustz', email: 'tz@example.test',
    displayName: 'Focus TZ', timezone });
}

// Completes one fully qualified 25 minute session at the given instant.
async function completeAt(iso: string) {
  const at = new Date(iso).getTime();
  vi.useFakeTimers({ toFake: ['Date'], now: at - 1_500_000 });
  const { sessionId } = await engine.startSession(userId, { mode: 'deep_work', plannedSec: 1500 });
  await FocusSession.updateOne({ _id: sessionId }, { $set: { coveredHeartbeatIntervals: 24 } });
  vi.setSystemTime(at);
  await engine.completeSession(sessionId, userId);
  vi.useRealTimers();
  return (await FocusSession.findById(sessionId).orFail()).xp!;
}

describe('daily focus XP cap follows the user timezone', () => {
  it('Asia/Kolkata: the cap resets at local midnight although the UTC date is unchanged', async () => {
    await createUser('Asia/Kolkata');
    // 21:50 to 23:50 IST on 10 June, then 00:10 IST on 11 June; every one of them is 2025-06-10 in UTC.
    for (const at of ['2025-06-10T16:20:00Z', '2025-06-10T16:50:00Z', '2025-06-10T17:20:00Z', '2025-06-10T18:20:00Z']) {
      expect(await completeAt(at)).toMatchObject({ amount: 50, reason: 'qualified' });
    }
    expect(await completeAt('2025-06-10T18:35:00Z')).toMatchObject({ amount: 50, reason: 'qualified', capApplied: false });
    // The new local day then fills up as usual: 50 already earned, so three more sessions reach the 200 cap.
    for (const at of ['2025-06-10T19:05:00Z', '2025-06-10T19:35:00Z', '2025-06-10T20:05:00Z']) {
      expect(await completeAt(at)).toMatchObject({ amount: 50 });
    }
    expect(await completeAt('2025-06-10T20:35:00Z')).toMatchObject({ amount: 0, reason: 'daily_cap_reached', capApplied: true });
  });

  it('America/Los_Angeles (UTC-8): the cap still holds inside one local evening that crosses UTC midnight', async () => {
    await createUser('America/Los_Angeles');
    // 16:30-23:35 PST on 14 Jan (00:30-07:35 UTC on 15 Jan) share one local day.
    for (const at of ['2025-01-15T00:30:00Z', '2025-01-15T02:00:00Z', '2025-01-15T04:00:00Z', '2025-01-15T06:00:00Z']) {
      expect(await completeAt(at)).toMatchObject({ amount: 50 });
    }
    expect(await completeAt('2025-01-15T07:35:00Z')).toMatchObject({ amount: 0, reason: 'daily_cap_reached' });
    // 00:10 PST on 15 Jan is a new local day.
    expect(await completeAt('2025-01-15T08:10:00Z')).toMatchObject({ amount: 50, reason: 'qualified' });
  });

  it('UTC users are unaffected', async () => {
    await createUser('UTC');
    for (const at of ['2025-06-10T20:00:00Z', '2025-06-10T21:00:00Z', '2025-06-10T22:00:00Z', '2025-06-10T23:00:00Z']) {
      expect(await completeAt(at)).toMatchObject({ amount: 50 });
    }
    expect(await completeAt('2025-06-10T23:40:00Z')).toMatchObject({ amount: 0, reason: 'daily_cap_reached' });
    expect(await completeAt('2025-06-11T00:10:00Z')).toMatchObject({ amount: 50 });
  });
});
