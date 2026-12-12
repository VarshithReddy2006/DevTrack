import { describe, expect, it } from 'vitest';
import { createInitialSm2State, nextState } from '../src/index.js';

describe('SM-2 scheduling', () => {
  const reviewTime = new Date('2026-01-01T12:00:00Z');

  it('initializes a card for review the following day', () => {
    expect(createInitialSm2State(reviewTime)).toEqual({
      repetitions: 0,
      easeFactor: 2.5,
      intervalDays: 1,
      lastReviewedAt: reviewTime,
      dueAt: new Date('2026-01-02T12:00:00Z'),
    });
  });

  it('advances successful reviews through the initial intervals and then uses ease', () => {
    let state = createInitialSm2State(reviewTime);

    for (const [attempt, expectedInterval] of [1, 3, 7, 20].entries()) {
      const reviewedAt = state.dueAt;
      state = nextState(state, 'easy', reviewedAt);
      expect(state.repetitions).toBe(attempt + 1);
      expect(state.intervalDays).toBe(expectedInterval);
      expect(state.lastReviewedAt).toEqual(reviewedAt);
    }

    expect(state.easeFactor).toBe(2.9);
    expect(state.dueAt).toEqual(new Date('2026-02-02T12:00:00Z'));
  });

  it('resets a failed review and floors ease at 1.3', () => {
    const state = { ...createInitialSm2State(reviewTime), repetitions: 4, easeFactor: 1.4, intervalDays: 14 };

    expect(nextState(state, 'failed', reviewTime)).toMatchObject({
      repetitions: 0,
      easeFactor: 1.3,
      intervalDays: 1,
      dueAt: new Date('2026-01-02T12:00:00Z'),
    });
  });
});
