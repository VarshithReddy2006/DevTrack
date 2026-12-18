import { isObjectIdOrHexString, Types } from 'mongoose';
import { env } from '../../../../config/env.js';
import { ConnectedPlatform } from '../../../../db/models/connectedPlatform.model.js';
import { DsaProblem } from '../../../../db/models/dsaProblem.model.js';
import { DsaSubmission } from '../../../../db/models/dsaSubmission.model.js';
import { PlatformStats } from '../../../../db/models/platformStats.model.js';
import { dsaProblemIdentity } from '../../../dsa/dsa-problem-identity.js';
import { codeforcesAdapter } from '../../../platform-sync/adapters/codeforces.adapter.js';
import { persistSubmissions } from '../../../platform-sync/sync.persistence.js';
import { getCp31Catalog } from './cp31Catalog.js';
import type {
  Cp31Catalog,
  Cp31LearnerGroup,
  Cp31SheetResponse,
  Cp31ProblemSyncResponse,
  Cp31SyncState,
} from './cp31.types.js';

export const CP31_ATTRIBUTION = {
  creator: 'Priyansh Agarwal',
  organization: 'TLE Eliminators',
  partnerName: 'TLE Eliminators (CP-31)',
  isAffiliated: true,
  affiliationStatement:
    'DevTrack is officially affiliated with CP-31 by TLE Eliminators (curated by Priyansh Agarwal).',
  officialSheetUrl: 'https://www.tle-eliminators.com/cp-sheet',
  announcementUrl: 'https://codeforces.com/blog/entry/139079',
} as const;

const TLE_PRIME_DISCLOSURE =
  'Affiliate partner link: DevTrack is affiliated with TLE Eliminators (CP-31) and may earn a commission on enrollments through this link. The CP-31 sheet and Codeforces problem links remain direct and free.';

function resolveAffiliateConfig(rawUrl: string | undefined) {
  const trimmed = rawUrl?.trim() ?? '';
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    return {
      url: parsed.toString(),
      label: 'Explore TLE Eliminators & TLE Prime',
      disclosure: TLE_PRIME_DISCLOSURE,
    };
  } catch {
    return null;
  }
}

export class Cp31Service {
  async syncProblem(userId: string, problemKey: string): Promise<Cp31ProblemSyncResponse> {
    const problem = getCp31Catalog().groups.flatMap((group) => group.problems)
      .find((entry) => entry.problemKey === problemKey);
    if (!problem) throw Object.assign(new Error('CP-31 problem not found'), { statusCode: 404 });

    const account = { userId: new Types.ObjectId(userId), platformName: 'codeforces', isConnected: true };
    const connection = await ConnectedPlatform.findOne(account).select('username').lean();
    const handle = connection?.username?.trim();
    if (!connection || !handle) throw Object.assign(new Error('Link your Codeforces handle first'), { statusCode: 409 });

    const { submitted, pendingVerdict, submissions } = await codeforcesAdapter.fetchProblemSubmissions(
      handle, problem.contestId, problem.index,
    );
    if (!await ConnectedPlatform.exists({ ...account, _id: connection._id, username: connection.username })) {
      throw Object.assign(new Error('Your linked Codeforces account changed. Try syncing again.'), { statusCode: 409 });
    }
    if (submissions.length) await persistSubmissions(userId, submissions, handle);
    const hasAccepted = submissions.some((entry) => entry.status === 'accepted');
    const verdictStatus = hasAccepted
      ? 'accepted'
      : pendingVerdict
        ? 'pending'
        : submitted
          ? 'attempted'
          : 'none';
    return { submitted, solved: hasAccepted, verdictStatus };
  }

  async getSheetForUser(
    userId: string,
    options?: { catalog?: Cp31Catalog; affiliateUrl?: string }
  ): Promise<Cp31SheetResponse> {
    const catalog = options?.catalog ?? getCp31Catalog();
    const affiliateUrl = options?.affiliateUrl ?? env.TLE_PRIME_AFFILIATE_URL;

    const { solvedKeys, submittedKeys, syncState } = await this.resolveUserCodeforcesProgress(userId);

    const groups: Cp31LearnerGroup[] = catalog.groups.map((group) => {
      const problems = group.problems.map((problem) => ({
        order: problem.order,
        contestId: problem.contestId,
        index: problem.index,
        problemKey: problem.problemKey,
        title: problem.title,
        url: problem.url,
        submitted: syncState.status !== 'unlinked' && submittedKeys.has(problem.problemKey),
        solved: syncState.progressAvailable ? solvedKeys.has(problem.problemKey) : false,
      }));

      return {
        rating: group.rating,
        solvedCount: syncState.progressAvailable
          ? problems.filter((p) => p.solved).length
          : null,
        totalCount: problems.length,
        problems,
      };
    });

    const totalProblems = groups.reduce((sum, g) => sum + g.totalCount, 0);
    const totalSolved = syncState.progressAvailable
      ? groups.reduce((sum, g) => sum + (g.solvedCount ?? 0), 0)
      : null;

    return {
      catalogMode: catalog.catalogMode,
      catalogVersion: catalog.version,
      attribution: { ...CP31_ATTRIBUTION },
      tlePrimeAffiliate: resolveAffiliateConfig(affiliateUrl),
      syncState,
      totalSolved,
      totalProblems,
      groups,
    };
  }

