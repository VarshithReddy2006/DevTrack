import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { ConnectedPlatform } from '../../../db/models/connectedPlatform.model.js';
import { DsaProblem } from '../../../db/models/dsaProblem.model.js';
import { DsaSubmission } from '../../../db/models/dsaSubmission.model.js';
import { PlatformStats } from '../../../db/models/platformStats.model.js';
import { dsaProblemIdentity } from '../../../modules/dsa/dsa-problem-identity.js';
import { codeforcesAdapter } from '../../../modules/platform-sync/adapters/codeforces.adapter.js';
import { connectPlatformAccount } from '../../../modules/platform-sync/platform-connection.service.js';
import { persistHistoricalSolvedProblems } from '../../../modules/platform-sync/sync.persistence.js';
import { syncPlatform } from '../../../modules/platform-sync/sync.service.js';
import {
  CP31_GROUP_SIZE,
  CP31_RATINGS,
} from '../../../modules/readiness/dsa/cp31/cp31.types.js';
import {
  buildCp31ProblemKey,
  getCp31Catalog,
  importCp31Catalog,
  validateCp31CatalogAgainstCodeforces,
} from '../../../modules/readiness/dsa/cp31/cp31Catalog.js';
import { cp31Service } from '../../../modules/readiness/dsa/cp31/cp31.service.js';

vi.mock('../../../modules/revision/cardGenerator.service.js', () => ({
  enqueueSubmissionEvaluation: vi.fn().mockResolvedValue(undefined),
}));

