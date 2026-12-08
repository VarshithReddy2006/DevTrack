import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { Types } from 'mongoose';
import { FocusSession, UnifiedRuntimeState } from '../../../db/models/index.js';
import { FocusEngine, REAP_BATCH_SIZE } from '../../../modules/activity/focusEngine.service.js';

vi.mock('../../../shared/sse/index.js', () => ({ eventBus: { emitRuntimeStatePatch: vi.fn() } }));
vi.mock('../../../shared/logger.js', () => ({ logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

const engine = new FocusEngine();
const minutes = (n: number) => n * 60_000;

beforeAll(async () => {
  await FocusSession.init();
});

afterEach(async () => {
  vi.restoreAllMocks();
  await Promise.all([FocusSession.deleteMany({}), UnifiedRuntimeState.deleteMany({})]);
});

function staleDoc(over: Record<string, unknown> = {}) {
  const startedAt = new Date(Date.now() - minutes(120));
  return {
    // Distinct users: the partial unique index allows one live session per user.
    userId: new Types.ObjectId(),
    mode: 'deep_work',
    status: 'running',
    isOpen: true,
    startedAt,
    lastResumedAt: startedAt,
    lastHeartbeatAt: startedAt,
    plannedDurationMinutes: 25,
    ...over,
  };
}

describe('reapStaleSessions batching', () => {
  it('reaps in bounded batches with updateMany instead of one findOneAndUpdate per session', async () => {
    await FocusSession.insertMany(Array.from({ length: 7 }, () => staleDoc()));
    const perSession = vi.spyOn(FocusSession, 'findOneAndUpdate');
    const bulk = vi.spyOn(FocusSession, 'updateMany');

    const reaped = await engine.reapStaleSessions({ batchSize: 3 });

    expect(reaped).toBe(7);
    expect(perSession).not.toHaveBeenCalled();
    // 3 + 3 + 1 sessions: three batches, one bulk update each.
    expect(bulk).toHaveBeenCalledTimes(3);
    expect(await FocusSession.countDocuments({ status: 'abandoned', isOpen: false })).toBe(7);
    expect(await FocusSession.countDocuments({ status: 'running' })).toBe(0);
  });

  it('keeps a default batch size of 500 and handles a full sweep larger than one batch', async () => {
    expect(REAP_BATCH_SIZE).toBe(500);
    const total = 12;
    await FocusSession.insertMany(Array.from({ length: total }, () => staleDoc()));
    const bulk = vi.spyOn(FocusSession, 'updateMany');

    expect(await engine.reapStaleSessions({ batchSize: 5 })).toBe(total);
    expect(bulk).toHaveBeenCalledTimes(3);
    expect(await engine.reapStaleSessions({ batchSize: 5 })).toBe(0);
  });

  it('reaps exactly batchSize-multiples without looping forever', async () => {
    await FocusSession.insertMany(Array.from({ length: 6 }, () => staleDoc()));
    expect(await engine.reapStaleSessions({ batchSize: 3 })).toBe(6);
    expect(await FocusSession.countDocuments({ status: 'abandoned' })).toBe(6);
  });

  it('does not overwrite a session whose heartbeat lands after the scan', async () => {
    const docs = await FocusSession.insertMany(Array.from({ length: 4 }, () => staleDoc()));
    const survivor = docs[1];
    const ctx = (id: Types.ObjectId) => ({ isActive: true, sessionId: id.toString(), status: 'running', duration: 25, mode: 'deep_work' });
    for (const d of docs) await UnifiedRuntimeState.create({ userId: d.userId, sessionContext: ctx(d._id) });

    // Simulate a heartbeat arriving between the scan and the bulk update.
    const realUpdateMany = FocusSession.updateMany.bind(FocusSession);
    let heartbeatSent = false;
    vi.spyOn(FocusSession, 'updateMany').mockImplementation(((...args: Parameters<typeof realUpdateMany>) => {
      const run = async () => {
        if (!heartbeatSent) {
          heartbeatSent = true;
          await FocusSession.collection.updateOne({ _id: survivor._id }, { $set: { lastHeartbeatAt: new Date() } });
        }
        return realUpdateMany(...args);
      };
      return run() as unknown as ReturnType<typeof realUpdateMany>;
    }) as typeof FocusSession.updateMany);

    const reaped = await engine.reapStaleSessions({ batchSize: 10 });

    expect(reaped).toBe(3);
    const kept = await FocusSession.findById(survivor._id);
    expect(kept).toMatchObject({ status: 'running', isOpen: true });
    expect((await UnifiedRuntimeState.findOne({ userId: survivor.userId }))!.sessionContext)
      .toMatchObject({ isActive: true, status: 'running' });
    for (const d of docs.filter((x) => x._id !== survivor._id)) {
      expect((await FocusSession.findById(d._id))!.status).toBe('abandoned');
      expect((await UnifiedRuntimeState.findOne({ userId: d.userId }))!.sessionContext)
        .toMatchObject({ isActive: false, status: 'abandoned' });
    }
  });

  it('limits a per-user reap to that user and keeps its paused window', async () => {
    const userId = new Types.ObjectId();
    const mine = (await FocusSession.create(staleDoc({ userId })))._id;
    const other = (await FocusSession.create(staleDoc()))._id;
    const pausedRecently = (await FocusSession.create(staleDoc({
      status: 'paused', lastHeartbeatAt: new Date(Date.now() - minutes(120)),
    })))._id;

    expect(await engine.reapStaleSessions({ userId: userId.toHexString() })).toBe(1);
    expect((await FocusSession.findById(mine))!.status).toBe('abandoned');
    expect((await FocusSession.findById(other))!.status).toBe('running');
    expect((await FocusSession.findById(pausedRecently))!.status).toBe('paused');
  });
});
