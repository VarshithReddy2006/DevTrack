import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import {
  createProjectMilestone,
  createProjectTask,
  deleteProject,
  deleteProjectMilestone,
  fetchProject,
  fetchProjectTasks,
  syncProject,
  updateProject,
  updateProjectMilestone,
  updateProjectTask,
} from '../../../services/projectsService';
import { useProjectsStore } from '../../../store/projectsStore';
import type { ApiProject, ApiProjectTask } from '../../../types/api.types';
import { ProjectDetailDrawer } from './ProjectDetailDrawer';

vi.mock('../../../services/projectsService', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../../services/projectsService')>(),
  fetchProject: vi.fn(),
  fetchProjectTasks: vi.fn(),
  syncProject: vi.fn(),
  updateProject: vi.fn(),
  deleteProject: vi.fn(),
  createProjectTask: vi.fn(),
  updateProjectTask: vi.fn(),
  createProjectMilestone: vi.fn(),
  updateProjectMilestone: vi.fn(),
  deleteProjectMilestone: vi.fn(),
}));

const project: ApiProject = {
  id: 'project-1', name: 'DevTrack', description: '', repoUrl: 'https://github.com/example/devtrack.git',
  liveUrl: null, techStack: [], status: 'planning', visibility: 'private', thumbnailUrl: null,
  stars: 2, forks: 0, language: 'TypeScript', totalCommits: 0, totalPullRequests: 0,
  totalIssues: 0, openIssues: 0, lastCommitAt: null, lastCommitMessage: null,
  contributors: [], milestones: [], createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z',
};

function renderProject(repoUrl: string | null = project.repoUrl) {
  vi.mocked(fetchProject).mockResolvedValue({ success: true, timestamp: '', message: '', data: { ...project, repoUrl } });
  vi.mocked(fetchProjectTasks).mockResolvedValue({ success: true, timestamp: '', message: '', data: [] });
  render(<ProjectDetailDrawer projectId={project.id} onClose={vi.fn()} />);
}

afterEach(() => {
  cleanup();
  useProjectsStore.getState().reset();
  vi.resetAllMocks();
});

it.each([null, 'https://gitlab.com/example/devtrack', 'https://github.com/example/devtrack/issues'])(
  'omits Sync from GitHub for repository URL %s', async (repoUrl) => {
    renderProject(repoUrl);
    await screen.findByRole('heading', { name: 'DevTrack' });
    expect(screen.queryByRole('button', { name: 'Sync from GitHub' })).toBeNull();
  },
);

it('prevents duplicate clicks and refreshes the displayed metrics after sync', async () => {
  renderProject();
  const action = await screen.findByRole('button', { name: 'Sync from GitHub' });
  expect(screen.getByText('2')).toBeInTheDocument();

  let finish!: (result: Awaited<ReturnType<typeof syncProject>>) => void;
  vi.mocked(syncProject).mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
  fireEvent.click(action);
  expect(action).toBeDisabled();
  expect(action).toHaveTextContent('Syncing from GitHub');
  fireEvent.click(action);
  expect(syncProject).toHaveBeenCalledTimes(1);
  expect(syncProject).toHaveBeenCalledWith(project.id);

  vi.mocked(fetchProject).mockResolvedValue({ success: true, timestamp: '', message: '', data: { ...project, stars: 42 } });
  await act(async () => finish({ success: true, timestamp: '', message: 'Project synced successfully' }));
  expect(await screen.findByText('42')).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('GitHub metrics refreshed');
  expect(action).toBeEnabled();
});

it('reports sync failures and allows retry without changing the visible metrics', async () => {
  renderProject();
  const action = await screen.findByRole('button', { name: 'Sync from GitHub' });
  vi.mocked(syncProject).mockRejectedValue({ message: 'GitHub repository sync failed' });
  fireEvent.click(action);

  expect(await screen.findByRole('alert')).toHaveTextContent(/GitHub repository sync failed.*try again/i);
  expect(screen.getByText('2')).toBeInTheDocument();
  await waitFor(() => expect(action).toBeEnabled());
});

