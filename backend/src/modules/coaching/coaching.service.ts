import { Types } from 'mongoose';
import { FocusSession } from '../../db/models/focusSession.model.js';
import { createLocalHourReader, localDateString } from '../../shared/date.js';
import { getUserTimezone } from '../../shared/userTimezone.js';

const ABANDONMENT_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;
const EMOTIONAL_STATE_WINDOW_MS = 48 * 60 * 60 * 1000;

export class CoachingService {
  private static assertValidUserId(userId: string): void {
    if (!Types.ObjectId.isValid(userId)) {
      throw Object.assign(new Error('Invalid userId for coaching analysis'), { statusCode: 400 });
    }
  }

  private static toClampedQuality(value: unknown): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
    return Math.min(100, Math.max(0, value));
  }

  private static toNonNegativeFinite(value: unknown): number {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return 0;
    return value;
  }

  private static toValidDate(value: unknown): Date | null {
    if (value instanceof Date) {
      return Number.isFinite(value.getTime()) ? value : null;
    }
    if (typeof value === 'string' || typeof value === 'number') {
      const parsed = new Date(value);
      return Number.isFinite(parsed.getTime()) ? parsed : null;
    }
    return null;
  }

  /**
   * Generates heuristic coaching insights based on user focus history.
   */
  static async generateCoachingInsights(userId: string) {
    this.assertValidUserId(userId);
    const sessions = await FocusSession.find({ userId, status: 'completed' })
      .sort({ startedAt: -1 })
      .limit(20)
      .lean();

    const insights: string[] = [];

    if (sessions.length === 0) {
      return ["Try starting your first focus session to get personalized insights!"];
    }

    // Heuristic 1: Optimal duration
    const qualityByDuration = new Map<number, { score: number; count: number }>();
    for (const session of sessions) {
      const dur = session.plannedDurationMinutes;
      if (typeof dur !== 'number' || !Number.isFinite(dur) || dur <= 0) {
        continue;
      }
      const bucket = Math.round(dur);
      const existing = qualityByDuration.get(bucket) ?? { score: 0, count: 0 };
      existing.score += this.toClampedQuality(session.focusQualityScore);
      existing.count += 1;
      qualityByDuration.set(bucket, existing);
    }

    let bestDuration = 0;
    let maxAvgQuality = -1;
    for (const [parsedDur, stats] of qualityByDuration.entries()) {
      if (!Number.isFinite(parsedDur) || parsedDur <= 0) continue;
      const avg = stats.score / stats.count;
      if (avg > maxAvgQuality && stats.count > 1) {
        maxAvgQuality = avg;
        bestDuration = parsedDur;
      }
    }

    if (bestDuration > 0 && maxAvgQuality > 70) {
      insights.push(`${bestDuration}-minute sessions produce your highest-quality work.`);
    }

    // Heuristic 2: Distraction analysis
    const recentDistractions = sessions
      .slice(0, 5)
      .reduce((acc, s) => acc + this.toNonNegativeFinite(s.distractionEvents), 0);
    if (recentDistractions > 15) {
      insights.push("You lose focus fastest after rapid task switching. Try minimizing open tabs.");
    }

    // Heuristic 3: Consistency
    const abandoned = await FocusSession.countDocuments({
      userId,
      status: 'abandoned',
      startedAt: { $gte: new Date(Date.now() - ABANDONMENT_WINDOW_MS) },
    });
    if (abandoned > 5) {
      insights.push("You've abandoned a few sessions lately. Try shorter intervals to rebuild momentum.");
    } else {
      insights.push("Your focus consistency is strong. Keep it up!");
    }

    return insights;
  }

  /**
   * Detects emotional state based on recent activity.
   */
  static async detectEmotionalState(userId: string) {
    this.assertValidUserId(userId);
    const recentSessions = await FocusSession.find({
      userId,
      startedAt: { $gte: new Date(Date.now() - EMOTIONAL_STATE_WINDOW_MS) },
    })
      .sort({ startedAt: -1 })
      .lean();

    const abandonedCount = recentSessions.filter(s => s.status === 'abandoned').length;
    const avgQuality =
      recentSessions.reduce((acc, s) => acc + this.toClampedQuality(s.focusQualityScore), 0) /
      (recentSessions.length || 1);

    if (abandonedCount >= 3 || (recentSessions.length > 5 && avgQuality < 40)) {
      return 'burnout_risk';
    }

    const timezone = await getUserTimezone(userId);
    const now = new Date();
    const localToday = localDateString(now, timezone);
    const activeToday = recentSessions.some((session) => {
      const startedAt = this.toValidDate(session.startedAt);
      return startedAt !== null && localDateString(startedAt, timezone) === localToday;
    });

    if (!activeToday && createLocalHourReader(timezone)(now) >= 20) {
      return 'streak_risk';
    }

    if (avgQuality > 80 && recentSessions.length > 3) {
      return 'high_momentum';
    }

    return 'calm';
  }
}
