import { describe, expect, it } from 'vitest';
import { findDsaCurriculumEvidence } from './dsaCurriculumEvidence.js';

describe('findDsaCurriculumEvidence', () => {
  it('returns Method / Pattern and Thinking Hint without Approach & Complexity when hintOnly is true', () => {
    const results = findDsaCurriculumEvidence('Maximum Subarray', true);
    expect(results[0]?.id).toBe('dsa-problem-maximum-subarray');
    const labels = results[0]?.passages.map((p) => p.label) ?? [];
    expect(labels).toContain('Method / Pattern');
    expect(labels).toContain('Thinking Hint (No Spoiler)');
    expect(labels).not.toContain('Approach & Complexity');
  });

  it('includes Approach & Complexity when hintOnly is false', () => {
    const results = findDsaCurriculumEvidence('Maximum Subarray', false);
    expect(results[0]?.id).toBe('dsa-problem-maximum-subarray');
    const labels = results[0]?.passages.map((p) => p.label) ?? [];
    expect(labels).toContain('Approach & Complexity');
    expect(labels).toContain('Core Pattern');
  });

  it('returns Visual Dry Run and full Edge Cases / Common Mistakes in trace mode without Approach & Complexity', () => {
    const probResults = findDsaCurriculumEvidence('Maximum Subarray', 'trace');
    expect(probResults[0]?.id).toBe('dsa-problem-maximum-subarray');
    const probLabels = probResults[0]?.passages.map((p) => p.label) ?? [];
    expect(probLabels).toContain('Method / Pattern');
    expect(probLabels).toContain('Visual Dry Run');
    expect(probLabels).toContain('Thinking Hint (No Spoiler)');
    expect(probLabels).toContain('Edge Cases');
    expect(probLabels).toContain('Common Mistakes');
    expect(probLabels).not.toContain('Approach & Complexity');

    const patResults = findDsaCurriculumEvidence("Kadane's Algorithm", 'trace');
    const patEntry = patResults.find((r) => r.id.startsWith('dsa-pattern-'));
    expect(patEntry).toBeDefined();
    const patLabels = patEntry?.passages.map((p) => p.label) ?? [];
    expect(patLabels).toContain('Method / Pattern');
    expect(patLabels).toContain('Visual Dry Run');
    expect(patLabels).toContain('Edge Cases');
    expect(patLabels).toContain('Common Mistakes');
    expect(patLabels).not.toContain('Dry Run & Complexity');
  });
});
