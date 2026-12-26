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
    expect(catalog.catalogMode).toBe('approved');
    expect(catalog.groups.map((group) =>
      group.problems.map((p) => `${p.contestId}${p.index}`).join(' ')
    )).toEqual([
      '1903A 1901A 1900A 1899A 1896A 1890A 1881A 1878A 1877A 1873C 1866A 1862B 1859A 1858A 1857A 1853A 1845A 1837A 1834A 1831A 1829B 1814A 1806A 1805A 1791C 1789A 1788A 1783A 1777A 1766A 1761A', // 800
      '1904A 1883B 1878C 1875A 1869A 1855B 1850D 1837B 1828B 1807D 1794B 1726A 1696B 1679A 1675B 1666D 1665B 1624B 1607B 1606A 1593B 1582B 1559A 1543A 1537B 1475A 1471A 1440B 1380A 1373B 1374B', // 900
      '1913B 1883C 1876A 1859B 1849B 1840C 1831B 1791D 1765M 1744C 1725B 1715B 1704B 1691B 1690D 1659A 1632B 1620B 1614B 1567B 1506C 1485A 1474B 1447B 1438B 1418A 1411B 1374C 1362A 1312B 1155A', // 1000
      '1917B 1914C 1904B 1899C 1899B 1891B 1873E 1869B 1850E 1842B 1832B 1827A 1826B 1821B 1820B 1807G2 1797B 1791G1 1791E 1780B 1742D 1731B 1708B 1682B 1673B 1669F 1656B 1631B 1618C 1610B 1511C', // 1100
      '1914D 1909B 1872D 1857C 1848B 1832C 1808B 1793C 1790D 1742E 1734C 1729D 1704C 1703E 1692E 1679B 1671C 1635C 1594C 1582C 1541B 1539C 1536B 1527B1 1520D 1514B 1504B 1497B 1487B 1433D 1420B', // 1200
      '1931D 1927D 1915E 1881D 1879C 1857D 1846E1 1794C 1775B 1703F 1676G 1669H 1612C 1601A 1561C 1498B 1470A 1459B 1372B 1366B 1364B 1360D 1294C 1285B 1237B 1178B 1119B 1077C 862B 808B 665C', // 1300
      '1931E 1919C 1907D 1904C 1883G1 1878E 1837D 1830A 1771B 1759D 1714E 1701C 1692G 1648A 1634B 1520E 1519C 1513B 1475C 1374D 1362C 1350B 1320A 1215B 1195C 1183D 1167C 1167B 1143C 1110B 414B', // 1400
      '1915F 1891C 1881E 1872E 1795C 1776L 1673C 1659C 1646C 1516B 1486B 1466D 1418C 1416A 1404A 1338A 1332C 1325C 1323B 1201B 1139C 1133D 1106D 1101C 1084C 982C 976C 960B 891A 845C 276C', // 1500
      '1920C 1907E 1886C 1856C 1843E 1833E 1829G 1798D 1795D 1781C 1778C 1775C 1741E 1730B 1702E 1698D 1660D 1633D 1610C 1555D 1537E1 1528A 1498C 1475E 1458A 1407C 1398C 1389B 1349A 1336A 1305C', // 1600
      '2050F 2041D 2018C 2006A 1999G2 1983D 1982D 1948D 1931F 1893B 1879D 1833F 1829H 1826D 1822G1 1792D 1777C 1760G 1735D 1731C 1715C 1709D 1695C 1692H 1690F 1625C 1598D 1594D 1557C 1528B 1516C', // 1700
      '2022C 2014E 1974E 1935D 1915G 1912K 1824B1 1805D 1775D 1768D 1732C1 1725M 1709C 1691D 1517D 1509C 1491D 1468J 1466E 1462F 1446B 1442B 1437C 1401D 1396B 1355C 1338B 1335E2 1290B 1286B 1283D', // 1800
      '2044F 2042D 2036F 2014H 2009G1 2001D 1994D 1992F 1986F 1957D 1950G 1932F 1925D 1918D 1912A 1906E 1902E 1898D 1882D 1842D 1819B 1817B 1799D1 1794D 1777D 1759G 1747D 1744E2 1739D 1715D 1700D', // 1900
    ]);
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
