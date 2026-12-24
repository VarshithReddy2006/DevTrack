import { Types, type ClientSession } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const focusFindMock = vi.fn();
const xpTxFindMock = vi.fn();
const userXpUpdateOneMock = vi.fn();
const userXpExistsMock = vi.fn();

const queryChain = (resolver: () => unknown) => ({
  select: () => ({
    session: () => ({
      lean: async () => resolver(),
    }),
  }),
});

vi.mock('../../../db/models/index.js', () => ({
  FocusSession: { find: (...args: unknown[]) => queryChain(() => focusFindMock(...args)) },
  XpTransaction: { find: (...args: unknown[]) => queryChain(() => xpTxFindMock(...args)) },
  UserXp: {
    updateOne: (...args: unknown[]) => userXpUpdateOneMock(...args),
    exists: (...args: unknown[]) => userXpExistsMock(...args),
  },
}));

import { ensureUserXp, focusCompletionDay, readFocusXpForDay } from '../../../modules/xp/focusXpLedger.js';

describe('focusXpLedger validation (#1019)', () => {
  const userId = new Types.ObjectId();
  const session = {} as ClientSession;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects invalid completedAt dates and invalid userIds with 400', async () => {
    expect(() => focusCompletionDay(new Date('invalid'))).toThrow();
    await expect(ensureUserXp('bad-id' as any)).rejects.toMatchObject({ statusCode: 400 });
    await expect(readFocusXpForDay('bad-id' as any, new Date(), session)).rejects.toMatchObject({ statusCode: 400 });
  });

  it('filters out nullable row.xp and non-finite xp amounts in readFocusXpForDay', async () => {
    focusFindMock.mockReturnValue([
      { xp: null },
      { xp: { amount: Number.NaN } },
      { xp: { amount: 25 } },
    ]);
    xpTxFindMock.mockReturnValue([
      { xpAwarded: Number.POSITIVE_INFINITY },
      { xpAwarded: 15 },
    ]);

    const rows = await readFocusXpForDay(userId, new Date('2026-01-10T10:00:00Z'), session, 'UTC');
    expect(rows).toEqual([{ xpAwarded: 25 }, { xpAwarded: 15 }]);
  });

  it('handles E11000 race in ensureUserXp when row already exists', async () => {
    userXpUpdateOneMock.mockRejectedValueOnce(Object.assign(new Error('E11000'), { code: 11000 }));
    userXpExistsMock.mockResolvedValueOnce({ _id: userId });

    await expect(ensureUserXp(userId)).resolves.toBeUndefined();
  });
});
