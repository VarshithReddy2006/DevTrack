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
});
