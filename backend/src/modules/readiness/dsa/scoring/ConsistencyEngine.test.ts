import { describe, expect, it } from 'vitest';
import { ConsistencyEngine, consistencyEngine } from './ConsistencyEngine.js';

const DAY_MS = 24 * 60 * 60 * 1000;

describe('ConsistencyEngine', () => {
  const engine = new ConsistencyEngine();

  it('scores frequency from the recent window instead of lifetime solves over days since the last solve', () => {
    const score = engine.calculateConsistencyScore({
      currentStreak: 0,
      longestStreak: 0,
      lastSolvedDate: new Date(),
      totalSolved: 51,
      firstSolvedDate: new Date(Date.now() - 180 * DAY_MS),
      recentSolved: 1,
      recentWindowDays: 30,
    });

    // Streak 0, recent activity 100, frequency 5 (1 solve / 30 days).
    expect(score).toBe(36);
  });

  it('does not award a full frequency score for a single solve after a quiet month', () => {
    const score = engine.calculateConsistencyScore({
      currentStreak: 0,
      longestStreak: 0,
      lastSolvedDate: new Date(),
      totalSolved: 1,
      recentSolved: 1,
      recentWindowDays: 30,
    });

    expect(score).toBeLessThan(70);
    expect(score).toBe(36);
  });

  it('uses lifetime cadence when only the first solve date is available', () => {
    const score = engine.calculateConsistencyScore({
      currentStreak: 0,
      longestStreak: 0,
      lastSolvedDate: new Date(),
      totalSolved: 51,
      firstSolvedDate: new Date(Date.now() - 180 * DAY_MS),
    });

    // 51 solves over 180 days is roughly 0.28 solves/day.
    expect(score).toBe(39);
  });

  it('clamps a last solve date in the future to zero days since the last solve', () => {
    const score = engine.calculateConsistencyScore({
      currentStreak: 0,
      longestStreak: 0,
      lastSolvedDate: new Date(Date.now() + 2 * DAY_MS),
      totalSolved: 0,
    });

    // Clock skew still counts as solving today, so recent activity is 100.
    expect(score).toBe(35);
  });

  it('rewards a genuinely high recent cadence', () => {
    const score = engine.calculateConsistencyScore({
      currentStreak: 0,
      longestStreak: 0,
      lastSolvedDate: new Date(),
      totalSolved: 60,
      recentSolved: 60,
      recentWindowDays: 30,
    });

    // 2 solves/day maps to 85, so 35 (activity) + 21.25 (frequency) rounds to 56.
    expect(score).toBe(56);
  });

  it('returns no frequency score when neither a recent window nor a first solve date is available', () => {
    const score = consistencyEngine.calculateConsistencyScore({
      currentStreak: 0,
      longestStreak: 0,
      lastSolvedDate: new Date(),
      totalSolved: 50,
    });

    expect(score).toBe(35);
  });
});
