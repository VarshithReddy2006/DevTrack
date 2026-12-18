import { isObjectIdOrHexString, Types } from 'mongoose';
import { env } from '../../../../config/env.js';
import { ConnectedPlatform } from '../../../../db/models/connectedPlatform.model.js';
import { DsaProblem } from '../../../../db/models/dsaProblem.model.js';
import { DsaSubmission } from '../../../../db/models/dsaSubmission.model.js';
import { PlatformStats } from '../../../../db/models/platformStats.model.js';
import { dsaProblemIdentity } from '../../../dsa/dsa-problem-identity.js';
import { getCp31Catalog } from './cp31Catalog.js';
import type {
  Cp31Catalog,
  Cp31LearnerGroup,
  Cp31SheetResponse,
  Cp31SyncState,
} from './cp31.types.js';

export const CP31_ATTRIBUTION = {
  creator: 'Priyansh Agarwal',
  organization: 'TLE Eliminators',
  officialSheetUrl: 'https://www.tle-eliminators.com/cp-sheet',
  announcementUrl: 'https://codeforces.com/blog/entry/139079',
} as const;

const TLE_PRIME_DISCLOSURE =
  'Affiliate link: DevTrack may earn a commission if you enroll in TLE Prime through this link. The CP-31 sheet and Codeforces problem links remain direct and free.';

function resolveAffiliateConfig(rawUrl: string | undefined) {
  const trimmed = rawUrl?.trim() ?? '';
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    return {
      url: parsed.toString(),
      disclosure: TLE_PRIME_DISCLOSURE,
    };
  } catch {
    return null;
  }
}

export class Cp31Service {
  async getSheetForUser(
    userId: string,
    options?: { catalog?: Cp31Catalog; affiliateUrl?: string }
  ): Promise<Cp31SheetResponse> {
    const catalog = options?.catalog ?? getCp31Catalog();
    const affiliateUrl = options?.affiliateUrl ?? env.TLE_PRIME_AFFILIATE_URL;

    const { solvedKeys, syncState } = await this.resolveUserCodeforcesProgress(userId);

    const groups: Cp31LearnerGroup[] = catalog.groups.map((group) => {
      const problems = group.problems.map((problem) => ({
        order: problem.order,
        contestId: problem.contestId,
        index: problem.index,
        problemKey: problem.problemKey,
        title: problem.title,
        url: problem.url,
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
    syncState: Cp31SyncState;
  }> {
    if (!isObjectIdOrHexString(userId)) {
      return {
        solvedKeys: new Set(),
        syncState: {
          status: 'unlinked',
          progressAvailable: false,
          handle: null,
          lastSyncedAt: null,
          syncError: null,
          indexedSolvedCount: 0,
          reportedSolvedCount: null,
        },
      };
    }

    const owner = new Types.ObjectId(userId);
    const [connection, stats, acceptedSubmissions, cfProblems] = await Promise.all([
      ConnectedPlatform.findOne({ userId: owner, platformName: 'codeforces' })
        .select('isConnected username lastSyncedAt syncStatus syncError')
        .lean(),
      PlatformStats.findOne({ userId: owner, platformName: 'codeforces' })
        .select('username totalSolved fetchedAt')
        .lean(),
      DsaSubmission.find({ userId: owner, platform: 'codeforces', status: 'accepted' })
        .select('problemId')
        .lean(),
      DsaProblem.find({ userId: owner, platform: 'codeforces' })
        .select('platform externalId url problemKey status')
        .lean(),
    ]);

    const handle = connection?.username?.trim() || null;
    const isLinked = Boolean(connection?.isConnected && handle);

    if (!isLinked) {
      return {
        solvedKeys: new Set(),
        syncState: {
          status: 'unlinked',
          progressAvailable: false,
          handle: null,
          lastSyncedAt: null,
          syncError: null,
          indexedSolvedCount: 0,
          reportedSolvedCount: null,
        },
      };
    }

    const acceptedProblemIds = new Set(acceptedSubmissions.map((s) => s.problemId.toString()));
    const solvedKeys = new Set<string>();
    for (const problem of cfProblems) {
      const isSolved = problem.status === 'solved' || acceptedProblemIds.has(problem._id.toString());
      if (!isSolved) continue;
      const key =
        problem.problemKey ??
        dsaProblemIdentity({
          platform: 'codeforces',
          externalId: problem.externalId,
          url: problem.url,
        }).key;
      if (key && key.startsWith('codeforces:')) {
        solvedKeys.add(key);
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

    if (connection?.syncStatus === 'error') {
      const hasAnyHistory = Boolean(lastSyncedAt || indexedSolvedCount > 0);
      return {
        solvedKeys: hasAnyHistory ? solvedKeys : new Set(),
        syncState: {
          status: 'sync_error',
          progressAvailable: hasAnyHistory,
          handle,
          lastSyncedAt,
          syncError: connection.syncError ?? 'Codeforces sync failed.',
          indexedSolvedCount,
          reportedSolvedCount,
        },
      };
    }

    if (!lastSyncedAt && indexedSolvedCount === 0) {
      return {
        solvedKeys: new Set(),
        syncState: {
          status: 'first_sync_pending',
          progressAvailable: false,
          handle,
          lastSyncedAt: null,
          syncError: null,
          indexedSolvedCount: 0,
          reportedSolvedCount,
        },
      };
    }

    // Codeforces initial submission sync only fetches the last 364 days, while
    // PlatformStats.totalSolved counts full account solves. Surface incomplete history.
    if (reportedSolvedCount !== null && reportedSolvedCount > indexedSolvedCount) {
      return {
        solvedKeys,
        syncState: {
          status: 'incomplete_history',
          progressAvailable: true,
          handle,
          lastSyncedAt,
          syncError: null,
          indexedSolvedCount,
          reportedSolvedCount,
        },
      };
    }

    return {
      solvedKeys,
      syncState: {
        status: 'ready',
        progressAvailable: true,
        handle,
        lastSyncedAt,
        syncError: null,
        indexedSolvedCount,
        reportedSolvedCount,
      },
    };
  }
}

export const cp31Service = new Cp31Service();
