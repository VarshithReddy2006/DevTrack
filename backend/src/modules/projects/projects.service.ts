// src/modules/projects/projects.service.ts
import { cacheManager } from '../../shared/cache/cacheManager.js';
import { invalidateCacheTag, portfolioTag } from '../../shared/redis/cacheTags.js';
import { Types } from 'mongoose';
import { Project, ProjectTask, ActivityEvent } from '../../db/models/index.js';
import { rankBetween } from '../../db/models/projectTask.model.js';
import { createActivity } from '../activity/activity.service.js';
import { logger } from '../../shared/logger.js';
import { escapeRegExp } from '../../shared/regex.js';
import type {
  ApiProjectListResponse,
  ApiProject,
  ApiProjectTask,
  ApiProjectStats,
  ApiProjectFilters,
  ApiProjectCreatePayload,
  ApiProjectUpdatePayload,
  ApiPagination,
  ApiProjectCommitDay,
  ApiProjectMilestone,
  ApiProjectMilestoneCreatePayload,
  ApiProjectMilestoneUpdatePayload,
} from '../../types/api.types.js';
import { parsePaginationParams, createPagination, getSkipCount, buildSortOptions } from '../../shared/pagination.js';
import { parseGitHubRepositoryUrl, fetchGitHubProjectMetrics } from './project-github-sync.js';

import { VerifiedProjectIngestionService } from '../readiness/services/VerifiedProjectIngestionService.js';

const ALLOWED_SORT_FIELDS = ['name', 'createdAt', 'updatedAt', 'stars', 'lastCommitAt'];
const AUTO_SYNC_TIMEOUT_MS = 4500;

/**
 * Hydrates per-project and per-milestone task totals with a single grouped query
 * so list/detail calls stay N+1-free while preserving standard Mongoose find pagination.
 */
async function attachTaskSummaries<T extends Record<string, unknown> & { _id: Types.ObjectId }>(
  projects: T[]
): Promise<T[]> {
  if (projects.length === 0 || typeof ProjectTask?.aggregate !== 'function') {
    return projects;
  }

  const projectIds = projects.map((p) => p._id);
  const rows = await ProjectTask.aggregate<{
    _id: { projectId: Types.ObjectId; milestoneId: string | null };
    total: number;
    done: number;
  }>([
    { $match: { projectId: { $in: projectIds } } },
    {
      $group: {
        _id: { projectId: '$projectId', milestoneId: '$milestoneId' },
        total: { $sum: 1 },
        done: { $sum: { $cond: [{ $eq: ['$status', 'done'] }, 1, 0] } },
      },
    },
  ]);

  const byProject = new Map<string, Array<{ _id: string | null; total: number; done: number }>>();
  for (const row of rows) {
    const pid = String(row._id?.projectId ?? '');
    if (!pid) continue;
    const list = byProject.get(pid) ?? [];
    list.push({
      _id: row._id?.milestoneId ?? null,
      total: Number(row.total ?? 0),
      done: Number(row.done ?? 0),
    });
    byProject.set(pid, list);
  }

  return projects.map((project) => ({
    ...project,
    _taskBreakdown: byProject.get(project._id.toString()) ?? [],
  }));
}

/** Longest project search term that is used; the route rejects anything longer. */
export const MAX_PROJECT_SEARCH_LENGTH = 100;

async function tryAutoSyncProjectMetrics(
  userId: string,
  projectId: Types.ObjectId,
  repoUrl: string | null | undefined
): Promise<boolean> {
  const repository = parseGitHubRepositoryUrl(repoUrl ?? null);
  if (!repository) return false;

  let timer: NodeJS.Timeout | undefined;
  try {
    const result = await Promise.race([
      syncProject(userId, projectId.toString()),
      new Promise<'timeout'>((resolve) => {
        timer = setTimeout(() => resolve('timeout'), AUTO_SYNC_TIMEOUT_MS);
      }),
    ]);
    if (result === 'synced') {
      return true;
    }
    if (result === 'timeout') {
      logger.warn('Auto GitHub sync timed out during project mutation; continuing non-fatally', {
        projectId: projectId.toString(),
      });
    }
  } catch (error) {
    logger.warn('Auto GitHub sync failed during project mutation; continuing non-fatally', {
      projectId: projectId.toString(),
      error: error instanceof Error ? error.message : String(error),
    });
  } finally {
    if (timer) clearTimeout(timer);
  }

  await VerifiedProjectIngestionService.ingestAfterChange(userId, projectId);
  return false;
}

