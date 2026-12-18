import { dsaProblemIdentity } from '../../../dsa/dsa-problem-identity.js';
import {
  CP31_GROUP_SIZE,
  CP31_RATINGS,
  Cp31CatalogSchema,
  type Cp31Catalog,
  type Cp31CatalogGroup,
  type Cp31CatalogProblem,
} from './cp31.types.js';
import { CP31_SAMPLE_CATALOG_RAW } from './cp31SampleCatalog.js';

export function buildCp31ProblemKey(contestId: number, index: string): string {
  const normalizedIndex = index.trim().toLowerCase();
  const { key } = dsaProblemIdentity({
    platform: 'codeforces',
    externalId: `${contestId}-${normalizedIndex}`,
  });
  if (!key) {
    throw new Error(`Invalid Codeforces problem identifier: ${contestId}${index}`);
  }
  return key;
}

export function buildCodeforcesProblemUrl(contestId: number, index: string): string {
  return `https://codeforces.com/problemset/problem/${contestId}/${index.trim().toUpperCase()}`;
}

/**
 * Validates and normalizes an imported CP-31 catalog while preserving the
 * 12 rating groups (800..1900) and the official 1..31 ordering within each group.
 */
export function importCp31Catalog(raw: unknown): Cp31Catalog {
  const parsed = Cp31CatalogSchema.parse(raw);

  // Verify all 12 rating groups exist in official ascending order without duplicates
  const seenRatings = new Set<number>();
  for (let i = 0; i < CP31_RATINGS.length; i++) {
    const group = parsed.groups[i];
    const expectedRating = CP31_RATINGS[i];
    if (group.rating !== expectedRating) {
      throw new Error(
        `CP-31 rating group at index ${i} must be ${expectedRating}, got ${group.rating}`
      );
    }
    if (seenRatings.has(group.rating)) {
      throw new Error(`Duplicate CP-31 rating group: ${group.rating}`);
    }
    seenRatings.add(group.rating);
  }

  const seenProblemKeys = new Set<string>();
  const normalizedGroups: Cp31CatalogGroup[] = parsed.groups.map((group) => {
    const normalizedProblems: Cp31CatalogProblem[] = group.problems.map((problem, idx) => {
      const expectedOrder = idx + 1;
      if (problem.order !== expectedOrder) {
        throw new Error(
          `CP-31 group ${group.rating} position ${expectedOrder} has out-of-order entry (${problem.order})`
        );
      }
      const key = buildCp31ProblemKey(problem.contestId, problem.index);
      if (problem.problemKey && problem.problemKey !== key) {
        throw new Error(
          `CP-31 problemKey mismatch for ${problem.contestId}${problem.index}: expected ${key}, got ${problem.problemKey}`
        );
      }
      if (seenProblemKeys.has(key)) {
        throw new Error(`Duplicate CP-31 problem detected: ${key}`);
      }
      seenProblemKeys.add(key);

      return {
        order: problem.order,
        contestId: problem.contestId,
        index: problem.index.trim().toUpperCase(),
        problemKey: key,
        title: problem.title.trim(),
        url: problem.url ?? buildCodeforcesProblemUrl(problem.contestId, problem.index),
        verifiedOfficialCp31: Boolean(problem.verifiedOfficialCp31),
      };
    });

    if (normalizedProblems.length !== CP31_GROUP_SIZE) {
      throw new Error(
        `CP-31 group ${group.rating} must contain ${CP31_GROUP_SIZE} problems`
      );
    }

    return {
      rating: group.rating,
      problems: normalizedProblems,
    };
  });

  return {
    catalogMode: parsed.catalogMode,
    version: parsed.version,
    groups: normalizedGroups,
  };
}

let activeCatalog: Cp31Catalog | null = null;

export function getCp31Catalog(): Cp31Catalog {
  if (!activeCatalog) {
    activeCatalog = importCp31Catalog(CP31_SAMPLE_CATALOG_RAW);
  }
  return activeCatalog;
}
