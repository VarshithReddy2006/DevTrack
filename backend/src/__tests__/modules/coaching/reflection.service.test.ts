import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const focusLeanMock = vi.fn();
const challengeLeanMock = vi.fn();

vi.mock('../../../db/models/focusSession.model.js', () => ({
  FocusSession: {
    find: vi.fn(() => ({ lean: focusLeanMock })),
  },
}));

vi.mock('../../../db/models/userDailyChallenge.model.js', () => ({
  UserDailyChallenge: {
    find: vi.fn(() => ({ lean: challengeLeanMock })),
  },
}));

vi.mock('../../../shared/userTimezone.js', () => ({
  getUserTimezone: vi.fn().mockResolvedValue('UTC'),
}));

import { ReflectionService } from '../../../modules/coaching/reflection.service.js';

describe('ReflectionService (#1031)', () => {
  const userId = new Types.ObjectId().toString();

  beforeEach(() => {
    vi.clearAllMocks();
    challengeLeanMock.mockResolvedValue([]);
  });

  it('rejects malformed userId with 400', async () => {
    await expect(ReflectionService.generateWeeklyReflection('bad-id')).rejects.toMatchObject({ statusCode: 400 });
    await expect(ReflectionService.generateWeeklyReflection('')).rejects.toMatchObject({ statusCode: 400 });
  });

  it('clamps non-finite and out-of-range duration and quality metrics', async () => {
    focusLeanMock.mockResolvedValueOnce([
      { actualDurationMinutes: Number.POSITIVE_INFINITY, focusQualityScore: 150 },
      { actualDurationMinutes: -30, focusQualityScore: Number.NaN },
      { actualDurationMinutes: 60, focusQualityScore: 80 },
    ]);

    const result = await ReflectionService.generateWeeklyReflection(userId);
    expect(result.totalFocusMinutes).toBe(60);
    expect(result.averageFocusQuality).toBe(60); // (100 + 0 + 80) / 3 = 60
    expect(result.summaries).toContain('You spent 1.0 hours in deep focus.');
  });
});
