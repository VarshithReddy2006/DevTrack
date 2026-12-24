// src/modules/leagues/scoreStore.ts — MongoDB-backed league standings score store (zero Redis dependency).
// Preserves atomic incrementOnce deduplication and indexed descending ranking.

import mongoose from 'mongoose';
import { LeagueScoreRowModel, LeagueDedupeModel } from '../../shared/mongo/kvStore.js';
import { SCORE_DEDUPE_TTL_SECONDS } from './leagues.constants.js';

export interface ScoreEntry {
  member: string;
  score: number;
}

export interface LeagueScoreStore {
  incrementOnce(
    key: string,
    member: string,
    delta: number,
    dedupe: { setKey: string; id: string }
  ): Promise<number | null>;
  seed(key: string, members: string[]): Promise<void>;
  replace(key: string, entries: ScoreEntry[]): Promise<void>;
  remove(key: string, member: string): Promise<void>;
  removeMany(key: string, members: string[]): Promise<void>;
  ranked(key: string, start: number, stop: number): Promise<ScoreEntry[]>;
  exists(key: string): Promise<boolean>;
  expire(key: string, seconds: number): Promise<void>;
  del(key: string): Promise<void>;
}

function isDupKey(err: unknown): boolean {
  return Boolean(err && typeof err === 'object' && (err as { code?: number }).code === 11000);
}

export function createMongoScoreStore(): LeagueScoreStore {
  return {
    async incrementOnce(key, member, delta, dedupe) {
      if (mongoose.connection?.readyState !== 1) return null;
      const dedupeId = `${dedupe.setKey}:${dedupe.id}`;
      try {
        await LeagueDedupeModel.create({
          _id: dedupeId,
          expiresAt: new Date(Date.now() + SCORE_DEDUPE_TTL_SECONDS * 1000),
        });
      } catch (err) {
        if (isDupKey(err)) return null;
        throw err;
      }
      const row = await LeagueScoreRowModel.findOneAndUpdate(
        { boardKey: key, member },
        { $inc: { score: delta } },
        { upsert: true, new: true }
      );
      return row?.score ?? delta;
    },

    async seed(key, members) {
      if (members.length === 0 || mongoose.connection?.readyState !== 1) return;
      await LeagueScoreRowModel.bulkWrite(
        members.map((member) => ({
          updateOne: {
            filter: { boardKey: key, member },
            update: { $setOnInsert: { score: 0, expiresAt: null } },
            upsert: true,
          },
        })),
        { ordered: false }
      );
    },

    async replace(key, entries) {
      if (mongoose.connection?.readyState !== 1) return;
      await LeagueScoreRowModel.deleteMany({ boardKey: key });
      if (entries.length > 0) {
        await LeagueScoreRowModel.insertMany(
          entries.map(({ member, score }) => ({ boardKey: key, member, score, expiresAt: null })),
          { ordered: false }
        );
      }
    },

    async remove(key, member) {
      if (mongoose.connection?.readyState !== 1) return;
      await LeagueScoreRowModel.deleteOne({ boardKey: key, member });
    },

    async removeMany(key, members) {
      if (members.length === 0 || mongoose.connection?.readyState !== 1) return;
      await LeagueScoreRowModel.deleteMany({ boardKey: key, member: { $in: members } });
    },

    async ranked(key, start, stop) {
      if (mongoose.connection?.readyState !== 1) return [];
      const limit = Math.max(0, stop - start + 1);
      const rows = await LeagueScoreRowModel.find({ boardKey: key })
        .sort({ score: -1, member: 1 })
        .skip(Math.max(0, start))
        .limit(limit)
        .lean();
      return rows.map((r) => ({ member: r.member, score: r.score }));
    },

    async exists(key) {
      if (mongoose.connection?.readyState !== 1) return false;
      const doc = await LeagueScoreRowModel.exists({ boardKey: key });
      return Boolean(doc);
    },

    async expire(key, seconds) {
      if (mongoose.connection?.readyState !== 1) return;
      await LeagueScoreRowModel.updateMany(
        { boardKey: key },
        { $set: { expiresAt: new Date(Date.now() + Math.max(1, seconds) * 1000) } }
      );
    },

    async del(key) {
      if (mongoose.connection?.readyState !== 1) return;
      await LeagueScoreRowModel.deleteMany({ boardKey: key });
    },
  };
}

let defaultStore: LeagueScoreStore | null = null;

export function getLeagueScoreStore(): LeagueScoreStore {
  defaultStore ??= createMongoScoreStore();
  return defaultStore;
}
