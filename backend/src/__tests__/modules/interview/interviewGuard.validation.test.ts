import { describe, expect, it, vi } from 'vitest';
import { InterviewGuardError, InterviewGuardService } from '../../../modules/interview/interviewGuard.service.js';

function makeSessionModel(currentDoc: Record<string, unknown> | null) {
  const leanFn = vi.fn().mockResolvedValue(null);
  const sessionFn = vi.fn(() => ({ lean: vi.fn().mockResolvedValue(currentDoc) }));
  return {
    schema: { path: () => ({}) },
    db: {
      transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) => cb({})),
    },
    updateOne: vi.fn().mockResolvedValue({ modifiedCount: 0 }),
    findOneAndUpdate: vi.fn(() => ({ lean: leanFn })),
    findOne: vi.fn(() => ({ session: sessionFn })),
  };
}

describe('InterviewGuardService (#1032)', () => {
  const sessionId = '507f1f77bcf86cd799439011';

  it('validates sessionId and clock in reconcile()', async () => {
    const model = makeSessionModel(null);
    const guard = new InterviewGuardService(model as any, {
      evaluateCompleted: vi.fn().mockResolvedValue(undefined),
      now: () => new Date('invalid'),
    });

    await expect(guard.reconcile('bad-id')).rejects.toMatchObject({
      code: 'invalid_session_id',
      statusCode: 400,
    });
    await expect(guard.reconcile(sessionId)).rejects.toMatchObject({
      code: 'invalid_clock',
      statusCode: 500,
    });
  });

  it('coerces ISO string startedAt safely in acceptTurn() without throwing TypeError', async () => {
    const now = new Date('2026-01-10T12:00:00Z');
    const timedOutStart = new Date(now.getTime() - 60 * 60 * 1000).toISOString();
    const model = makeSessionModel({
      status: 'in_progress',
      startedAt: timedOutStart,
      turnsCount: 0,
      maxTurns: 5,
      stateVersion: 1,
    });
    const guard = new InterviewGuardService(model as any, {
      evaluateCompleted: vi.fn().mockResolvedValue(undefined),
      now: () => now,
    });

    await expect(
      guard.acceptTurn({ sessionId, userId: 'u1', stateVersion: 1 }, vi.fn()),
    ).rejects.toThrow(InterviewGuardError);
  });
});
