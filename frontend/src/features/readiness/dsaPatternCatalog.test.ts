import { describe, expect, it } from 'vitest';
import {
  DSA_FALLBACK_REVISION_ENTRY,
  DSA_PATTERN_MODULES,
  STRIVER_A2Z_SHEET_URL,
  STRIVER_SDE_SHEET_URL,
  resolvePatternTarget,
} from './dsaPatternCatalog';

describe('dsaPatternCatalog', () => {
  it('defines 6 systematic Parent -> Subtopic modules with bounded code templates and verified links', () => {
    expect(DSA_PATTERN_MODULES).toHaveLength(6);
    expect(DSA_PATTERN_MODULES.map((m) => m.order)).toEqual([1, 2, 3, 4, 5, 6]);

    for (const mod of DSA_PATTERN_MODULES) {
      expect(mod.subtopics.length).toBeGreaterThanOrEqual(2);
      expect(mod.youtubeUrl).toMatch(/^https:\/\/www\.youtube\.com\//);
      expect(mod.searchUrl).toMatch(/^https:\/\/www\.youtube\.com\//);

      for (const sub of mod.subtopics) {
        expect(sub.triggers.length).toBeGreaterThanOrEqual(2);
        expect(sub.pitfalls.length).toBeGreaterThanOrEqual(1);
        expect(sub.striverProblems.length).toBeGreaterThanOrEqual(1);

        const maxCodeLine = Math.max(
          ...sub.codeTemplate.split('\n').map((line) => line.length)
        );
        expect(maxCodeLine).toBeLessThanOrEqual(76);

        for (const prob of sub.striverProblems) {
          expect([STRIVER_A2Z_SHEET_URL, STRIVER_SDE_SHEET_URL]).toContain(prob.sheetUrl);
        }
      }
    }
  });

  it('resolves exact topic aliases and module fallbacks cleanly', () => {
    const trieTarget = resolvePatternTarget('trie');
    expect(trieTarget.module.id).toBe('recursion-trees-tries');
    expect(trieTarget.module.order).toBe(5);
    expect(trieTarget.subtopic.id).toBe('tries-prefix-xor');

    const dpTarget = resolvePatternTarget('dp');
    expect(dpTarget.module.id).toBe('graphs-greedy-dp');
    expect(dpTarget.subtopic.id).toBe('dp-knapsack-strings-lis');

    const fallbackTarget = resolvePatternTarget('unknown-topic-xyz');
    expect(fallbackTarget.module.id).toBe(DSA_PATTERN_MODULES[0]!.id);
    expect(fallbackTarget.subtopic.id).toBe(DSA_PATTERN_MODULES[0]!.subtopics[0]!.id);
  });

  it('exports fallback handbook metadata matching the 25-page DevTrack DSA PDF', () => {
    expect(DSA_FALLBACK_REVISION_ENTRY.slug).toBe('dsa');
    expect(DSA_FALLBACK_REVISION_ENTRY.pageCount).toBe(25);
    expect(DSA_FALLBACK_REVISION_ENTRY.moduleCount).toBe(6);
    expect(DSA_FALLBACK_REVISION_ENTRY.diagramCount).toBe(12);
    expect(DSA_FALLBACK_REVISION_ENTRY.qaCount).toBe(36);
    expect(DSA_FALLBACK_REVISION_ENTRY.downloadFilename).toBe('DevTrack-DSA-Revision-Notes.pdf');
    expect(DSA_FALLBACK_REVISION_ENTRY.curatedLinks.every((l) => l.url.startsWith('https://www.youtube.com/'))).toBe(true);
  });
});
