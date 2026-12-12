import { isObjectIdOrHexString } from 'mongoose';
import { DsaCurriculumProgress } from '../../../../db/models/dsaCurriculumProgress.model.js';
import { DsaPatternMastery } from '../../../../db/models/dsaPatternMastery.model.js';
import { DsaAssessmentSession } from '../../../../db/models/dsaAssessmentSession.model.js';
import { DsaProblem } from '../../../../db/models/dsaProblem.model.js';
import { ALL_PROBLEMS, CURRICULUM_VERSION } from './index.js';
import { computePatternMasteryForUser } from '../scoring/PatternMasteryEngine.js';

function normalizeKey(raw: string): string {
  return raw
    .replace(/^(?:leetcode|codeforces|codechef|striver):/i, '')
    .replace(/\([^)]*\)/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const MATCH_LOOKUP = new Map<string, string>();
for (const problem of ALL_PROBLEMS) {
  MATCH_LOOKUP.set(normalizeKey(problem.id), problem.id);
  MATCH_LOOKUP.set(normalizeKey(problem.title), problem.id);
  for (const alias of problem.aliases ?? []) {
    MATCH_LOOKUP.set(normalizeKey(alias), problem.id);
  }
}

export function matchExternalProblemToCanonicalId(titleOrSlug: string): string | null {
  const norm = normalizeKey(titleOrSlug);
  if (!norm) return null;
  return MATCH_LOOKUP.get(norm) ?? null;
}

/**
 * Maps solved external platform problems (DsaProblem) into DsaCurriculumProgress
 * without duplicate counting and preserving existing manual completions.
 */
export async function syncExternalSolvesToCurriculum(userId: string): Promise<void> {
  if (!isObjectIdOrHexString(userId)) return;
  const solvedProblems = await DsaProblem.find({
    userId,
    status: 'solved',
  })
    .select('title externalId problemKey platform solvedAt lastSubmittedAt')
    .lean();

  if (solvedProblems.length === 0) return;

  const existingProgress = await DsaCurriculumProgress.find({ userId })
    .select('canonicalProblemId status source')
    .lean();
  const existingMap = new Map(existingProgress.map((p) => [p.canonicalProblemId, p]));

  const bulkOps: any[] = [];
  const seenCanonical = new Set<string>();

  for (const ext of solvedProblems) {
    const canonicalId =
      matchExternalProblemToCanonicalId(ext.title) ??
      matchExternalProblemToCanonicalId(ext.externalId ?? '') ??
      matchExternalProblemToCanonicalId(ext.problemKey ?? '');

    if (!canonicalId || seenCanonical.has(canonicalId)) continue;
    seenCanonical.add(canonicalId);

    const existing = existingMap.get(canonicalId);
    // Preserve manual / assessment completions and avoid overwriting already-solved entries
    if (existing && (existing.status === 'solved' || existing.source === 'manual' || existing.source === 'assessment')) {
      continue;
    }

    const source =
      ext.platform === 'leetcode' || ext.platform === 'codeforces' || ext.platform === 'codechef'
        ? ext.platform
        : 'manual';

    bulkOps.push({
      updateOne: {
        filter: { userId, canonicalProblemId: canonicalId },
        update: {
          $setOnInsert: {
            userId,
            curriculumVersion: CURRICULUM_VERSION,
            canonicalProblemId: canonicalId,
            hintUsedCount: 0,
            solvedIndependently: false,
            attemptCount: 1,
          },
          $set: {
            status: 'solved',
            source,
            lastPracticedAt: ext.solvedAt ?? ext.lastSubmittedAt ?? new Date(),
          },
        },
        upsert: true,
      },
    });
  }

  if (bulkOps.length > 0) {
    await DsaCurriculumProgress.bulkWrite(bulkOps, { ordered: false });
  }
}

export async function recomputeAndPersistPatternMastery(userId: string) {
  const [progressList, assessmentSessions] = await Promise.all([
    DsaCurriculumProgress.find({ userId }).lean(),
    DsaAssessmentSession.find({ userId }).lean(),
  ]);

  const computed = computePatternMasteryForUser(progressList, assessmentSessions);

  const bulkOps = computed.map((item) => ({
    updateOne: {
      filter: { userId, patternId: item.patternId },
      update: {
        $set: {
          userId,
          curriculumVersion: CURRICULUM_VERSION,
          ...item,
        },
      },
      upsert: true,
    },
  }));

  if (bulkOps.length > 0) {
    await DsaPatternMastery.bulkWrite(bulkOps, { ordered: false });
  }

  return { progressList, assessmentSessions, computed };
}
