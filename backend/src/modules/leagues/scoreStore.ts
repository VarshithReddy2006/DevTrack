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

const BATCH_SIZE = 500;

function isDupKey(err: unknown): boolean {
  return Boolean(err && typeof err === 'object' && (err as { code?: number }).code === 11000);
}

export function createMongoScoreStore(): LeagueScoreStore {
  return {
    async incrementOnce(key, member, delta, dedupe) {
      if (typeof key !== 'string' || !key.trim()) {
        throw new Error('League score key must be a non-empty string');
      }
      if (typeof member !== 'string' || !member.trim()) {
        throw new Error('League score member must be a non-empty string');
      }
      if (!dedupe || typeof dedupe.setKey !== 'string' || !dedupe.setKey.trim() || typeof dedupe.id !== 'string' || !dedupe.id.trim()) {
        throw new Error('League score dedupe setKey and id must be non-empty strings');
      }
      if (typeof delta !== 'number' || !Number.isFinite(delta)) {
        throw new RangeError('League score delta must be a finite number');
      }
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
      if (mongoose.connection?.readyState !== 1) return;
      const uniqueMembers = Array.from(new Set(members.filter((m): m is string => typeof m === 'string' && m.trim().length > 0)));
      if (uniqueMembers.length === 0) return;
      for (let i = 0; i < uniqueMembers.length; i += BATCH_SIZE) {
        const chunk = uniqueMembers.slice(i, i + BATCH_SIZE);
        await LeagueScoreRowModel.bulkWrite(
          chunk.map((member) => ({
            updateOne: {
              filter: { boardKey: key, member },
              update: { $setOnInsert: { score: 0, expiresAt: null } },
              upsert: true,
            },
          })),
          { ordered: false }
        );
      }
    },

    async replace(key, entries) {
      const validEntries = entries.filter(
        (entry) => typeof entry.member === 'string' && entry.member.trim().length > 0 && typeof entry.score === 'number' && Number.isFinite(entry.score),
      );
      if (validEntries.length !== entries.length) {
        throw new RangeError('League score replace entries must have non-empty members and finite scores');
      }
      if (mongoose.connection?.readyState !== 1) return;
      await LeagueScoreRowModel.deleteMany({ boardKey: key });
      for (let i = 0; i < validEntries.length; i += BATCH_SIZE) {
        const chunk = validEntries.slice(i, i + BATCH_SIZE);
        await LeagueScoreRowModel.insertMany(
          chunk.map(({ member, score }) => ({ boardKey: key, member, score, expiresAt: null })),
          { ordered: false }
        );
      }
    },

    async remove(key, member) {
      if (typeof member !== 'string' || !member.trim() || mongoose.connection?.readyState !== 1) return;
      await LeagueScoreRowModel.deleteOne({ boardKey: key, member });
    },

    async removeMany(key, members) {
      if (mongoose.connection?.readyState !== 1) return;
      const uniqueMembers = Array.from(new Set(members.filter((m): m is string => typeof m === 'string' && m.trim().length > 0)));
      if (uniqueMembers.length === 0) return;
      for (let i = 0; i < uniqueMembers.length; i += BATCH_SIZE) {
        await LeagueScoreRowModel.deleteMany({ boardKey: key, member: { $in: uniqueMembers.slice(i, i + BATCH_SIZE) } });
      }
    },

    async ranked(key, start, stop) {
      if (!Number.isInteger(start) || !Number.isInteger(stop)) {
        throw new RangeError('League score ranked bounds must be integers');
      }
      if (mongoose.connection?.readyState !== 1) return [];
      if (stop >= 0 && stop < start) return [];
      const limit = stop < 0 ? 0 : Math.max(0, stop - start + 1);
      const rows = await LeagueScoreRowModel.find({ boardKey: key })
        .sort({ score: -1, member: 1 })
        .skip(Math.max(0, start))
        .limit(limit)
        .lean();
      return rows
        .filter((r) => typeof r.member === 'string' && typeof r.score === 'number' && Number.isFinite(r.score))
        .map((r) => ({ member: r.member, score: r.score }));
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