it('supports header status quick-switcher and Edit Project modal with Live URL', async () => {
  const updatedProject: ApiProject = {
    ...project,
    status: 'completed',
    liveUrl: 'https://devtrack.app',
  };
  vi.mocked(updateProject).mockResolvedValue({
    success: true,
    timestamp: '',
    message: 'Updated',
    data: updatedProject,
  });

  renderProject();
  await screen.findByRole('heading', { name: 'DevTrack' });

  // Quick-switch status from header pill
  fireEvent.click(screen.getByRole('button', { name: 'Completed' }));
  await waitFor(() => {
    expect(updateProject).toHaveBeenCalledWith('project-1', { status: 'completed' });
  });

  // Open Edit Project modal cleanly with Live URL field
  fireEvent.click(screen.getByRole('button', { name: /Edit Project/i }));
  expect(screen.getByRole('dialog', { name: 'Edit Project' })).toBeInTheDocument();

  const liveUrlInput = screen.getByLabelText('Live URL');
  fireEvent.change(liveUrlInput, { target: { value: 'https://devtrack.app' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save Project' }));

  await waitFor(() => {
    expect(updateProject).toHaveBeenCalledWith(
      'project-1',
      expect.objectContaining({
        name: 'DevTrack',
        liveUrl: 'https://devtrack.app',
      })
    );
  });
});

it('creates priority tasks inline and edits tasks in non-stacked view with Due Date', async () => {
  const sampleTask: ApiProjectTask = {
    id: 'task-1',
    projectId: 'project-1',
    milestoneId: null,
    title: 'Implement auth',
    description: 'Set up JWT check',
    status: 'todo',
    priority: 'medium',
    assigneeId: null,
    labels: ['backend'],
    dueDate: '2026-12-15T00:00:00.000Z',
    completedAt: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  };

  vi.mocked(fetchProject).mockResolvedValue({
    success: true,
    timestamp: '',
    message: '',
    data: project,
  });
  vi.mocked(fetchProjectTasks).mockResolvedValue({
    success: true,
    timestamp: '',
    message: '',
    data: [sampleTask],
  });
  vi.mocked(createProjectTask).mockResolvedValue({
    success: true,
    timestamp: '',
    message: '',
    data: { ...sampleTask, id: 'task-2', title: 'Write tests', priority: 'high' },
  });
  vi.mocked(updateProjectTask).mockResolvedValue({
    success: true,
    timestamp: '',
    message: '',
    data: { ...sampleTask, status: 'done', priority: 'critical', dueDate: '2026-12-28T00:00:00.000Z' },
  });

  render(<ProjectDetailDrawer projectId={project.id} onClose={vi.fn()} />);
  await screen.findByRole('heading', { name: 'DevTrack' });

  fireEvent.click(screen.getByRole('button', { name: /Tasks/i }));

  // Create inline task with priority selection
  const addButtons = screen.getAllByRole('button', { name: /Add task/i });
  fireEvent.click(addButtons[0]!);
  fireEvent.change(screen.getByLabelText('New task priority'), { target: { value: 'high' } });
  fireEvent.change(screen.getByPlaceholderText('Task title...'), { target: { value: 'Write tests' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));

  await waitFor(() => {
    expect(createProjectTask).toHaveBeenCalledWith(
      'project-1',
      expect.objectContaining({
        title: 'Write tests',
        priority: 'high',
        status: 'todo',
      })
    );
  });

  // Open task in non-stacked sub-view (no second dialog overlay!)
  fireEvent.click(screen.getByRole('button', { name: 'Implement auth' }));
  expect(screen.getByTestId('task-editor-panel')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Back to Tasks/i })).toBeInTheDocument();

  const dueDateInput = screen.getByLabelText('Due Date') as HTMLInputElement;
  expect(dueDateInput.value).toBe('2026-12-15');
  fireEvent.change(dueDateInput, { target: { value: '2026-12-28' } });
  fireEvent.click(screen.getByRole('button', { name: 'Critical' }));
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

  await waitFor(() => {
    expect(updateProjectTask).toHaveBeenCalledWith(
      'project-1',
      'task-1',
      expect.objectContaining({
        status: 'done',
        priority: 'critical',
        dueDate: '2026-12-28T00:00:00.000Z',
      })
    );
  });
});

it('creates, toggles completion, and deletes milestones interactively', async () => {
  const initialMilestone = {
    id: 'ms-1',
    title: 'Alpha Launch',
    description: 'Core APIs ready',
    status: 'pending' as const,
    dueDate: '2026-12-18T00:00:00.000Z',
    completedAt: null,
    taskCount: 3,
    completedTaskCount: 1,
  };

  vi.mocked(fetchProject).mockResolvedValue({
    success: true,
    timestamp: '',
    message: '',
    data: { ...project, milestones: [initialMilestone] },
  });
  vi.mocked(fetchProjectTasks).mockResolvedValue({
    success: true,
    timestamp: '',
    message: '',
    data: [],
  });
  vi.mocked(createProjectMilestone).mockResolvedValue({
    success: true,
    timestamp: '',
    message: '',
    data: { ...initialMilestone, id: 'ms-2', title: 'v1.0 Launch' },
  });
  vi.mocked(updateProjectMilestone).mockResolvedValue({
    success: true,
    timestamp: '',
    message: '',
    data: { ...initialMilestone, status: 'completed', completedAt: '2026-12-05T00:00:00Z' },
  });
  vi.mocked(deleteProjectMilestone).mockResolvedValue({
    success: true,
    timestamp: '',
    message: 'Deleted',
    deletedId: 'ms-1',
  });

  render(<ProjectDetailDrawer projectId={project.id} onClose={vi.fn()} />);
  await screen.findByRole('heading', { name: 'DevTrack' });

  fireEvent.click(screen.getByRole('button', { name: /Milestones/i }));
  expect(screen.getByText('Alpha Launch')).toBeInTheDocument();

  // Add milestone
  fireEvent.click(screen.getByRole('button', { name: 'Add Milestone' }));
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'v1.0 Launch' } });
  fireEvent.change(screen.getByLabelText('Milestone due date'), { target: { value: '2026-12-30' } });
  fireEvent.click(screen.getByRole('button', { name: 'Create Milestone' }));

  await waitFor(() => {
    expect(createProjectMilestone).toHaveBeenCalledWith('project-1', {
      title: 'v1.0 Launch',
      description: '',
      dueDate: '2026-12-30T00:00:00.000Z',
    });
  });

  // 1-click completion toggle
  fireEvent.click(screen.getByRole('checkbox', { name: 'Mark Alpha Launch completed' }));
  await waitFor(() => {
    expect(updateProjectMilestone).toHaveBeenCalledWith('project-1', 'ms-1', {
      status: 'completed',
    });
  });

  // Delete milestone
  fireEvent.click(screen.getByRole('button', { name: 'Delete milestone Alpha Launch' }));
  await waitFor(() => {
    expect(deleteProjectMilestone).toHaveBeenCalledWith('project-1', 'ms-1');
  });
});

