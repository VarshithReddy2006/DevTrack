import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { calculateCurrentStreak, normalizeToUserDate } from '../../../modules/streak/streak.service.js';

describe('streak.service timezone & freeze handling', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('normalizeToUserDate', () => {
    it('maps late-evening activity in negative UTC offset (America/Los_Angeles) to the local calendar day', () => {
      // 2026-06-10 04:00:00 UTC is 2026-06-09 21:00:00 PDT (UTC-7)
      const utcDate = new Date('2026-06-10T04:00:00.000Z');
      const normalized = normalizeToUserDate(utcDate, 'America/Los_Angeles');
      expect(normalized.toISOString().split('T')[0]).toBe('2026-06-09');
    });

    it('maps early-morning activity in positive UTC offset (Asia/Kolkata) to the local calendar day', () => {
      // 2026-06-09 20:00:00 UTC is 2026-06-10 01:30:00 IST (UTC+5:30)
      const utcDate = new Date('2026-06-09T20:00:00.000Z');
      const normalized = normalizeToUserDate(utcDate, 'Asia/Kolkata');
      expect(normalized.toISOString().split('T')[0]).toBe('2026-06-10');
    });

    it('defaults to UTC calendar day when timezone is UTC', () => {
      const utcDate = new Date('2026-06-10T04:00:00.000Z');
      const normalized = normalizeToUserDate(utcDate, 'UTC');
      expect(normalized.toISOString().split('T')[0]).toBe('2026-06-10');
    });
  });

  describe('calculateCurrentStreak', () => {
    it('credits local evening activity in UTC-8 without consuming a streak freeze', () => {
      // Current time: 2026-06-10 05:00:00 UTC -> 2026-06-09 22:00:00 PDT
      vi.setSystemTime(new Date('2026-06-10T05:00:00.000Z'));

      const timezone = 'America/Los_Angeles';
      const freezeUntil = new Date('2026-06-12T00:00:00.000Z');
      const logs = [
        { date: normalizeToUserDate(new Date('2026-06-10T04:00:00.000Z'), timezone), activityCount: 1 }, // 2026-06-09 local
        { date: normalizeToUserDate(new Date('2026-06-09T04:00:00.000Z'), timezone), activityCount: 1 }, // 2026-06-08 local
      ];

      const result = calculateCurrentStreak(logs, timezone, freezeUntil);
      expect(result.currentStreak).toBe(2);
      expect(result.freezeConsumed).toBe(false);
    });

    it('consumes a streak freeze when exactly one local calendar day is missed', () => {
      // Current time: 2026-06-10 18:00:00 UTC -> 2026-06-10 11:00:00 PDT
      vi.setSystemTime(new Date('2026-06-10T18:00:00.000Z'));

      const timezone = 'America/Los_Angeles';
      const freezeUntil = new Date('2026-06-12T00:00:00.000Z');
      const logs = [
        { date: new Date('2026-06-10T00:00:00.000Z'), activityCount: 1 }, // today
        // 2026-06-09 missed
        { date: new Date('2026-06-08T00:00:00.000Z'), activityCount: 1 }, // 2 days ago
      ];

      const result = calculateCurrentStreak(logs, timezone, freezeUntil);
      expect(result.currentStreak).toBe(2);
      expect(result.freezeConsumed).toBe(true);
    });
  });
});
