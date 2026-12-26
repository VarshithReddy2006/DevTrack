import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { createMongoScoreStore } from '../../../modules/leagues/scoreStore.js';
import { LeagueDedupeModel, LeagueScoreRowModel } from '../../../shared/mongo/kvStore.js';
import { FakeScoreStore } from './fakeScoreStore.js';

describe('createMongoScoreStore', () => {
  const dedupes = new Set<string>();
  const rows = new Map<string, { boardKey: string; member: string; score: number; expiresAt: Date | null }>();
  const rowKey = (boardKey: string, member: string) => `${boardKey}\0${member}`;

  beforeEach(() => {
    vi.restoreAllMocks();
    dedupes.clear();
    rows.clear();
    vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(1);

    vi.spyOn(LeagueDedupeModel, 'create').mockImplementation(async (doc: any) => {
      if (dedupes.has(doc._id)) {
        const err = Object.assign(new Error('duplicate key'), { code: 11000 });
        throw err;
      }
      dedupes.add(doc._id);
      return doc;
    });

    vi.spyOn(LeagueScoreRowModel, 'findOneAndUpdate').mockImplementation((async (filter: any, update: any) => {
      const k = rowKey(filter.boardKey, filter.member);
      const existing = rows.get(k) ?? { boardKey: filter.boardKey, member: filter.member, score: 0, expiresAt: null };
      existing.score += update.$inc?.score ?? 0;
      rows.set(k, existing);
      return existing;
    }) as any);

    vi.spyOn(LeagueScoreRowModel, 'bulkWrite').mockImplementation((async (ops: any[]) => {
      for (const op of ops) {
        const { boardKey, member } = op.updateOne.filter;
        const k = rowKey(boardKey, member);
        if (!rows.has(k)) {
          rows.set(k, { boardKey, member, score: 0, expiresAt: null });
        }
      }
    }) as any);

    vi.spyOn(LeagueScoreRowModel, 'deleteMany').mockImplementation((async (filter: any) => {
      for (const [k, v] of rows.entries()) {
        if (v.boardKey !== filter.boardKey) continue;
        if (filter.member?.$in && !filter.member.$in.includes(v.member)) continue;
        rows.delete(k);
      }
    }) as any);

    vi.spyOn(LeagueScoreRowModel, 'deleteOne').mockImplementation((async (filter: any) => {
      rows.delete(rowKey(filter.boardKey, filter.member));
    }) as any);

    vi.spyOn(LeagueScoreRowModel, 'insertMany').mockImplementation((async (docs: any[]) => {
      for (const d of docs) {
        rows.set(rowKey(d.boardKey, d.member), { ...d });
      }
    }) as any);

    vi.spyOn(LeagueScoreRowModel, 'find').mockImplementation(((filter: any) => {
      const matched = [...rows.values()]
        .filter((r) => r.boardKey === filter.boardKey)
        .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.member.localeCompare(b.member)));
      let skipN = 0;
      let limitN = matched.length;
      const chain = {
        sort() { return chain; },
        skip(n: number) { skipN = n; return chain; },
        limit(n: number) { limitN = n; return chain; },
        async lean() { return matched.slice(skipN, skipN + limitN); },
      };
      return chain;
    }) as any);

    vi.spyOn(LeagueScoreRowModel, 'exists').mockImplementation((async (filter: any) => {
      for (const v of rows.values()) {
        if (v.boardKey === filter.boardKey) return { _id: '1' };
      }
      return null;
    }) as any);

    vi.spyOn(LeagueScoreRowModel, 'updateMany').mockImplementation((async (filter: any, update: any) => {
      for (const v of rows.values()) {
        if (v.boardKey === filter.boardKey && update.$set?.expiresAt) {
          v.expiresAt = update.$set.expiresAt;
        }
      }
    }) as any);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('increments atomically once per dedupe id and returns the new score', async () => {
    const store = createMongoScoreStore();
    expect(await store.incrementOnce('league:2026-11-15:gold:c1', 'u1', 25, { setKey: 'applied', id: 'u1|dsa|p1' })).toBe(25);
    expect(await store.incrementOnce('league:2026-11-15:gold:c1', 'u1', 25, { setKey: 'applied', id: 'u1|dsa|p1' })).toBeNull();
    expect(await store.incrementOnce('league:2026-11-15:gold:c1', 'u1', 15, { setKey: 'applied', id: 'u1|dsa|p2' })).toBe(40);
  });

  it('ranks scores descending with deterministic member tie-breaking', async () => {
    const store = createMongoScoreStore();
    await store.seed('k', ['b', 'a', 'c']);
    await store.incrementOnce('k', 'u2', 90, { setKey: 's', id: '1' });
    await store.incrementOnce('k', 'u1', 40, { setKey: 's', id: '2' });
    expect(await store.ranked('k', 0, 1)).toEqual([
      { member: 'u2', score: 90 },
      { member: 'u1', score: 40 },
    ]);
  });

  it('seeds without overwriting, replaces, checks exists, expires, and removes members', async () => {
    const store = createMongoScoreStore();
    expect(await store.exists('k')).toBe(false);
    await store.seed('k', ['a', 'b']);
    expect(await store.exists('k')).toBe(true);
    await store.incrementOnce('k', 'a', 10, { setKey: 's', id: '1' });
    await store.seed('k', ['a', 'c']);
    expect(await store.ranked('k', 0, 10)).toEqual([
      { member: 'a', score: 10 },
      { member: 'b', score: 0 },
      { member: 'c', score: 0 },
    ]);

    await store.replace('k', [{ member: 'x', score: 3 }, { member: 'y', score: 7 }]);
    expect(await store.ranked('k', 0, 10)).toEqual([
      { member: 'y', score: 7 },
      { member: 'x', score: 3 },
    ]);

    await store.remove('k', 'x');
    await store.removeMany('k', ['y']);
    expect(await store.exists('k')).toBe(false);
  });

  it('fails cleanly when MongoDB is not connected', async () => {
    vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(0);
    const store = createMongoScoreStore();
    expect(await store.incrementOnce('k', 'u1', 5, { setKey: 's', id: '1' })).toBeNull();
    expect(await store.ranked('k', 0, 5)).toEqual([]);
    expect(await store.exists('k')).toBe(false);
  });

  it('validates deltas/scores/bounds before writes and chunks large seed/removeMany batches (#1014)', async () => {
    const store = createMongoScoreStore();

    await expect(store.incrementOnce('k', 'u1', Number.NaN, { setKey: 's', id: 'i' })).rejects.toThrow(RangeError);
    await expect(store.incrementOnce('k', '', 10, { setKey: 's', id: 'i' })).rejects.toThrow();
    await expect(store.incrementOnce('k', 'u1', 10, { setKey: 's', id: '' })).rejects.toThrow();
    expect(LeagueDedupeModel.create).not.toHaveBeenCalled();

    await expect(store.replace('k', [{ member: 'a', score: Number.POSITIVE_INFINITY }])).rejects.toThrow(RangeError);
    expect(LeagueScoreRowModel.deleteMany).not.toHaveBeenCalled();

    const manyMembers = Array.from({ length: 650 }, (_, idx) => `u${idx}`);
    await store.seed('k', [...manyMembers, 'u0', '']);
    expect(LeagueScoreRowModel.bulkWrite).toHaveBeenCalledTimes(2);

    await store.removeMany('k', manyMembers);
    expect(LeagueScoreRowModel.deleteMany).toHaveBeenCalledTimes(2);

    await expect(store.ranked('k', Number.NaN, -1)).rejects.toThrow(RangeError);
  });
});

describe('FakeScoreStore (test double used by the league tests)', () => {
  it('orders like ZREVRANGE: score descending, ties by member descending', async () => {
    const store = new FakeScoreStore();
    await store.seed('k', ['a', 'b', 'c']);
    await store.incrementOnce('k', 'a', 10, { setKey: 's', id: '1' });
    expect(await store.ranked('k', 0, -1)).toEqual([
      { member: 'a', score: 10 },
      { member: 'c', score: 0 },
      { member: 'b', score: 0 },
    ]);
    expect(await store.ranked('k', 0, 0)).toEqual([{ member: 'a', score: 10 }]);
  });

  it('applies a dedupe id only once', async () => {
    const store = new FakeScoreStore();
    expect(await store.incrementOnce('k', 'a', 5, { setKey: 's', id: 'x' })).toBe(5);
    expect(await store.incrementOnce('k', 'a', 5, { setKey: 's', id: 'x' })).toBeNull();
    expect(store.score('k', 'a')).toBe(5);
  });
});
