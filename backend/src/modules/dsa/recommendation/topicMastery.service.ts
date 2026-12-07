// src/modules/dsa/recommendation/topicMastery.service.ts — persists BKT mastery per user/topic and builds recommendations.
import { Types } from 'mongoose';
import { DsaProblem, UserTopicMastery } from '../../../db/models/index.js';
import { isReservedPlatformTopic } from '../dsa.constants.js';
import {
  DEFAULT_BKT_PARAMS,
  DIFFICULTY_BY_LABEL,
  recommendProblems,
  updateMastery,
  type Recommendation,
} from './bktEngine.service.js';

const MAX_CAS_RETRIES = 25;
const CANDIDATE_LIMIT = 500;

export function normalizeTopic(category: string | null | undefined): string | null {
  const topic = (category ?? '').trim().toLowerCase();
  if (!topic || isReservedPlatformTopic(topic)) return null;
  return topic;
}

/**
 * Applies one observed attempt to the user's mastery of a topic and stores the posterior.
 * Uses a compare-and-set on the attempt counter so concurrent submissions do not overwrite each other.
 * Returns the new mastery, or null when the topic is not trackable.
 */
export async function recordAttempt(userId: string, category: string, correct: boolean): Promise<number | null> {
  const topic = normalizeTopic(category);
  if (!topic) return null;
  const userObjId = new Types.ObjectId(userId);
  const now = new Date();

  for (let i = 0; i < MAX_CAS_RETRIES; i++) {
    const current = await UserTopicMastery.findOne({ userId: userObjId, topic }).lean();
    if (!current) {
      const pKnown = updateMastery(DEFAULT_BKT_PARAMS.pInit, correct);
      try {
        await UserTopicMastery.create({
          userId: userObjId, topic, pKnown, attempts: 1, correctCount: correct ? 1 : 0, lastAttemptAt: now,
        });
        return pKnown;
      } catch (err) {
        if ((err as { code?: number }).code === 11000) continue; // lost the insert race, re-read
        throw err;
      }
    }
    const pKnown = updateMastery(current.pKnown, correct);
    const res = await UserTopicMastery.updateOne(
      { _id: current._id, attempts: current.attempts },
      { $set: { pKnown, lastAttemptAt: now }, $inc: { attempts: 1, correctCount: correct ? 1 : 0 } },
    );
    if (res.matchedCount === 1) return pKnown;
    await new Promise((resolve) => setTimeout(resolve, Math.random() * 10 * (i + 1)));
  }
  throw new Error('Topic mastery changed concurrently; retry the attempt');
}

export async function getMasteryByTopic(userId: string): Promise<Record<string, number>> {
  const rows = await UserTopicMastery.find({ userId: new Types.ObjectId(userId) }).select('topic pKnown').lean();
  return Object.fromEntries(rows.map((r) => [r.topic, r.pKnown]));
}

/** Up to `limit` unsolved/attempted/revisit problems aimed at a 65-75% predicted solve probability. */
export async function getRecommendations(userId: string, limit = 3): Promise<Recommendation[]> {
  const [problems, mastery] = await Promise.all([
    DsaProblem.find({ userId: new Types.ObjectId(userId), status: { $in: ['unsolved', 'attempted', 'revisit'] } })
      .select('_id category difficulty')
      .sort({ _id: 1 })
      .limit(CANDIDATE_LIMIT)
      .lean(),
    getMasteryByTopic(userId),
  ]);
  const candidates = problems.flatMap((p) => {
    const topic = normalizeTopic(p.category);
    if (!topic) return [];
    return [{ id: p._id.toString(), topic, difficulty: DIFFICULTY_BY_LABEL[p.difficulty] ?? 0.5 }];
  });
  return recommendProblems(candidates, mastery, limit);
}
