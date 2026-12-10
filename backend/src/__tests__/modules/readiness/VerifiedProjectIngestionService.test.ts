import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const projectFind = vi.fn();
const projectExists = vi.fn();
const platformStatsFindOne = vi.fn();
const userFindById = vi.fn();
const verifiedUpdateMany = vi.fn();
const verifiedUpdateOne = vi.fn();
const verifiedDeleteOne = vi.fn();
const verifiedExists = vi.fn();
const getUser = vi.fn();
const fetchGitHubRepositoryEvidence = vi.fn();
const parseGitHubRepositoryUrl = vi.fn();

const leanChain = (value: unknown) => ({
  sort: () => ({ select: () => ({ lean: async () => value }) }),
  select: () => ({ lean: async () => value }),
  lean: async () => value,
});

vi.mock('@clerk/express', () => ({
  clerkClient: { users: { getUser: (...a: unknown[]) => getUser(...a) } },
}));

vi.mock('../../../db/models/project.model.js', () => ({
  Project: {
    find: (...a: unknown[]) => leanChain(projectFind(...a)),
    exists: (...a: unknown[]) => projectExists(...a),
  },
}));

vi.mock('../../../db/models/platformStats.model.js', () => ({
  PlatformStats: {
    findOne: (...a: unknown[]) => leanChain(platformStatsFindOne(...a)),
  },
}));

vi.mock('../../../db/models/user.model.js', () => ({
  User: {
    findById: (...a: unknown[]) => leanChain(userFindById(...a)),
  },
}));

vi.mock('../../../db/models/verifiedProject.model.js', () => ({
  VerifiedProject: {
    updateMany: (...a: unknown[]) => verifiedUpdateMany(...a),
    updateOne: (...a: unknown[]) => verifiedUpdateOne(...a),
    deleteOne: (...a: unknown[]) => verifiedDeleteOne(...a),
    exists: (...a: unknown[]) => verifiedExists(...a),
  },
}));

vi.mock('../../../shared/jobs/queueFactory.js', () => ({
  getReadinessProjectsQueue: () => ({ add: vi.fn() }),
}));

vi.mock('../../../modules/projects/project-github-sync.js', () => ({
  fetchGitHubRepositoryEvidence: (...a: unknown[]) => fetchGitHubRepositoryEvidence(...a),
  parseGitHubRepositoryUrl: (...a: unknown[]) => parseGitHubRepositoryUrl(...a),
}));

import { VerifiedProjectIngestionService } from '../../../modules/readiness/services/VerifiedProjectIngestionService.js';

describe('VerifiedProjectIngestionService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    userFindById.mockReturnValue({ clerkId: 'clerk_1' });
    getUser.mockResolvedValue({
      externalAccounts: [
        {
          provider: 'github',
          verification: { status: 'verified' },
          username: 'octocat',
          providerUserId: 'gh_1',
        },
      ],
    });
    verifiedExists.mockResolvedValue(false);
    projectExists.mockResolvedValue(true);
    verifiedUpdateMany.mockResolvedValue({ modifiedCount: 1 });
    verifiedUpdateOne.mockResolvedValue({ acknowledged: true });
  });

  it('does not throw when PlatformStats.username is null or undefined', async () => {
    const projectId = new Types.ObjectId();
    projectFind.mockReturnValue([{ _id: projectId, repoUrl: 'https://github.com/octocat/app' }]);
    platformStatsFindOne.mockReturnValue({
      username: null,
      rawData: { repository_urls: ['https://github.com/octocat/synced-repo'] },
    });
    parseGitHubRepositoryUrl.mockImplementation((url: string) => {
      if (url === 'https://github.com/octocat/app') {
        return { owner: 'octocat', name: 'app' };
      }
      return null;
    });
    fetchGitHubRepositoryEvidence.mockResolvedValue({
      githubRepoId: 101,
      repoFullName: 'octocat/app',
      repoUrl: 'https://github.com/octocat/app',
      name: 'app',
      description: 'demo',
      languages: { TypeScript: 1000 },
      primaryLanguage: 'TypeScript',
      repoAgeInDays: 10,
      stars: 1,
      forks: 0,
      totalCommitCount: 5,
      userCommitCount: 5,
      lastCommitAt: new Date('2026-01-01'),
      contributorId: 'gh_1',
      isFork: false,
      isArchived: false,
      fileCount: 2,
      files: ['README.md', 'src/index.ts'],
      hasTests: false,
      hasCI: false,
    });

    await expect(VerifiedProjectIngestionService.ingest('user_1')).resolves.toBe('gh_1');
    expect(verifiedUpdateOne).toHaveBeenCalledTimes(1);
  });

  it('prunes stale projectId and linkedRepoUrl from old VerifiedProject records when repoUrl changes', async () => {
    const projectId = new Types.ObjectId();
    projectFind.mockReturnValue([{ _id: projectId, repoUrl: 'https://github.com/octocat/new-repo' }]);
    parseGitHubRepositoryUrl.mockReturnValue({ owner: 'octocat', name: 'new-repo' });
    fetchGitHubRepositoryEvidence.mockResolvedValue({
      githubRepoId: 202,
      repoFullName: 'octocat/new-repo',
      repoUrl: 'https://github.com/octocat/new-repo',
      name: 'new-repo',
      description: 'new',
      languages: { TypeScript: 500 },
      primaryLanguage: 'TypeScript',
      repoAgeInDays: 5,
      stars: 0,
      forks: 0,
      totalCommitCount: 3,
      userCommitCount: 3,
      lastCommitAt: new Date('2026-01-02'),
      contributorId: 'gh_1',
      isFork: false,
      isArchived: false,
      fileCount: 1,
      files: ['README.md'],
      hasTests: false,
      hasCI: false,
    });

    await VerifiedProjectIngestionService.ingest('user_1', projectId);

    expect(verifiedUpdateMany).toHaveBeenCalledWith(
      { userId: 'user_1', projectId, githubRepoId: { $ne: 202 } },
      { $unset: { projectId: '', 'provenance.linkedRepoUrl': '' } },
    );
    expect(verifiedUpdateOne).toHaveBeenCalledTimes(1);
  });

  it('prunes stale projectId links when targeted project has no valid GitHub repoUrl', async () => {
    const projectId = new Types.ObjectId();
    projectFind.mockReturnValue([]);

    await VerifiedProjectIngestionService.ingest('user_1', projectId);

    expect(verifiedUpdateMany).toHaveBeenCalledWith(
      { userId: 'user_1', projectId },
      { $unset: { projectId: '', 'provenance.linkedRepoUrl': '' } },
    );
  });
});
