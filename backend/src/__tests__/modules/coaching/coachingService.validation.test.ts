import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const findChain = {
  sort: vi.fn().mockReturnThis(),
  limit: vi.fn().mockReturnThis(),
  lean: vi.fn(),
};

vi.mock('../../../db/models/focusSession.model.js', () => ({
  FocusSession: {
    find: vi.fn(() => findChain),
    countDocuments: vi.fn().mockResolvedValue(0),
  },
}));

vi.mock('../../../shared/userTimezone.js', () => ({
  getUserTimezone: vi.fn().mockResolvedValue('UTC'),
}));

import { CoachingService } from '../../../modules/coaching/coaching.service.js';

describe('CoachingService metric and date guards (#1015)', () => {
  const userId = new Types.ObjectId().toString();

  beforeEach(() => {
    vi.clearAllMocks();
    findChain.sort.mockReturnThis();
    findChain.limit.mockReturnThis();
  });

  it('ignores null or invalid startedAt dates in detectEmotionalState without crashing', async () => {
    findChain.lean.mockResolvedValueOnce([
      { status: 'completed', focusQualityScore: Number.POSITIVE_INFINITY, startedAt: null },
      { status: 'completed', focusQualityScore: Number.NaN, startedAt: new Date('invalid') },
    ]);

    const state = await CoachingService.detectEmotionalState(userId);
    expect(['calm', 'streak_risk']).toContain(state);
  });

  it('clamps non-finite and out-of-range focusQualityScore and distractionEvents in generateCoachingInsights', async () => {
    findChain.lean.mockResolvedValueOnce([
      { plannedDurationMinutes: 25, focusQualityScore: Number.POSITIVE_INFINITY, distractionEvents: -5 },
      { plannedDurationMinutes: 25, focusQualityScore: 150, distractionEvents: Number.NaN },
    ]);

    const insights = await CoachingService.generateCoachingInsights(userId);
    expect(insights).toContain('Your focus consistency is strong. Keep it up!');
    expect(insights.some((i) => i.includes('rapid task switching'))).toBe(false);
  });
});