export async function getProjects(userId: string, filters: ApiProjectFilters): Promise<ApiProjectListResponse> {
  const { page, pageSize } = parsePaginationParams({
    page: filters.page?.toString(),
    pageSize: filters.pageSize?.toString(),
  });

  const query: Record<string, unknown> = { userId: new Types.ObjectId(userId) };

  if (filters.status) query.status = filters.status;
  if (filters.visibility) query.visibility = filters.visibility;
  if (filters.language) query.language = filters.language;
  const search = typeof filters.search === 'string'
    ? filters.search.trim().slice(0, MAX_PROJECT_SEARCH_LENGTH)
    : '';
  if (search) {
    const pattern = escapeRegExp(search);
    query.$or = [
      { name: { $regex: pattern, $options: 'i' } },
      { description: { $regex: pattern, $options: 'i' } },
    ];
  }

  const skip = getSkipCount({ page, pageSize });
  const sort = buildSortOptions(filters.sortBy, filters.sortOrder, ALLOWED_SORT_FIELDS);

  const [rawProjects, totalCount, stats] = await Promise.all([
    Project.find(query).sort(sort).skip(skip).limit(pageSize).lean(),
    Project.countDocuments(query),
    getProjectStats(userId),
  ]);
  const projects = await attachTaskSummaries(
    rawProjects as unknown as Array<Record<string, unknown> & { _id: Types.ObjectId }>
  );
  const pagination: ApiPagination = createPagination(totalCount, { page, pageSize });

  return {
    projects: projects.map(mapProjectToApi),
    pagination,
    stats,
  };
}

export async function getProjectById(userId: string, projectId: string): Promise<ApiProject | null> {
  const rawProject = await Project.findOne({
    _id: new Types.ObjectId(projectId),
    userId: new Types.ObjectId(userId),
  }).lean();

  if (!rawProject) return null;
  const [hydrated] = await attachTaskSummaries([
    rawProject as unknown as Record<string, unknown> & { _id: Types.ObjectId },
  ]);
  return hydrated ? mapProjectToApi(hydrated) : null;
}

export async function createProject(userId: string, payload: ApiProjectCreatePayload): Promise<ApiProject> {
  const project = await Project.create({
    userId: new Types.ObjectId(userId),
    ...payload,
    stars: 0,
    forks: 0,
    totalCommits: 0,
    totalPullRequests: 0,
    totalIssues: 0,
    openIssues: 0,
  });

  await tryAutoSyncProjectMetrics(userId, project._id, project.repoUrl);
  await cacheManager.invalidateDashboard(userId);
  await invalidateCacheTag(portfolioTag(userId));

  // Activity logging
  createActivity(userId, {
    type: 'project_created',
    title: `Created project ${payload.name}`,
    description: payload.description || '',
    platform: 'devtrack',
    url: payload.repoUrl ?? null,
    tags: ['project', 'create'],
    metadata: {
      projectId: project._id.toString(),
      projectName: payload.name,
      status: payload.status,
    },
  }).catch((err: unknown) => {
    logger.warn('Failed to log project create activity', { error: err instanceof Error ? err.message : String(err) });
  });

  const hydrated = await getProjectById(userId, project._id.toString());
  return hydrated ?? mapProjectToApi(project.toObject() as unknown as Record<string, unknown> & { _id: { toString(): string } });
}

const ALLOWED_PROJECT_UPDATE_FIELDS = [
  'name',
  'description',
  'repoUrl',
  'liveUrl',
  'techStack',
  'status',
  'visibility',
] as const;

