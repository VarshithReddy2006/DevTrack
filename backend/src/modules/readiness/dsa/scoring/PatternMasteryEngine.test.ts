import { describe, expect, it } from 'vitest';
import {
  buildDeterministicRecommendations,
  computeCurriculumSummaryMetrics,
  computePatternMasteryForUser,
} from './PatternMasteryEngine.js';
import { matchExternalProblemToCanonicalId } from '../curriculum/curriculumSync.service.js';

describe('PatternMasteryEngine (Phase 1)', () => {
  it('returns Not Started and insufficientAssessmentData for a new user with no DSA history', () => {
    const masteries = computePatternMasteryForUser([], []);
    expect(masteries.length).toBeGreaterThan(20);
    expect(masteries.every((m) => m.masteryState === 'Not Started' && m.masteryScore === 0)).toBe(true);

    const summary = computeCurriculumSummaryMetrics([], masteries, []);
    expect(summary.insufficientAssessmentData).toBe(true);
    expect(summary.assessmentAccuracy).toBeNull();
    expect(summary.patternsMastered).toBe(0);
  });

  it('caps external-only or easy-only solves below Mastered', () => {
    const masteries = computePatternMasteryForUser(
      [
        {
          canonicalProblemId: 'two-sum',
          status: 'solved',
          source: 'leetcode',
          hintUsedCount: 0,
          solvedIndependently: false,
          lastPracticedAt: new Date(),
        },
        {
          canonicalProblemId: 'valid-anagram',
          status: 'solved',
          source: 'leetcode',
          hintUsedCount: 0,
          solvedIndependently: false,
          lastPracticedAt: new Date(),
        },
      ],
      []
    );

    const arrayHashing = masteries.find((m) => m.patternId === 'arrays-hashing');
    expect(arrayHashing).toBeDefined();
    expect(arrayHashing!.masteryState).not.toBe('Mastered');
  });

  it('requires independent solves + assessment accuracy to reach Mastered and avoids duplicate counting', () => {
    const now = new Date();
    const masteries = computePatternMasteryForUser(
      [
        {
          canonicalProblemId: 'two-sum',
          status: 'solved',
          source: 'manual',
          hintUsedCount: 0,
          solvedIndependently: true,
          lastPracticedAt: now,
        },
        {
          canonicalProblemId: 'lru-cache',
          status: 'solved',
          source: 'manual',
          hintUsedCount: 0,
          solvedIndependently: true,
          lastPracticedAt: now,
        },
      ],
      [
        {
          status: 'completed',
          completedAt: now,
          questions: [
            {
              canonicalProblemId: 'lru-cache',
              expectedPatternId: 'hashing-pair-lookup',
              passed: true,
              usedHint: false,
            },
          ],
        },
      ],
      now
    );

    const pairLookup = masteries.find((m) => m.patternId === 'hashing-pair-lookup');
    expect(pairLookup?.masteryState).toBe('Mastered');

    const summary = computeCurriculumSummaryMetrics(
      [
        { canonicalProblemId: 'two-sum', status: 'solved' },
        { canonicalProblemId: 'lru-cache', status: 'solved' },
      ],
      masteries,
      [{ status: 'completed', accuracy: 100 }]
    );
    // Canonical problem count stays 2 even though two-sum & lru-cache map to multiple patterns
    expect(summary.canonicalProblemsSolved).toBe(2);
    expect(summary.insufficientAssessmentData).toBe(false);
  });

  it('flags Needs Revision when retention decays past 21 days', () => {
    const oldDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const masteries = computePatternMasteryForUser(
      [
        {
          canonicalProblemId: 'two-sum',
          status: 'solved',
          source: 'manual',
          hintUsedCount: 0,
          solvedIndependently: true,
          lastPracticedAt: oldDate,
        },
      ],
      []
    );
    const arraysHashing = masteries.find((m) => m.patternId === 'arrays-hashing');
    expect(arraysHashing?.masteryState).toBe('Needs Revision');

    const recs = buildDeterministicRecommendations(masteries);
    expect(recs.some((r) => r.type === 'needs_revision' && r.patternId === 'arrays-hashing')).toBe(true);
  });

  it('maps external problem titles and aliases to canonical IDs', () => {
    expect(matchExternalProblemToCanonicalId('leetcode:two-sum')).toBe('two-sum');
    expect(matchExternalProblemToCanonicalId('Magnetic Force Between Two Balls')).toBe('aggressive-cows');
    expect(matchExternalProblemToCanonicalId('Nonexistent Random Problem')).toBeNull();
  });

  it('handles string/invalid dates without NaN and preserves solved status across duplicate problem rows (#976)', () => {
    const now = new Date('2026-12-15T00:00:00Z');
    const masteries = computePatternMasteryForUser(
      [
        {
          canonicalProblemId: 'two-sum',
          status: 'solved',
          source: 'manual',
          hintUsedCount: 0,
          solvedIndependently: true,
          lastPracticedAt: '2026-12-14T00:00:00Z' as unknown as Date,
        },
        {
          canonicalProblemId: 'two-sum',
          status: 'attempted',
          source: 'manual',
          hintUsedCount: 1,
          solvedIndependently: false,
          lastPracticedAt: new Date('invalid'),
        },
      ],
      [],
      now,
    );

    const arraysHashing = masteries.find((m) => m.patternId === 'arrays-hashing');
    expect(arraysHashing?.problemsSolved).toBe(1);
    expect(Number.isFinite(arraysHashing?.retentionScore)).toBe(true);
    expect(Number.isFinite(arraysHashing?.masteryScore)).toBe(true);
    expect(arraysHashing?.lastPracticedAt?.toISOString()).toBe('2026-12-14T00:00:00.000Z');
  });
});