it('allows deleting project from drawer header confirmation', async () => {
  const onClose = vi.fn();
  vi.mocked(fetchProject).mockResolvedValue({ success: true, timestamp: '', message: '', data: project });
  vi.mocked(fetchProjectTasks).mockResolvedValue({ success: true, timestamp: '', message: '', data: [] });
  vi.mocked(deleteProject).mockResolvedValue({ success: true, timestamp: '', message: 'Deleted', deletedId: 'project-1' });

  render(<ProjectDetailDrawer projectId={project.id} onClose={onClose} />);
  await screen.findByRole('heading', { name: 'DevTrack' });

  fireEvent.click(screen.getByRole('button', { name: 'Delete current project' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm Delete' }));

  await waitFor(() => {
    expect(deleteProject).toHaveBeenCalledWith('project-1');
    expect(onClose).toHaveBeenCalled();
  });
});

it('renders full-page workspace variant cleanly without "Last commit never" or double-plus milestone text', async () => {
  const onClose = vi.fn();
  const onFocusProject = vi.fn();
  vi.mocked(fetchProject).mockResolvedValue({
    success: true,
    timestamp: '',
    message: '',
    data: { ...project, repoUrl: 'https://github.com/example/devtrack', lastCommitAt: null },
  });
  vi.mocked(fetchProjectTasks).mockResolvedValue({ success: true, timestamp: '', message: '', data: [] });

  render(
    <ProjectDetailDrawer
      variant="workspace"
      projectId={project.id}
      onClose={onClose}
      onFocusProject={onFocusProject}
    />
  );

  expect(await screen.findByTestId('project-workspace-view')).toBeInTheDocument();
  expect(screen.queryByText(/Last commit never/i)).toBeNull();
  expect(screen.getByText(/GitHub repo linked/i)).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Focus Sprint' }));
  expect(onFocusProject).toHaveBeenCalledWith('project-1');

  fireEvent.click(screen.getByRole('button', { name: 'All Projects' }));
  expect(onClose).toHaveBeenCalledOnce();
});