export async function updateProject(
  userId: string,
  projectId: string,
  payload: ApiProjectUpdatePayload
): Promise<ApiProject | null> {
  const updateSet: Record<string, unknown> = {};
  const rawPayload = payload as Record<string, unknown>;
  for (const field of ALLOWED_PROJECT_UPDATE_FIELDS) {
    if (rawPayload[field] !== undefined) {
      updateSet[field] = rawPayload[field];
    }
  }

  if (Object.keys(updateSet).length === 0) {
    return getProjectById(userId, projectId);
  }

  const projectObjId = new Types.ObjectId(projectId);
  const userObjId = new Types.ObjectId(userId);
  const existing = await Project.findOne({ _id: projectObjId, userId: userObjId })
    .select('repoUrl')
    .lean();
  if (!existing) {
    return null;
  }

  const nextRepoUrl = updateSet.repoUrl as string | null | undefined;
  const repoUrlChanged = nextRepoUrl !== undefined && (nextRepoUrl ?? null) !== (existing.repoUrl ?? null);
  if (repoUrlChanged) {
    updateSet.stars = 0;
    updateSet.forks = 0;
    updateSet.language = '';
    updateSet.totalCommits = 0;
    updateSet.totalPullRequests = 0;
    updateSet.totalIssues = 0;
    updateSet.openIssues = 0;
    updateSet.lastCommitAt = null;
    updateSet.lastCommitMessage = null;
  }

  const project = await Project.findOneAndUpdate(
    { _id: projectObjId, userId: userObjId },
    { $set: updateSet },
    { new: true, runValidators: true }
  ).lean();

  if (project) {
    if (repoUrlChanged) {
      if (parseGitHubRepositoryUrl(project.repoUrl)) {
        await tryAutoSyncProjectMetrics(userId, project._id, project.repoUrl);
      } else {
        await VerifiedProjectIngestionService.ingestAfterChange(userId, project._id);
      }
    }
    await cacheManager.invalidateDashboard(userId);
    await invalidateCacheTag(portfolioTag(userId));
    // Build a human-readable description of what changed
    const changes: string[] = [];
    if (payload.name) changes.push(`renamed to "${payload.name}"`);
    if (payload.status) changes.push(`status → ${payload.status}`);
    if (payload.visibility) changes.push(`visibility → ${payload.visibility}`);
    if (payload.techStack) changes.push('updated tech stack');
    if (repoUrlChanged) changes.push('updated repository link');
    const desc = changes.length > 0 ? changes.join(', ') : 'updated project details';

    createActivity(userId, {
      type: 'project_updated',
      title: `Updated project ${project.name}`,
      description: desc,
      platform: 'devtrack',
      url: (project.repoUrl as string) ?? null,
      tags: ['project', 'update'],
      metadata: {
        projectId,
        projectName: project.name as string,
      },
    }).catch((err: unknown) => {
      logger.warn('Failed to log project update activity', { error: err instanceof Error ? err.message : String(err) });
    });

    const hydrated = await getProjectById(userId, projectId);
    return hydrated ?? mapProjectToApi(project);
  }

  return null;
}

