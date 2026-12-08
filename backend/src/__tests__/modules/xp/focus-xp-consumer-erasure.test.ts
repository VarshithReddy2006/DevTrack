import { Types } from 'mongoose';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { FocusSession, User, UserXp, XpTransaction } from '../../../db/models/index.js';
import { focusXpConsumer } from '../../../modules/xp/consumers/focusSessionCompleted.consumer.js';
import * as processor from '../../../modules/xp/processor.js';

vi.mock('../../../shared/sse/index.js', () => ({ eventBus: { emitXpUpdated: vi.fn(), emitLevelUp: vi.fn() } }));
vi.mock('../../../modules/missions/missionProgress.service.js', () => ({ updateMissionProgress: vi.fn().mockResolvedValue(undefined) }));
vi.mock('../../../shared/cache/cacheManager.js', () => ({
  cacheManager: { invalidateDashboard: vi.fn().mockResolvedValue(undefined), invalidateAllUserCache: vi.fn().mockResolvedValue(undefined) },
}));
vi.mock('../../../modules/runtime-state/unifiedRuntimeState.service.js', () => ({
  unifiedRuntimeStateService: { updateFromEvent: vi.fn().mockResolvedValue(undefined) },
}));
vi.mock('../../../modules/leagues/workers/leagueScore.worker.js', () => ({ enqueueLeagueScore: vi.fn().mockResolvedValue(undefined) }));

let counter = 0;
beforeAll(async () => { await Promise.all([UserXp.init(), XpTransaction.init(), FocusSession.init()]); });
afterEach(() => { vi.restoreAllMocks(); });

async function seed() {
  const user = await User.create({ clerkId: `focus-erase-${counter++}`, username: `focus-erase-${counter}`, email: `focus-erase-${counter}@example.test`, displayName: 'Focus' });
  const completedAt = new Date();
  const focus = await FocusSession.create({
    userId: user._id, status: 'completed', isOpen: false, startedAt: new Date(completedAt.getTime() - 25 * 60_000),
    completedAt, plannedDurationMinutes: 25, xp: { amount: 50, reason: 'qualified', capApplied: false },
  });
  return { user, focus };
}

const run = (userId: string, sessionId: string) =>
  focusXpConsumer.handle({ userId, payload: { sessionId } } as Parameters<typeof focusXpConsumer.handle>[0]);

const xpRows = (userId: string) => Promise.all([
  UserXp.countDocuments({ userId: new Types.ObjectId(userId) }),
  XpTransaction.countDocuments({ userId: new Types.ObjectId(userId) }),
]);

describe('focusXpConsumer after account erasure', () => {
  it('still awards XP for a user who exists', async () => {
    const { user, focus } = await seed();
    await run(String(user._id), String(focus._id));
    expect(await xpRows(String(user._id))).toEqual([1, 1]);
    expect(await XpTransaction.findOne({ userId: user._id })).toMatchObject({ sourceType: 'focus_session', xpAwarded: 50 });
  });

  it('is a no-op when the user was erased before the queued event ran', async () => {
    const { user, focus } = await seed();
    await User.deleteOne({ _id: user._id });
    const award = vi.spyOn(processor, 'processFocusSessionXp');

    await expect(run(String(user._id), String(focus._id))).resolves.toBeUndefined();

    expect(award).not.toHaveBeenCalled();
    expect(await xpRows(String(user._id))).toEqual([0, 0]);
  });

  it('does not recreate a UserXp aggregate on a replayed event after erasure, even when the session row is gone too', async () => {
    const { user, focus } = await seed();
    await run(String(user._id), String(focus._id));
    await Promise.all([User.deleteOne({ _id: user._id }), UserXp.deleteMany({ userId: user._id }), XpTransaction.deleteMany({ userId: user._id }), FocusSession.deleteMany({ userId: user._id })]);

    await run(String(user._id), String(focus._id));
    await run(String(user._id), String(focus._id));

    expect(await xpRows(String(user._id))).toEqual([0, 0]);
  });

  it('exits cleanly for a user id that is not an ObjectId', async () => {
    const award = vi.spyOn(processor, 'processFocusSessionXp');
    await expect(run('not-an-object-id', String(new Types.ObjectId()))).resolves.toBeUndefined();
    await expect(run('', String(new Types.ObjectId()))).resolves.toBeUndefined();
    expect(award).not.toHaveBeenCalled();
  });
});