describe('CP-31 catalog & readiness service', () => {
  it('persists a checked attempt and promotes a later accepted verdict without duplicating it', async () => {
    const owner = new Types.ObjectId();
    const userId = owner.toHexString();
    const problem = getCp31Catalog().groups[0].problems[0];
    await expect(cp31Service.syncProblem(userId, problem.problemKey)).rejects.toMatchObject({ statusCode: 409 });
    await ConnectedPlatform.create({
      userId: owner, platformName: 'codeforces', username: 'coder123',
      profileUrl: 'https://codeforces.com/profile/coder123', isConnected: true,
    });
    const submission = {
      externalId: '12345', platform: 'codeforces', problemExternalId: `${problem.contestId}-${problem.index}`,
      problemUrl: problem.url, title: problem.title, difficulty: 'easy', submittedAt: new Date('2024-11-20T12:00:00Z'),
    } as const;
    const check = vi.spyOn(codeforcesAdapter, 'fetchProblemSubmissions')
      .mockResolvedValueOnce({ submitted: true, pendingVerdict: true, submissions: [] })
      .mockResolvedValueOnce({ submitted: true, pendingVerdict: false, submissions: [{ ...submission, status: 'wrong_answer' }] })
      .mockResolvedValueOnce({ submitted: true, pendingVerdict: false, submissions: [{ ...submission, status: 'accepted' }] });
    try {
      await expect(cp31Service.syncProblem(userId, problem.problemKey)).resolves.toEqual({
        submitted: true,
        solved: false,
        verdictStatus: 'pending',
      });
      await expect(cp31Service.syncProblem(userId, problem.problemKey)).resolves.toEqual({
        submitted: true,
        solved: false,
        verdictStatus: 'attempted',
      });
      const attempted = await cp31Service.getSheetForUser(userId);
      expect(attempted.groups[0].problems[0]).toMatchObject({ submitted: true, solved: false });
      expect(check).toHaveBeenCalledWith('coder123', problem.contestId, problem.index);

      await expect(cp31Service.syncProblem(userId, problem.problemKey)).resolves.toEqual({
        submitted: true,
        solved: true,
        verdictStatus: 'accepted',
      });
      const solved = await cp31Service.getSheetForUser(userId);
      expect(solved.groups[0].problems[0]).toMatchObject({ submitted: true, solved: true });
      expect(solved.totalSolved).toBe(1);
      expect(await DsaSubmission.countDocuments({ userId: owner })).toBe(1);
    } finally {
      check.mockRestore();
    }
  });

  it('validates 12 rating groups (800-1900) with 31 ordered problems each and stable keys', () => {
    const catalog = getCp31Catalog();
    expect(catalog.catalogMode).toBe('sample');
    expect(catalog.groups.map((g) => g.rating)).toEqual([...CP31_RATINGS]);
    expect(catalog.groups).toHaveLength(12);

    const seenKeys = new Set<string>();
    for (const group of catalog.groups) {
      expect(group.problems).toHaveLength(CP31_GROUP_SIZE);
      group.problems.forEach((problem, index) => {
        expect(problem.order).toBe(index + 1);
        expect(problem.problemKey).toBe(
          buildCp31ProblemKey(problem.contestId, problem.index)
        );
        expect(problem.problemKey).toBe(
          dsaProblemIdentity({ platform: 'codeforces', url: problem.url }).key
        );
        expect(seenKeys.has(problem.problemKey)).toBe(false);
        seenKeys.add(problem.problemKey);
      });
    }
    expect(seenKeys.size).toBe(372);
  });

  it('preserves rating groups and problem order across imports, rejects duplicates, and enforces verifiedOfficialCp31 for approved mode', () => {
    const catalog = getCp31Catalog();
    expect(() =>
      importCp31Catalog({
        catalogMode: 'approved',
        version: 'tle-official-v2',
        groups: catalog.groups.map((g) => ({
          rating: g.rating,
          problems: g.problems.map((p) => ({
            order: p.order,
            contestId: p.contestId,
            index: p.index,
            title: p.title,
            verifiedOfficialCp31: false,
          })),
        })),
      })
    ).toThrow(/verifiedOfficialCp31=true/);

    const reimported = importCp31Catalog({
      catalogMode: 'approved',
      version: 'tle-official-v2',
      groups: catalog.groups.map((g) => ({
        rating: g.rating,
        problems: g.problems.map((p) => ({
          order: p.order,
          contestId: p.contestId,
          index: p.index,
          title: p.title,
          verifiedOfficialCp31: true,
        })),
      })),
    });

    expect(reimported.catalogMode).toBe('approved');
    expect(reimported.groups[0].problems.map((p) => p.problemKey)).toEqual(
      catalog.groups[0].problems.map((p) => p.problemKey)
    );

    const validation = validateCp31CatalogAgainstCodeforces(reimported, [
      {
        contestId: reimported.groups[0].problems[0].contestId,
        index: reimported.groups[0].problems[0].index,
        name: reimported.groups[0].problems[0].title,
        rating: 900,
      },
    ]);
    expect(validation.totalChecked).toBe(372);
    expect(validation.ratingDrift).toEqual([
      {
        problemKey: reimported.groups[0].problems[0].problemKey,
        cp31Rating: 800,
        cfRating: 900,
      },
    ]);
    expect(validation.missingKeys).toHaveLength(371);

    const duplicatePayload = structuredClone(catalog) as any;
    duplicatePayload.groups[1].problems[0].contestId =
      duplicatePayload.groups[0].problems[0].contestId;
    duplicatePayload.groups[1].problems[0].index =
      duplicatePayload.groups[0].problems[0].index;
    duplicatePayload.groups[1].problems[0].problemKey = undefined;

    expect(() => importCp31Catalog(duplicatePayload)).toThrow(/Duplicate CP-31 problem/);
  });

  it('returns progressAvailable=false for an unlinked Codeforces handle', async () => {
    const userId = new Types.ObjectId().toHexString();
    const res = await cp31Service.getSheetForUser(userId);

    expect(res.syncState.status).toBe('unlinked');
    expect(res.syncState.progressAvailable).toBe(false);
    expect(res.totalSolved).toBeNull();
    expect(res.groups.every((g) => g.solvedCount === null)).toBe(true);
    expect(res.groups[0].problems[0]).not.toHaveProperty('tags');
    expect(res.groups[0].problems[0]).not.toHaveProperty('techniqueSummary');
  });

  it('handles first_sync_pending and sync_error states cleanly', async () => {
    const owner = new Types.ObjectId();
    await ConnectedPlatform.create({
      userId: owner,
      platformName: 'codeforces',
      username: 'tourist',
      profileUrl: 'https://codeforces.com/profile/tourist',
      isConnected: true,
      syncStatus: 'idle',
      lastSyncedAt: null,
    });

    const pendingRes = await cp31Service.getSheetForUser(owner.toHexString());
    expect(pendingRes.syncState.status).toBe('first_sync_pending');
    expect(pendingRes.syncState.progressAvailable).toBe(false);
    expect(pendingRes.totalSolved).toBeNull();

    await ConnectedPlatform.updateOne(
      { userId: owner, platformName: 'codeforces' },
      { $set: { syncStatus: 'error', syncError: 'Codeforces rate limit' } }
    );
    const errorRes = await cp31Service.getSheetForUser(owner.toHexString());
    expect(errorRes.syncState.status).toBe('sync_error');
    expect(errorRes.syncState.progressAvailable).toBe(false);
    expect(errorRes.syncState.syncError).toBe('Codeforces rate limit');
  });

  it('maps accepted Codeforces submissions to CP-31 problems and detects incomplete history', async () => {
    const owner = new Types.ObjectId();
    const catalog = getCp31Catalog();
    const first800 = catalog.groups[0].problems[0];
    const second800 = catalog.groups[0].problems[1];

    await ConnectedPlatform.create({
      userId: owner,
      platformName: 'codeforces',
      username: 'coder123',
      profileUrl: 'https://codeforces.com/profile/coder123',
      isConnected: true,
      syncStatus: 'success',
      lastSyncedAt: new Date('2026-12-10T10:00:00Z'),
    });

    await PlatformStats.create({
      userId: owner,
      platformName: 'codeforces',
      username: 'coder123',
      totalSolved: 50,
      fetchedAt: new Date('2026-12-10T10:00:00Z'),
    });

    const p1 = await DsaProblem.create({
      userId: owner,
      platform: 'codeforces',
      externalId: `${first800.contestId}-${first800.index}`,
      problemKey: first800.problemKey,
      title: first800.title,
      difficulty: 'easy',
      url: first800.url,
      category: 'Competitive',
      status: 'attempted',
    });

    await DsaProblem.create({
      userId: owner,
      platform: 'codeforces',
      externalId: `${second800.contestId}-${second800.index}`,
      title: second800.title,
      difficulty: 'easy',
      url: second800.url,
      category: 'Competitive',
      status: 'attempted',
    });

    await DsaSubmission.create({
      userId: owner,
      problemId: p1._id,
      platform: 'codeforces',
      externalId: 'cf-sub-1',
      status: 'accepted',
      language: 'C++20',
      submittedAt: new Date('2026-12-09T12:00:00Z'),
    });

    const res = await cp31Service.getSheetForUser(owner.toHexString(), {
      affiliateUrl: 'https://www.tle-eliminators.com/prime?ref=devtrack',
    });

    expect(res.syncState.status).toBe('incomplete_history');
    expect(res.syncState.progressAvailable).toBe(true);
    expect(res.syncState.indexedSolvedCount).toBe(1);
    expect(res.syncState.reportedSolvedCount).toBe(50);
    expect(res.totalSolved).toBe(1);
    expect(res.groups[0].solvedCount).toBe(1);
    expect(res.groups[0].problems[0].solved).toBe(true);
    expect(res.groups[0].problems[1].solved).toBe(false);
    expect(res.tlePrimeAffiliate?.url).toBe(
      'https://www.tle-eliminators.com/prime?ref=devtrack'
    );
    expect(res.tlePrimeAffiliate?.label).toMatch(/TLE Eliminators/i);
    expect(res.tlePrimeAffiliate?.disclosure).toMatch(/commission/i);
    expect(res.attribution.isAffiliated).toBe(true);
    expect(res.attribution.affiliationStatement).toMatch(/TLE Eliminators/i);
    expect(res.attribution.officialSheetUrl).toBe('https://www.tle-eliminators.com/cp-sheet');
    expect(res.groups[0].problems[0].url).toBe(first800.url);
  });

  it('persists full historical Codeforces solves, isolates handle changes, and enforces 24h scheduled sync', async () => {
    const owner = new Types.ObjectId();
    const userId = owner.toHexString();
    const oldProblem = getCp31Catalog().groups[2].problems[4];

    await connectPlatformAccount(userId, 'codeforces', 'handle_a');
    await ConnectedPlatform.updateOne(
      { userId: owner, platformName: 'codeforces' },
      {
        $set: {
          syncStatus: 'success',
          historyBackfillStatus: 'complete',
          lastSyncedAt: new Date(Date.now() - 2 * 3_600_000),
        },
      }
    );

    await persistHistoricalSolvedProblems(userId, 'codeforces', 'handle_a', [
      {
        externalId: `${oldProblem.contestId}-${oldProblem.index}`,
        problemKey: oldProblem.problemKey,
        title: oldProblem.title,
        url: oldProblem.url,
        difficulty: 'medium',
        difficultyKnown: true,
        tags: ['greedy'],
        solvedAt: new Date('2022-05-01T00:00:00Z'),
      },
    ]);

    const ready = await cp31Service.getSheetForUser(userId);
    expect(ready.syncState.status).toBe('ready');
    expect(ready.syncState.syncIntervalHours).toBe(24);
    expect(ready.syncState.nextSyncAt).not.toBeNull();
    expect(ready.groups[2].problems[4]).toMatchObject({ solved: true, submitted: true });

    // Scheduled run within 24h skips without hitting Codeforces
    const skipped = await syncPlatform(userId, 'codeforces', { scheduled: true });
    expect(skipped).toMatchObject({ platform: 'codeforces', success: true, skipped: true });

    // Switching handle clears previous handle's CP-31 solves
    await connectPlatformAccount(userId, 'codeforces', 'handle_b');
    const afterSwitch = await cp31Service.getSheetForUser(userId);
    expect(afterSwitch.syncState.status).toBe('first_sync_pending');
    expect(afterSwitch.syncState.handle).toBe('handle_b');
    expect(afterSwitch.groups[2].problems[4]).toMatchObject({ solved: false, submitted: false });
  });
});