export async function deleteProject(userId: string, projectId: string): Promise<boolean> {
  const projectObjId = new Types.ObjectId(projectId);
  const userObjId = new Types.ObjectId(userId);

  let deletedProject: { name: string; repoUrl?: string | null } | null = null;

  try {
    await Project.db.transaction(async (session) => {
      const project = await Project.findOneAndDelete(
        { _id: projectObjId, userId: userObjId },
        { session }
      ).lean();

      if (!project) return;

      deletedProject = {
        name: project.name as string,
        repoUrl: (project.repoUrl as string) || null,
      };

      await ProjectTask.deleteMany({ projectId: projectObjId }, { session });
    });
  } catch (error) {
    logger.error('Failed to delete project atomically', {
      projectId,
      userId,
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }

  if (!deletedProject) return false;

  const { name, repoUrl } = deletedProject;
  if (parseGitHubRepositoryUrl(repoUrl)) await VerifiedProjectIngestionService.queueRefresh(userId);
  await cacheManager.invalidateDashboard(userId);
  await invalidateCacheTag(portfolioTag(userId));
  createActivity(userId, {
    type: 'project_deleted',
    title: `Deleted project ${name}`,
    description: `Removed project "${name}" and its tasks`,
    platform: 'devtrack',
    url: null,
    tags: ['project', 'delete'],
    metadata: {
      projectId,
      projectName: name,
    },
  }).catch((err: unknown) => {
    logger.warn('Failed to log project delete activity', { error: err instanceof Error ? err.message : String(err) });
  });

  return true;
}

export async function getProjectStats(userId: string): Promise<ApiProjectStats> {
  // One pipeline over the user's projects: totals and the per-language counts
  // are computed in MongoDB, so no list of every project's language is pulled into Node.
  const [facets] = await Project.aggregate<{
    totals: Array<{
      totalProjects: number;
      activeProjects: number;
      completedProjects: number;
      totalCommits: number;
      totalPullRequests: number;
      totalIssues: number;
    }>;
    languages: Array<{ _id: string; count: number }>;
  }>([
    { $match: { userId: new Types.ObjectId(userId) } },
    {
      $facet: {
        totals: [
          {
            $group: {
              _id: null,
              totalProjects: { $sum: 1 },
              activeProjects: { $sum: { $cond: [{ $eq: ['$status', 'in_progress'] }, 1, 0] } },
              completedProjects: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
              totalCommits: { $sum: '$totalCommits' },
              totalPullRequests: { $sum: '$totalPullRequests' },
              totalIssues: { $sum: '$totalIssues' },
            },
          },
        ],
        languages: [
          { $match: { language: { $type: 'string', $ne: '' } } },
          { $group: { _id: '$language', count: { $sum: 1 } } },
        ],
      },
    },
  ]);

  const data = facets?.totals[0] || {
    totalProjects: 0,
    activeProjects: 0,
    completedProjects: 0,
    totalCommits: 0,
    totalPullRequests: 0,
    totalIssues: 0,
  };

  const languageDistribution: Record<string, number> = {};
  for (const { _id, count } of facets?.languages ?? []) {
    languageDistribution[_id] = count;
  }

  // Get commit history for last 30 days
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const commitEvents = await ActivityEvent.aggregate([
    {
      $match: {
        userId: new Types.ObjectId(userId),
        type: 'commit',
        occurredAt: { $gte: thirtyDaysAgo },
      },
    },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$occurredAt' } },
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  const commitHistory: ApiProjectCommitDay[] = commitEvents.map((event) => ({
    date: event._id,
    count: event.count,
  }));

  return {
    totalProjects: data.totalProjects,
    activeProjects: data.activeProjects,
    completedProjects: data.completedProjects,
    totalCommits: data.totalCommits,
    totalPullRequests: data.totalPullRequests,
    totalIssues: data.totalIssues,
    languageDistribution,
    commitHistory,
  };
}

export interface ProjectTaskFilters {
  priority?: 'low' | 'medium' | 'high' | 'critical';
  status?: 'todo' | 'in_progress' | 'review' | 'done';
  milestoneId?: string;
  overdueOnly?: boolean;
}

export async function getProjectTasks(
  userId: string,
  projectId: string,
  filters?: ProjectTaskFilters
): Promise<ApiProjectTask[] | null> {
  // Verify project exists and belongs to user
  const project = await Project.findOne({
    _id: new Types.ObjectId(projectId),
    userId: new Types.ObjectId(userId),
  });

  if (!project) return null;

  const query: Record<string, unknown> = {
    projectId: new Types.ObjectId(projectId),
  };

  if (filters?.priority) {
    query.priority = filters.priority;
  }
  if (filters?.milestoneId) {
    query.milestoneId = filters.milestoneId;
  }
  if (filters?.overdueOnly) {
    if (filters.status === 'done') return [];
    query.dueDate = { $lt: new Date() };
    query.status = filters.status ?? { $ne: 'done' };
  } else if (filters?.status) {
    query.status = filters.status;
  }

  const tasks = await ProjectTask.find(query).sort({ rank: 1, createdAt: -1, _id: 1 });
  const now = new Date();

  return tasks.map((task) => {
    const isOverdue = Boolean(task.dueDate && task.dueDate < now && task.status !== 'done');
    return {
      id: task._id.toString(),
      projectId: task.projectId.toString(),
      milestoneId: task.milestoneId,
      title: task.title,
      description: task.description,
      status: task.status,
      priority: task.priority,
      assigneeId: task.assigneeId,
      labels: task.labels,
      dueDate: task.dueDate?.toISOString() || null,
      completedAt: task.completedAt?.toISOString() || null,
      rank: task.rank ?? null,
      createdAt: task.createdAt.toISOString(),
      updatedAt: task.updatedAt.toISOString(),
      isOverdue,
    };
  });
}

export async function getOverdueTasks(userId: string, projectId: string): Promise<ApiProjectTask[] | null> {
  return getProjectTasks(userId, projectId, { overdueOnly: true });
}

export async function createProjectTask(
  userId: string,
  projectId: string,
  payload: Omit<ApiProjectTask, 'id' | 'projectId' | 'createdAt' | 'updatedAt' | 'completedAt' | 'rank'>
): Promise<ApiProjectTask | null> {
  const projectObjId = new Types.ObjectId(projectId);
  const userObjId = new Types.ObjectId(userId);

  return await Project.db.transaction(async (session) => {
    // Verify project exists and belongs to user within transaction, locking parent record
    const project = await Project.findOneAndUpdate(
      { _id: projectObjId, userId: userObjId },
      { $set: { updatedAt: new Date() } },
      { session, new: true }
    );

    if (!project) return null;

    // New tasks go to the bottom of their column
    const last = await ProjectTask.findOne({
      projectId: projectObjId,
      status: payload.status,
      rank: { $ne: null },
    })
      .session(session)
      .sort({ rank: -1 });

    const [task] = await ProjectTask.create(
      [
        {
          projectId: projectObjId,
          ...payload,
          rank: rankBetween(last?.rank ?? null, null),
          completedAt: payload.status === 'done' ? new Date() : null,
        },
      ],
      { session }
    );

    return {
      id: task._id.toString(),
      projectId: task.projectId.toString(),
      milestoneId: task.milestoneId,
      title: task.title,
      description: task.description,
      status: task.status,
      priority: task.priority,
      assigneeId: task.assigneeId,
      labels: task.labels,
      dueDate: task.dueDate?.toISOString() || null,
      completedAt: task.completedAt?.toISOString() || null,
      rank: task.rank ?? null,
      createdAt: task.createdAt.toISOString(),
      updatedAt: task.updatedAt.toISOString(),
    };
  });
}

export async function updateProjectTask(
  userId: string,
  projectId: string,
  taskId: string,
  input: Partial<Pick<ApiProjectTask, 'status' | 'title' | 'description' | 'priority' | 'labels' | 'dueDate'>> & {
    /** Rank of the card that will sit above the moved task (null = top of the column) */
    prevRank?: string | null;
    /** Rank of the card that will sit below the moved task (null = bottom of the column) */
    nextRank?: string | null;
  }
): Promise<ApiProjectTask | null> {
  const { prevRank, nextRank, ...fields } = input;
  // Moving a card is one $set on that card: the new column plus a rank between its new neighbours.
  const payload: typeof fields & { rank?: string } = { ...fields };
  if (prevRank !== undefined || nextRank !== undefined) {
    payload.rank = rankBetween(prevRank ?? null, nextRank ?? null);
  }

  // Verify project exists and belongs to user
  const project = await Project.findOne({
    _id: new Types.ObjectId(projectId),
    userId: new Types.ObjectId(userId),
  });

  if (!project) return null;

  let update: Record<string, unknown> | Record<string, unknown>[] = { ...payload };
  if (payload.status === 'done') {
    // The pipeline reads the current status at write time, so concurrent edits
    // cannot leave the timestamp out of step with the status.
    const fields = Object.fromEntries(Object.entries(payload).map(([key, value]) => [
      key,
      { $literal: key === 'dueDate' && value !== null ? new Date(value as string) : value },
    ]));
    update = [{ $set: {
      ...fields,
      completedAt: {
        $cond: [
          { $eq: ['$status', 'done'] },
          { $ifNull: ['$completedAt', new Date()] },
          new Date(),
        ],
      },
    } }];
  } else if (payload.status) {
    update.completedAt = null;
  }

  const task = await ProjectTask.findOneAndUpdate(
    { _id: new Types.ObjectId(taskId), projectId: new Types.ObjectId(projectId) },
    update,
    { new: true }
  );

  if (!task) return null;

  return {
    id: task._id.toString(),
    projectId: task.projectId.toString(),
    milestoneId: task.milestoneId,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    assigneeId: task.assigneeId,
    labels: task.labels,
    dueDate: task.dueDate?.toISOString() || null,
    completedAt: task.completedAt?.toISOString() || null,
    rank: task.rank ?? null,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
  };
}

export async function deleteProjectTask(
  userId: string,
  projectId: string,
  taskId: string
): Promise<boolean> {
  const project = await Project.findOne({
    _id: new Types.ObjectId(projectId),
    userId: new Types.ObjectId(userId),
  }).select('_id').lean();

  if (!project) return false;

  const task = await ProjectTask.findOneAndDelete({
    _id: new Types.ObjectId(taskId),
    projectId: new Types.ObjectId(projectId),
  });

  return Boolean(task);
}

export async function createProjectMilestone(
  userId: string,
  projectId: string,
  payload: ApiProjectMilestoneCreatePayload
): Promise<ApiProjectMilestone | null> {
  const newMilestone = {
    id: new Types.ObjectId().toHexString(),
    title: payload.title.trim(),
    description: (payload.description ?? '').trim(),
    status: 'pending' as const,
    dueDate: payload.dueDate ? new Date(payload.dueDate) : null,
    completedAt: null,
    taskCount: 0,
    completedTaskCount: 0,
  };

  const updated = await Project.findOneAndUpdate(
    { _id: new Types.ObjectId(projectId), userId: new Types.ObjectId(userId) },
    { $push: { milestones: newMilestone } },
    { new: true, runValidators: true }
  ).lean();

  if (!updated) return null;

  await cacheManager.invalidateDashboard(userId);
  await invalidateCacheTag(portfolioTag(userId));

  createActivity(userId, {
    type: 'project_updated',
    title: `Added milestone "${newMilestone.title}" to ${updated.name}`,
    description: newMilestone.description || 'Added project milestone',
    platform: 'devtrack',
    url: (updated.repoUrl as string) ?? null,
    tags: ['project', 'milestone', 'create'],
    metadata: {
      projectId,
      projectName: updated.name as string,
      milestoneId: newMilestone.id,
    },
  }).catch((err: unknown) => {
    logger.warn('Failed to log milestone create activity', { error: err instanceof Error ? err.message : String(err) });
  });

  const saved = (updated.milestones ?? []).find((m) => m.id === newMilestone.id);
  return mapMilestoneToApi((saved ?? newMilestone) as unknown as Record<string, unknown>);
}

export async function updateProjectMilestone(
  userId: string,
  projectId: string,
  milestoneId: string,
  payload: ApiProjectMilestoneUpdatePayload
): Promise<ApiProjectMilestone | null> {
  const projectObjId = new Types.ObjectId(projectId);
  const userObjId = new Types.ObjectId(userId);

  const existingProject = await Project.findOne({
    _id: projectObjId,
    userId: userObjId,
    'milestones.id': milestoneId,
  })
    .select('name repoUrl milestones')
    .lean();

  if (!existingProject) return null;

  const current = (existingProject.milestones ?? []).find((m) => m.id === milestoneId);
  if (!current) return null;

  const nextStatus = payload.status ?? current.status;
  const nextCompletedAt =
    nextStatus === 'completed'
      ? current.status === 'completed' && current.completedAt
        ? current.completedAt
        : new Date()
      : null;
  const nextTitle = payload.title !== undefined ? payload.title.trim() : current.title;
  const nextDescription =
    payload.description !== undefined ? payload.description.trim() : current.description;
  const nextDueDate =
    payload.dueDate !== undefined
      ? payload.dueDate
        ? new Date(payload.dueDate)
        : null
      : current.dueDate;

  const [taskCounts] = await ProjectTask.aggregate<{ total: number; done: number }>([
    { $match: { projectId: projectObjId, milestoneId } },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        done: { $sum: { $cond: [{ $eq: ['$status', 'done'] }, 1, 0] } },
      },
    },
  ]);

  const updated = await Project.findOneAndUpdate(
    { _id: projectObjId, userId: userObjId, 'milestones.id': milestoneId },
    {
      $set: {
        'milestones.$.title': nextTitle,
        'milestones.$.description': nextDescription,
        'milestones.$.status': nextStatus,
        'milestones.$.dueDate': nextDueDate,
        'milestones.$.completedAt': nextCompletedAt,
        'milestones.$.taskCount': taskCounts?.total ?? current.taskCount ?? 0,
        'milestones.$.completedTaskCount': taskCounts?.done ?? current.completedTaskCount ?? 0,
      },
    },
    { new: true, runValidators: true }
  ).lean();

  if (!updated) return null;

  await cacheManager.invalidateDashboard(userId);
  await invalidateCacheTag(portfolioTag(userId));

  createActivity(userId, {
    type: 'project_updated',
    title: `Updated milestone "${nextTitle}" in ${updated.name}`,
    description: `status → ${nextStatus}`,
    platform: 'devtrack',
    url: (updated.repoUrl as string) ?? null,
    tags: ['project', 'milestone', 'update'],
    metadata: {
      projectId,
      projectName: updated.name as string,
      milestoneId,
      status: nextStatus,
    },
  }).catch((err: unknown) => {
    logger.warn('Failed to log milestone update activity', { error: err instanceof Error ? err.message : String(err) });
  });

  const saved = (updated.milestones ?? []).find((m) => m.id === milestoneId);
  return saved ? mapMilestoneToApi(saved as unknown as Record<string, unknown>) : null;
}

export async function deleteProjectMilestone(
  userId: string,
  projectId: string,
  milestoneId: string
): Promise<boolean> {
  const projectObjId = new Types.ObjectId(projectId);
  const userObjId = new Types.ObjectId(userId);

  const updated = await Project.findOneAndUpdate(
    { _id: projectObjId, userId: userObjId, 'milestones.id': milestoneId },
    { $pull: { milestones: { id: milestoneId } } },
    { new: false }
  ).lean();

  if (!updated) return false;

  await ProjectTask.updateMany({ projectId: projectObjId, milestoneId }, { $set: { milestoneId: null } });
  await cacheManager.invalidateDashboard(userId);
  await invalidateCacheTag(portfolioTag(userId));

  createActivity(userId, {
    type: 'project_updated',
    title: `Removed milestone from ${updated.name}`,
    description: `Deleted milestone ${milestoneId}`,
    platform: 'devtrack',
    url: (updated.repoUrl as string) ?? null,
    tags: ['project', 'milestone', 'delete'],
    metadata: {
      projectId,
      projectName: updated.name as string,
      milestoneId,
    },
  }).catch((err: unknown) => {
    logger.warn('Failed to log milestone delete activity', { error: err instanceof Error ? err.message : String(err) });
  });

  return true;
}

export type ProjectSyncResult = 'synced' | 'not_found' | 'unsupported_repo' | 'upstream_error' | 'repo_changed';

export async function syncProject(userId: string, projectId: string): Promise<ProjectSyncResult> {
  const project = await Project.findOne({
    _id: new Types.ObjectId(projectId),
    userId: new Types.ObjectId(userId),
  });

  if (!project) return 'not_found';
  const repository = parseGitHubRepositoryUrl(project.repoUrl);
  if (!repository) return 'unsupported_repo';

  let metrics;
  try {
    metrics = await fetchGitHubProjectMetrics(repository);
  } catch (error) {
    logger.warn('Project GitHub sync failed', { projectId, error: error instanceof Error ? error.message : String(error) });
    return 'upstream_error';
  }

  const updated = await Project.findOneAndUpdate(
    { _id: project._id, userId: project.userId, repoUrl: project.repoUrl },
    { $set: metrics },
    { new: true }
  );
  if (updated) {
    await VerifiedProjectIngestionService.ingestAfterChange(userId, updated._id);
    await cacheManager.invalidateDashboard(userId);
    await invalidateCacheTag(portfolioTag(userId));
  }
  return updated ? 'synced' : 'repo_changed';
}

function mapMilestoneToApi(milestone: Record<string, unknown>): ApiProjectMilestone {
  const rawDue = milestone.dueDate;
  const rawCompleted = milestone.completedAt;
  return {
    id: String(milestone.id ?? ''),
    title: String(milestone.title ?? ''),
    description: String(milestone.description ?? ''),
    status: (milestone.status as ApiProjectMilestone['status']) || 'pending',
    dueDate:
      rawDue instanceof Date ? rawDue.toISOString() : typeof rawDue === 'string' ? rawDue : null,
    completedAt:
      rawCompleted instanceof Date
        ? rawCompleted.toISOString()
        : typeof rawCompleted === 'string'
        ? rawCompleted
        : null,
    taskCount: Number(milestone.taskCount ?? 0),
    completedTaskCount: Number(milestone.completedTaskCount ?? 0),
  };
}

function mapProjectToApi(project: Record<string, unknown> & { _id: { toString(): string } }): ApiProject {
  const breakdown = Array.isArray(project._taskBreakdown)
    ? (project._taskBreakdown as Array<{ _id: string | null; total: number; done: number }>)
    : [];

  let totalTasks = 0;
  let doneTasks = 0;
  const milestoneCounts = new Map<string, { total: number; done: number }>();

  for (const group of breakdown) {
    const total = Number(group.total ?? 0);
    const done = Number(group.done ?? 0);
    totalTasks += total;
    doneTasks += done;
    if (typeof group._id === 'string' && group._id.length > 0) {
      milestoneCounts.set(group._id, { total, done });
    }
  }

  const taskStats = project.taskStats
    ? {
        total: Number((project.taskStats as { total?: number }).total ?? 0),
        done: Number((project.taskStats as { done?: number }).done ?? 0),
      }
    : { total: totalTasks, done: doneTasks };

  const rawMilestones = Array.isArray(project.milestones)
    ? (project.milestones as Array<Record<string, unknown>>)
    : [];

  const milestones = rawMilestones.map((m) => {
    const id = String(m.id ?? '');
    const liveCounts = milestoneCounts.get(id);
    return mapMilestoneToApi({
      ...m,
      taskCount: liveCounts ? liveCounts.total : Number(m.taskCount ?? 0),
      completedTaskCount: liveCounts ? liveCounts.done : Number(m.completedTaskCount ?? 0),
    });
  });

  return {
    id: (project._id as Types.ObjectId).toString(),
    name: project.name as string,
    description: project.description as string,
    repoUrl: (project.repoUrl as string) || null,
    liveUrl: (project.liveUrl as string) || null,
    techStack: (project.techStack as string[]) || [],
    status: project.status as ApiProject['status'],
    visibility: project.visibility as ApiProject['visibility'],
    thumbnailUrl: (project.thumbnailUrl as string) || null,
    stars: (project.stars as number) || 0,
    forks: (project.forks as number) || 0,
    language: (project.language as string) || '',
    totalCommits: (project.totalCommits as number) || 0,
    totalPullRequests: (project.totalPullRequests as number) || 0,
    totalIssues: (project.totalIssues as number) || 0,
    openIssues: (project.openIssues as number) || 0,
    lastCommitAt: project.lastCommitAt ? (project.lastCommitAt as Date).toISOString() : null,
    lastCommitMessage: (project.lastCommitMessage as string) || null,
    contributors: (project.contributors as ApiProject['contributors']) || [],
    milestones,
    taskStats,
    createdAt: (project.createdAt as Date).toISOString(),
    updatedAt: (project.updatedAt as Date).toISOString(),
  };
}
