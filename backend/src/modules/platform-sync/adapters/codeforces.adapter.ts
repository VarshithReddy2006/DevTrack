import { logger } from '../../../shared/logger.js';
import { circuitBreakers } from '../../../shared/circuit-breaker/circuitBreaker.js';
import { BasePlatformAdapter } from './BasePlatformAdapter.js';
import { fetchStatsData, fetchStatsDataWithHistory } from './codeforces.data.js';
import { fetchWithRetry } from './http.js';
import type { AdapterSyncResult, PlatformSubmission, PlatformContest, PlatformStats } from './types.js';

interface CodeforcesSubmission {
  id?: number;
  creationTimeSeconds?: number;
  verdict?: string;
  programmingLanguage?: string;
  language?: string;
  problem?: { contestId?: number; index?: string; name?: string; rating?: number; tags?: unknown[] };
}

async function fetchSubmissionPage(method: string, params: URLSearchParams): Promise<CodeforcesSubmission[]> {
  const response = await fetchWithRetry(`https://codeforces.com/api/${method}?${params}`);
  if (!response.ok) throw new Error(`Codeforces submissions API error (${response.status})`);
  const data = await response.json() as { status: string; result?: CodeforcesSubmission[] };
  if (data.status !== 'OK' || !Array.isArray(data.result)) throw new Error('Invalid Codeforces submissions response');
  return data.result;
}

function normalizeSubmission(row: CodeforcesSubmission, submittedAt: Date): PlatformSubmission | null {
  if (row.id == null || !row.verdict || row.verdict === 'TESTING' || !row.problem || !Number.isFinite(submittedAt.getTime())) return null;
  const { problem } = row;
  const status = row.verdict === 'OK' ? 'accepted' : row.verdict === 'TIME_LIMIT_EXCEEDED' ? 'time_limit'
    : row.verdict === 'RUNTIME_ERROR' ? 'runtime_error' : row.verdict === 'COMPILATION_ERROR' ? 'compilation_error' : 'wrong_answer';
  return {
    externalId: String(row.id),
    problemExternalId: `${problem.contestId ?? 'na'}-${problem.index ?? 'na'}`,
    problemUrl: problem.contestId ? `https://codeforces.com/problemset/problem/${problem.contestId}/${problem.index}` : 'https://codeforces.com',
    category: 'Competitive', platform: 'codeforces', title: problem.name ?? 'Unknown',
    difficulty: !problem.rating ? 'unknown' : problem.rating <= 1200 ? 'easy' : problem.rating <= 1800 ? 'medium' : 'hard',
    tags: Array.isArray(problem.tags) ? problem.tags.filter((t): t is string => typeof t === 'string') : [],
    status, submittedAt, language: row.programmingLanguage ?? row.language ?? 'unknown',
  };
}

export class CodeforcesAdapter extends BasePlatformAdapter {
  readonly platform = 'codeforces' as const;
  protected profileUrl(username: string): string { return `https://codeforces.com/profile/${encodeURIComponent(username)}`; }
  async fetchStats(username: string) {
    return { ...await fetchStatsData(username), platform: this.platform, fetchedAt: new Date() };
  }

  override async sync(username: string, since?: Date): Promise<AdapterSyncResult> {
    const start = Date.now();
    try {
      return await circuitBreakers[this.platform].execute(async () => {
        const { stats: rawStats, solvedProblems } = await fetchStatsDataWithHistory(username);
        const stats: PlatformStats = { ...rawStats, platform: this.platform, fetchedAt: new Date() };
        const [submissions, contests, profile] = await Promise.all([
          this.fetchSubmissions(username, since),
          this.fetchContests(username, stats),
          this.fetchProfile(username),
        ]);
        return {
          success: true,
          stats,
          submissions,
          historicalSolvedProblems: solvedProblems,
          contests,
          profile,
          newCount: submissions.length,
          durationMs: Date.now() - start,
        };
      });
    } catch (error) {
      logger.warn(`[${this.platform}-adapter] Sync failed`, { error });
      return {
        success: false,
        submissions: [],
        contests: [],
        stats: this.emptyStats(),
        newCount: 0,
        error: error instanceof Error ? error.message : String(error),
        durationMs: Date.now() - start,
      };
    }
  }
  async fetchSubmissions(username: string, since?: Date): Promise<PlatformSubmission[]> {
    const cutoff = since ? new Date(since) : new Date();
    if (!since) { cutoff.setDate(cutoff.getDate() - 364); cutoff.setHours(0, 0, 0, 0); }
    const submissions: PlatformSubmission[] = [];
    for (let from = 1; ; from += 1000) {
      const rows = await fetchSubmissionPage('user.status', new URLSearchParams({ handle: username, from: String(from), count: '1000' }));
      let reachedCutoff = false;
      for (const row of rows) {
        const submittedAt = new Date(Number(row.creationTimeSeconds) * 1000);
        if (!Number.isFinite(submittedAt.getTime())) continue;
        if (submittedAt < cutoff) { reachedCutoff = true; break; }
        const submission = normalizeSubmission(row, submittedAt);
        if (submission) submissions.push(submission);
      }
      if (reachedCutoff || rows.length < 1000) return submissions;
    }
  }

  async fetchProblemSubmissions(handle: string, contestId: number, index: string) {
    const count = 1000;
    const submissions: PlatformSubmission[] = [];
    let submitted = false;
    let pendingVerdict = false;
    for (let from = 1; ; from += count) {
      const rows = await fetchSubmissionPage('contest.status', new URLSearchParams({
        handle, contestId: String(contestId), from: String(from), count: String(count),
      }));
      for (const row of rows) {
        if (row.problem?.contestId !== contestId || row.problem.index?.toUpperCase() !== index.toUpperCase() || row.id == null) continue;
        submitted = true;
        if (row.verdict === 'TESTING') {
          pendingVerdict = true;
          continue;
        }
        const submission = normalizeSubmission(row, new Date(Number(row.creationTimeSeconds) * 1000));
        if (!submission) continue;
        if (submission.status === 'accepted') {
          submissions.push(submission);
          return { submitted, pendingVerdict: false, submissions };
        }
        // Keep the latest judged attempt while looking for any earlier accepted one.
        if (submissions.length === 0) submissions.push(submission);
      }
      if (rows.length < count) return { submitted, pendingVerdict, submissions };
    }
  }

  async fetchContests(_username: string, stats: PlatformStats): Promise<PlatformContest[]> {
    const rows = (stats.rawData?.ratingHistory ?? []) as Array<{ contestId: number; contestName: string;
      ratingUpdateTimeSeconds: number; rank: number; oldRating: number; newRating: number }>;
    return rows.map(contest => ({ title: contest.contestName, participatedAt: new Date(contest.ratingUpdateTimeSeconds * 1000),
      rank: contest.rank, totalParticipants: null, ratingBefore: contest.oldRating, ratingAfter: contest.newRating,
      ratingChange: contest.newRating - contest.oldRating, url: `https://codeforces.com/contest/${contest.contestId}` }));
  }
}
export const codeforcesAdapter = new CodeforcesAdapter();
