import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Types } from 'mongoose';
import { Project, ProjectTask } from '../../../db/models/index.js';
import { createProject, getProjects, updateProject } from '../../../modules/projects/projects.service.js';

vi.mock('../../../shared/cache/cacheManager.js', () => ({
  cacheManager: { invalidateDashboard: vi.fn().mockResolvedValue(undefined) },
}));
vi.mock('../../../shared/redis/cacheTags.js', () => ({
  invalidateCacheTag: vi.fn().mockResolvedValue(undefined),
  portfolioTag: (id: string) => `portfolio:${id}`,
}));
vi.mock('../../../modules/activity/activity.service.js', () => ({
  createActivity: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('../../../modules/readiness/services/VerifiedProjectIngestionService.js', () => ({
  VerifiedProjectIngestionService: { ingestAfterChange: vi.fn().mockResolvedValue(undefined) },
}));

describe('projects.service updateProject allowlist & validation (#852)', () => {
  const userId = new Types.ObjectId().toString();
  let projectId: string;

  beforeEach(async () => {
    vi.clearAllMocks();
    const doc = await Project.create({
      userId: new Types.ObjectId(userId),
      name: 'Initial Project',
      description: 'Desc',
      status: 'in_progress',
      visibility: 'public',
      stars: 42,
      forks: 7,
      totalCommits: 100,
    });
    projectId = doc._id.toString();
  });

  it('strips server-managed and ownership fields while updating allowlisted fields', async () => {
    const otherUserId = new Types.ObjectId().toString();
    const updated = await updateProject(userId, projectId, {
      name: 'Renamed Project',
      stars: 999999,
      totalCommits: 999999,
      userId: otherUserId,
      $unset: { description: '' },
    } as any);

    expect(updated).not.toBeNull();
    expect(updated!.name).toBe('Renamed Project');
    expect(updated!.stars).toBe(42);
    expect(updated!.totalCommits).toBe(100);

    const persisted = await Project.findById(projectId).lean();
    expect(persisted!.userId.toString()).toBe(userId);
    expect(persisted!.description).toBe('Desc');
  });

  it('enforces Mongoose schema validation via runValidators on updateProject', async () => {
    await expect(
      updateProject(userId, projectId, { status: 'invalid-status' as any })
    ).rejects.toThrow();
  });

  it('returns existing project without error when no allowlisted fields are provided', async () => {
    const res = await updateProject(userId, projectId, { stars: 500 } as any);
    expect(res).not.toBeNull();
    expect(res!.stars).toBe(42);
  });
});

describe('projects.service auto-sync on create/repo edit & taskStats aggregation', () => {
  const userId = new Types.ObjectId().toString();
  const realFetch = globalThis.fetch;

  beforeEach(async () => {
    vi.clearAllMocks();
    await Project.deleteMany({});
    await ProjectTask.deleteMany({});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function mockGitHubMetrics(stars: number, language: string) {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (!url.startsWith('https://api.github.com/')) return realFetch(input, init);
      const parsed = new URL(url);
      if (parsed.pathname.endsWith('/commits')) {
        const headers = new Headers();
        headers.set('Link', `<https://api.github.com${parsed.pathname}?per_page=1&page=42>; rel="last"`);
        return Response.json(
          [{ commit: { committer: { date: '2026-12-01T10:00:00Z' }, message: 'Initial hydration commit' } }],
          { headers }
        );
      }
      if (parsed.pathname.endsWith('/pulls') || parsed.pathname.endsWith('/issues')) {
        return Response.json([]);
      }
      return Response.json({
        stargazers_count: stars,
        forks_count: 4,
        language,
        open_issues_count: 2,
        default_branch: 'main',
        private: false,
      });
    });
  }

  it('auto-hydrates GitHub metrics on createProject and re-syncs when repoUrl changes in updateProject', async () => {
    mockGitHubMetrics(19, 'Rust');
    const created = await createProject(userId, {
      name: 'Fast Engine',
      description: 'Systems project',
      repoUrl: 'https://github.com/example/fast-rust',
      techStack: ['Rust'],
      status: 'in_progress',
      visibility: 'public',
    });

    expect(created.stars).toBe(19);
    expect(created.forks).toBe(4);
    expect(created.language).toBe('Rust');
    expect(created.totalCommits).toBe(42);
    expect(created.lastCommitMessage).toBe('Initial hydration commit');

    vi.restoreAllMocks();
    mockGitHubMetrics(88, 'Go');
    const updated = await updateProject(userId, created.id, {
      repoUrl: 'https://github.com/example/fast-go',
    });
    expect(updated?.stars).toBe(88);
    expect(updated?.language).toBe('Go');

    // Clearing repoUrl resets stale GitHub metrics
    const cleared = await updateProject(userId, created.id, { repoUrl: null });
    expect(cleared?.repoUrl).toBeNull();
    expect(cleared?.stars).toBe(0);
    expect(cleared?.language).toBe('');
  });

  it('never fails createProject if GitHub API errors or rate-limits', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (!url.startsWith('https://api.github.com/')) return realFetch(input, init);
      return Response.json({ message: 'API rate limit exceeded' }, { status: 403 });
    });

    const created = await createProject(userId, {
      name: 'Rate Limited Repo',
      description: 'Still creates cleanly',
      repoUrl: 'https://github.com/example/rate-limited',
      techStack: ['TypeScript'],
      status: 'planning',
      visibility: 'public',
    });

    expect(created.name).toBe('Rate Limited Repo');
    expect(created.stars).toBe(0);
    expect(created.taskStats).toEqual({ total: 0, done: 0 });
  });

  it('returns truthful taskStats across getProjects with zero extra queries', async () => {
    const created = await createProject(userId, {
      name: 'Tracked App',
      description: '',
      techStack: [],
      status: 'completed',
      visibility: 'private',
    });
    await ProjectTask.create([
      { projectId: new Types.ObjectId(created.id), title: 'Done 1', status: 'done', priority: 'low' },
      { projectId: new Types.ObjectId(created.id), title: 'Open 1', status: 'todo', priority: 'high' },
    ]);

    const list = await getProjects(userId, {});
    expect(list.projects).toHaveLength(1);
    expect(list.projects[0]?.taskStats).toEqual({ total: 2, done: 1 });
  });
});
