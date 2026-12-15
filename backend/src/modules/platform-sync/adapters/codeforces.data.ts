import { logger } from '../../../shared/logger.js';
import { fetchWithRetry } from './http.js';
import type { FetchedPlatformStats } from './types.js';

interface CodeforcesUserInfo {
  handle: string;
  rating?: number;
  maxRating?: number;
  rank?: string;
  maxRank?: string;
  contribution?: number;
  friendOfCount?: number;
  avatar?: string;
  organization?: string;
  registrationTimeSeconds?: number;
}

interface CodeforcesRatingChange {
  contestId: number;
  contestName: string;
  handle: string;
  rank: number;
  ratingUpdateTimeSeconds: number;
  oldRating: number;
  newRating: number;
}

interface CodeforcesProblem {
  contestId?: number;
  index?: string;
  name?: string;
  type?: string;
  rating?: number;
}

export interface CodeforcesRatingBands {
  '800-1100': number;
  '1200-1400': number;
  '1500-1700': number;
  '1800+': number;
  unrated: number;
}

interface CodeforcesSubmissionBackend {
  id: number;
  contestId?: number;
  problem?: CodeforcesProblem;
  verdict?: string;
  language?: string;
  creationTimeSeconds?: number;
}

export async function fetchStatsData(username: string): Promise<FetchedPlatformStats> {
  const res = await fetchWithRetry(
    `https://codeforces.com/api/user.info?handles=${encodeURIComponent(username)}`
  );

  if (!res.ok) throw new Error(`Codeforces API error (${res.status})`);

  const json = await res.json() as { status: string; result?: unknown[] };
  if (json.status !== 'OK' || !json.result?.[0]) throw new Error('Codeforces user not found');

  const user = json.result[0] as CodeforcesUserInfo;

  // Fetch rating history
  let totalContests = 0;
  let ratingHistory: CodeforcesRatingChange[] = [];
  try {
    const ratingRes = await fetchWithRetry(
      `https://codeforces.com/api/user.rating?handle=${encodeURIComponent(username)}`
    );
    if (ratingRes.ok) {
      const ratingData = await ratingRes.json() as { status: string; result?: CodeforcesRatingChange[] };
      if (ratingData.status === 'OK' && ratingData.result) {
        totalContests = ratingData.result.length;
        ratingHistory = ratingData.result;
      }
    }
  } catch (err) {
    logger.debug('[sync] Optional codeforces rating fetch failed', { username, error: err instanceof Error ? err.message : String(err) });
  }

  // Count unique solved problems and native rating bands
  const { totalSolved: uniqueSolved, ratingBands } = await fetchUniqueSolvedProblems(username);

  const rawData: Record<string, unknown> = {
    handle: user.handle,
    maxRating: user.maxRating ?? null,
    maxRank: user.maxRank ?? null,
    contribution: user.contribution ?? null,
    friendOfCount: user.friendOfCount ?? null,
    avatar: user.avatar ?? null,
    organization: user.organization ?? null,
    registrationTimeSeconds: user.registrationTimeSeconds ?? null,
    ratingHistory: ratingHistory.slice(-10),
    ratingBands,
  };

  return {
    username,
    totalSolved: uniqueSolved,
    easySolved: 0,
    mediumSolved: 0,
    hardSolved: 0,
    rating: (user.rating as number) ?? null,
    rank: (user.rank as string) ?? null,
    totalContests,
    rawData,
  };
}

// A partial count must never be returned: it would be stored as the user's solved total.
async function fetchUniqueSolvedProblems(handle: string): Promise<{ totalSolved: number; ratingBands: CodeforcesRatingBands }> {
  const solvedProblems = new Set<string>();
  const ratingBands: CodeforcesRatingBands = {
    '800-1100': 0,
    '1200-1400': 0,
    '1500-1700': 0,
    '1800+': 0,
    unrated: 0,
  };
  let from = 1;
  const count = 5000;

  while (true) {
    const url = `https://codeforces.com/api/user.status?handle=${encodeURIComponent(handle)}&from=${from}&count=${count}`;
    const res = await fetchWithRetry(url);

    if (!res.ok) throw new Error(`Codeforces solved count API error (${res.status}) at from=${from}`);

    const data = await res.json() as { status: string; result?: CodeforcesSubmissionBackend[] };
    if (data.status !== 'OK' || !Array.isArray(data.result)) {
      throw new Error(`Invalid Codeforces solved count response at from=${from}`);
    }

    for (const submission of data.result) {
      if (submission.verdict === 'OK' && submission.problem) {
        const key = `${submission.problem.contestId ?? 'na'}-${submission.problem.index ?? submission.problem.name ?? 'na'}`;
        if (!solvedProblems.has(key)) {
          solvedProblems.add(key);
          const rating = submission.problem.rating;
          if (typeof rating !== 'number' || rating <= 0) ratingBands.unrated++;
          else if (rating <= 1100) ratingBands['800-1100']++;
          else if (rating <= 1400) ratingBands['1200-1400']++;
          else if (rating <= 1700) ratingBands['1500-1700']++;
          else ratingBands['1800+']++;
        }
      }
    }

    if (data.result.length < count) {
      break;
    }

    from += count;
  }

  return { totalSolved: solvedProblems.size, ratingBands };
}
