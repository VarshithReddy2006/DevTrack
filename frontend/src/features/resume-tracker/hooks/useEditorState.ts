import { useMemo, useState } from 'react';
import type { BulletEdit, BulletSource } from '@devtrack/ats-core';
import { Text, type ChangeDesc } from '@codemirror/state';
import { editorDocument, parseEditorDocument } from '../editor';

interface SourceAnchor {
  from: number;
  to: number;
  source: BulletSource;
}

function sourceDocument(bullets: BulletEdit[]) {
  const value = editorDocument(bullets);
  const anchors: SourceAnchor[] = [];
  const sources = new Map<string, BulletSource>();
  const indices = new Map<string, number>();
  for (const bullet of [...bullets].sort((left, right) => left.bulletIndex - right.bulletIndex)) {
    const section = bullet.section.toLowerCase();
    const index = indices.get(section) ?? 0;
    if (bullet.source) sources.set(`${section}#${index}`, bullet.source);
    indices.set(section, index + 1);
  }
  if (sources.size) {
    const text = Text.of(value.split('\n'));
    parseEditorDocument(value, bullets, (line, section, index) => {
      const source = sources.get(`${section}#${index}`);
      if (source) anchors.push({ from: text.line(line).from, to: text.line(line).to, source });
      return source;
    });
  }
  return { value, anchors };
}

function remapSourceAnchors(anchors: SourceAnchor[], value: string, changes: ChangeDesc) {
  const text = Text.of(value.split('\n'));
  const occupied = new Set<number>();
  return anchors.flatMap(anchor => {
    if (changes.touchesRange(anchor.from, anchor.to) === 'cover') return [];
    let replaced = false;
    changes.iterChangedRanges((from, to) => { if (from <= anchor.from && to >= anchor.to) replaced = true; });
    if (replaced) return [];
    const start = text.lineAt(changes.mapPos(anchor.from, 1));
    const end = text.lineAt(changes.mapPos(anchor.to, -1));
    if (start.number !== end.number || occupied.has(start.from) || !start.text.trim() || /^\s*#/.test(start.text)) return [];
    occupied.add(start.from);
    return [{ from: start.from, to: start.to, source: anchor.source }];
  });
}

export function useEditorState(initial: BulletEdit[]) {
  const [baseline, setBaseline] = useState(initial);
  const [document, setDocument] = useState(() => sourceDocument(initial));
  const { value, anchors } = document;
  const baselineDocument = useMemo(() => editorDocument(baseline), [baseline]);
  const parsed = useMemo(() => {
    try {
      const text = Text.of(value.split('\n'));
      const sources = new Map(anchors.map(anchor => [anchor.from, anchor.source]));
      return { bullets: parseEditorDocument(value, baseline, line => sources.get(text.line(line).from)), error: null };
    }
    catch (error) { return { bullets: [] as BulletEdit[], error: (error as Error).message }; }
  }, [value, baseline, anchors]);
  return {
    value, baselineDocument, ...parsed, dirty: value !== baselineDocument || anchors.length !== baseline.filter(bullet => bullet.source).length,
    setValue: (next: string, changes?: ChangeDesc) => setDocument(current => ({
      value: next,
      anchors: changes ? remapSourceAnchors(current.anchors, next, changes) : current.value === next ? current.anchors : [],
    })),
    insertSource: (draft: string, source: BulletSource) => setDocument(current => {
      const previous = current.value === '# Summary\n- ' ? '' : current.value;
      const prefix = `${previous}${previous ? '\n\n' : ''}# Projects\n`;
      const value = `${prefix}- ${draft}`;
      return { value, anchors: [...current.anchors, { from: prefix.length, to: value.length, source }] };
    }),
    reset: (next: BulletEdit[]) => { setBaseline(next); setDocument(sourceDocument(next)); },
  };
}
