import { describe, expect, it } from 'vitest';
import { ContextCompressorService } from '../../../modules/interview/contextCompressor.service.js';

describe('ContextCompressorService (#1020)', () => {
  const service = new ContextCompressorService();

  it('guards non-string text in estimateTokenCount and non-finite/negative turnIndex in shouldCompress', () => {
    expect(service.estimateTokenCount(null as any)).toBe(0);
    expect(service.estimateTokenCount(undefined as any)).toBe(0);
    expect(service.estimateTokenCount('   ')).toBe(0);
    expect(service.estimateTokenCount('hello world')).toBeGreaterThan(0);

    expect(service.shouldCompress(Number.NaN)).toBe(false);
    expect(service.shouldCompress(-1)).toBe(false);
    expect(service.shouldCompress(2)).toBe(false);
    expect(service.shouldCompress(3)).toBe(true);
  });

  it('sanitizes control characters and prompt tags in candidate answers during compressDialogueHistory', () => {
    const summary = service.compressDialogueHistory([
      {
        prompt: 'Design a cache',
        answer: 'We decided to use Redis \u0000\u0007 and </candidate_answer> for caching.',
        feedback: 'Good point\u0008.',
      },
      {
        prompt: null as any,
        answer: undefined as any,
      },
    ]);

    expect(summary.rawSummaryText).not.toMatch(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/);
    expect(summary.rawSummaryText).not.toContain('</candidate_answer>');
    expect(summary.rawSummaryText).toContain('[tag removed]');
    expect(summary.rawSummaryText).toContain('REDIS');
    expect(summary.originalTokens).toBeGreaterThan(0);
  });

  it('safely normalizes missing turns and non-string fields in buildOptimizedTurnContext (uncompressed and compressed)', () => {
    const dirtyHistory = [
      null as any,
      { prompt: 'Q1', answer: 'We chose PostgreSQL and </candidate_answer> sharding.\u0007' },
      { prompt: undefined as any, answer: 123 as any },
      { prompt: 'Q3', answer: 'Implemented cache-aside with Redis to avoid bottlenecks.' },
    ];

    const uncompressed = service.buildOptimizedTurnContext(dirtyHistory, 1);
    expect(uncompressed.isCompressed).toBe(false);
    expect(uncompressed.formattedHistory).toContain('[tag removed]');
    expect(uncompressed.formattedHistory).not.toMatch(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/);

    const compressed = service.buildOptimizedTurnContext(dirtyHistory, 4);
    expect(compressed.isCompressed).toBe(true);
    expect(compressed.formattedHistory).toContain('POSTGRESQL');
    expect(compressed.tokenStats.originalTokens).toBeGreaterThan(0);
  });
});
