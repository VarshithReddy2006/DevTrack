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
const MAX_RECOMMENDATION_LIMIT = 100;

function parseUserObjectId(userId: string): Types.ObjectId {
  if (!Types.ObjectId.isValid(userId)) {
    throw Object.assign(new Error('Invalid userId for topic mastery'), { statusCode: 400 });
  }
  return new Types.ObjectId(userId);
}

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
  const userObjId = parseUserObjectId(userId);
  const topic = normalizeTopic(category);
  if (!topic) return null;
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
    const prior =
      typeof current.pKnown === 'number' && Number.isFinite(current.pKnown) && current.pKnown >= 0 && current.pKnown <= 1
        ? current.pKnown
        : DEFAULT_BKT_PARAMS.pInit;
    const pKnown = updateMastery(prior, correct);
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
  const userObjId = parseUserObjectId(userId);
  const rows = await UserTopicMastery.find({ userId: userObjId }).select('topic pKnown').lean();
  return Object.fromEntries(
    rows.map((r) => [
      r.topic,
      typeof r.pKnown === 'number' && Number.isFinite(r.pKnown) ? r.pKnown : DEFAULT_BKT_PARAMS.pInit,
    ]),
  );
}

/** Up to `limit` unsolved/attempted/revisit problems aimed at a 65-75% predicted solve probability. */
export async function getRecommendations(userId: string, limit = 3): Promise<Recommendation[]> {
  const userObjId = parseUserObjectId(userId);
  const safeLimit = Number.isFinite(limit)
    ? Math.min(MAX_RECOMMENDATION_LIMIT, Math.max(0, Math.floor(limit)))
    : 3;
  const [problems, mastery] = await Promise.all([
    DsaProblem.find({ userId: userObjId, status: { $in: ['unsolved', 'attempted', 'revisit'] } })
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
  return recommendProblems(candidates, mastery, safeLimit);
}