  private async resolveUserCodeforcesProgress(userId: string): Promise<{
    solvedKeys: Set<string>;
    submittedKeys: Set<string>;
    syncState: Cp31SyncState;
  }> {
    const syncIntervalHours = env.CODEFORCES_SYNC_INTERVAL_HOURS;
    if (!isObjectIdOrHexString(userId)) {
      return {
        solvedKeys: new Set(),
        submittedKeys: new Set(),
        syncState: {
          status: 'unlinked',
          progressAvailable: false,
          handle: null,
          lastSyncedAt: null,
          nextSyncAt: null,
          syncIntervalHours,
          historyBackfillStatus: 'idle',
          syncError: null,
          indexedSolvedCount: 0,
          reportedSolvedCount: null,
        },
      };
    }

    const owner = new Types.ObjectId(userId);
    const connection = await ConnectedPlatform.findOne({ userId: owner, platformName: 'codeforces' })
      .select('isConnected username lastSyncedAt syncStatus syncError historyBackfillStatus')
      .lean();

    const handle = connection?.username?.trim() || null;
    const isLinked = Boolean(connection?.isConnected && handle);

    if (!isLinked) {
      return {
        solvedKeys: new Set(),
        submittedKeys: new Set(),
        syncState: {
          status: 'unlinked',
          progressAvailable: false,
          handle: null,
          lastSyncedAt: null,
          nextSyncAt: null,
          syncIntervalHours,
          historyBackfillStatus: 'idle',
          syncError: null,
          indexedSolvedCount: 0,
          reportedSolvedCount: null,
        },
      };
    }

    const normalizedHandle = handle!.toLowerCase();
    const handleScope = {
      $or: [
        { platformHandle: normalizedHandle },
        { platformHandle: null },
        { platformHandle: { $exists: false } },
      ],
    };

    const [stats, acceptedSubmissions, cfProblems] = await Promise.all([
      PlatformStats.findOne({ userId: owner, platformName: 'codeforces' })
        .select('username totalSolved fetchedAt')
        .lean(),
      DsaSubmission.find({ userId: owner, platform: 'codeforces', status: 'accepted', ...handleScope })
        .select('problemId')
        .lean(),
      DsaProblem.find({ userId: owner, platform: 'codeforces', ...handleScope })
        .select('platform externalId url problemKey status submissionCount')
        .lean(),
    ]);

    const acceptedProblemIds = new Set(acceptedSubmissions.map((s) => s.problemId.toString()));
    const solvedKeys = new Set<string>();
    const submittedKeys = new Set<string>();
    for (const problem of cfProblems) {
      const isSolved = problem.status === 'solved' || acceptedProblemIds.has(problem._id.toString());
      const key =
        problem.problemKey ??
        dsaProblemIdentity({
          platform: 'codeforces',
          externalId: problem.externalId,
          url: problem.url,
        }).key;
      if (key && key.startsWith('codeforces:')) {
        if (isSolved) solvedKeys.add(key);
        if (problem.submissionCount > 0 || acceptedProblemIds.has(problem._id.toString())) submittedKeys.add(key);
      }
    }

    const matchingStats =
      stats && stats.username.toLowerCase() === handle!.toLowerCase() ? stats : null;
    const reportedSolvedCount =
      typeof matchingStats?.totalSolved === 'number' ? matchingStats.totalSolved : null;
    const indexedSolvedCount = solvedKeys.size;
    const lastSyncedAt = connection?.lastSyncedAt
      ? connection.lastSyncedAt.toISOString()
      : null;
    const nextSyncAt = connection?.lastSyncedAt
      ? new Date(connection.lastSyncedAt.getTime() + syncIntervalHours * 3_600_000).toISOString()
      : null;
    const historyBackfillStatus = connection?.historyBackfillStatus ?? 'idle';

    if (connection?.syncStatus === 'error') {
      const hasAnyHistory = Boolean(lastSyncedAt || indexedSolvedCount > 0);
      return {
        solvedKeys: hasAnyHistory ? solvedKeys : new Set(),
        submittedKeys,
        syncState: {
          status: 'sync_error',
          progressAvailable: hasAnyHistory,
          handle,
          lastSyncedAt,
          nextSyncAt,
          syncIntervalHours,
          historyBackfillStatus,
          syncError: connection.syncError ?? 'Codeforces sync failed.',
          indexedSolvedCount,
          reportedSolvedCount,
        },
      };
    }

    if (!lastSyncedAt && indexedSolvedCount === 0) {
      return {
        solvedKeys: new Set(),
        submittedKeys,
        syncState: {
          status: 'first_sync_pending',
          progressAvailable: false,
          handle,
          lastSyncedAt: null,
          nextSyncAt: null,
          syncIntervalHours,
          historyBackfillStatus,
          syncError: null,
          indexedSolvedCount: 0,
          reportedSolvedCount,
        },
      };
    }

    // Surface partial progress when reported solves exceed indexed solves or backfill is incomplete.
    if (
      (reportedSolvedCount !== null && reportedSolvedCount > indexedSolvedCount) ||
      historyBackfillStatus === 'partial'
    ) {
      return {
        solvedKeys,
        submittedKeys,
        syncState: {
          status: 'incomplete_history',
          progressAvailable: true,
          handle,
          lastSyncedAt,
          nextSyncAt,
          syncIntervalHours,
          historyBackfillStatus,
          syncError: null,
          indexedSolvedCount,
          reportedSolvedCount,
        },
      };
    }

    return {
      solvedKeys,
      submittedKeys,
      syncState: {
        status: 'ready',
        progressAvailable: true,
        handle,
        lastSyncedAt,
        nextSyncAt,
        syncIntervalHours,
        historyBackfillStatus,
        syncError: null,
        indexedSolvedCount,
        reportedSolvedCount,
      },
    };
  }
}

export const cp31Service = new Cp31Service();
