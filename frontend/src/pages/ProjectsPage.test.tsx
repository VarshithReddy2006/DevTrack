import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import ProjectsPage from './ProjectsPage';
import {
  createProject,
  fetchProject,
  fetchProjects,
  fetchProjectTasks,
  updateProject,
} from '../services/projectsService';
import { useProjectsStore } from '../store/projectsStore';
import type { ApiProject } from '../types/api.types';

vi.mock('../features/flags/hooks/useFeatureFlags', () => ({ useFeatureFlags: () => ({ isEnabled: () => false }) }));

vi.mock('../services/projectsService', async (importOriginal) => ({
  ...await importOriginal<typeof import('../services/projectsService')>(),
  fetchProjects: vi.fn(),
  fetchProject: vi.fn(),
  fetchProjectTasks: vi.fn(),
  createProject: vi.fn(),
  updateProject: vi.fn(),
  deleteProject: vi.fn(),
}));

const originalIntersectionObserver = globalThis.IntersectionObserver;

beforeAll(() => {
  if (typeof globalThis.IntersectionObserver === 'undefined') {
    globalThis.IntersectionObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() { return []; }
      root = null;
      rootMargin = '';
      thresholds = [];
    } as unknown as typeof IntersectionObserver;
  }
});

afterAll(() => {
  globalThis.IntersectionObserver = originalIntersectionObserver;
});

function FocusLocationMarker() {
  const loc = useLocation();
  return <div data-testid="focus-location">{`${loc.pathname}${loc.search}`}</div>;
}

const projectAlpha: ApiProject = {
  id: 'proj-alpha',
  name: 'Alpha Pipeline',
  description: 'Data ingestion engine',
  repoUrl: 'https://github.com/example/alpha',
  liveUrl: 'https://alpha.devtrack.app',
  techStack: ['Rust', 'Kafka'],
  status: 'completed',
  visibility: 'public',
  thumbnailUrl: null,
  stars: 42,
  forks: 5,
  language: 'Rust',
  totalCommits: 90,
  totalPullRequests: 8,
  totalIssues: 3,
  openIssues: 2,
  lastCommitAt: '2026-12-04T10:00:00.000Z',
  lastCommitMessage: 'Tune worker pool',
  contributors: [],
  milestones: [],
  // Completed status BUT 1 of 2 tasks open -> truthful progress must be 50%, NOT 100%!
  taskStats: { total: 2, done: 1 },
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-12-04T10:00:00.000Z',
};

const projectPaused: ApiProject = {
  id: 'proj-paused',
  name: 'Paused Sandbox',
  description: 'Temporarily paused experiment',
  repoUrl: null,
  liveUrl: null,
  techStack: ['TypeScript'],
  status: 'on_hold',
  visibility: 'private',
  thumbnailUrl: null,
  stars: 120,
  forks: 2,
  language: 'TypeScript',
  totalCommits: 10,
  totalPullRequests: 0,
  totalIssues: 0,
  openIssues: 0,
  lastCommitAt: null,
  lastCommitMessage: null,
  contributors: [],
  milestones: [],
  taskStats: { total: 4, done: 3 },
  createdAt: '2026-10-01T00:00:00.000Z',
  updatedAt: '2026-12-02T10:00:00.000Z',
};

function mockProjectsResponse(projects: ApiProject[]) {
  vi.mocked(fetchProjects).mockResolvedValue({
    success: true,
    timestamp: '',
    message: 'OK',
    data: {
      projects,
      pagination: { page: 1, pageSize: 12, totalItems: projects.length, totalPages: 1, hasNextPage: false, hasPrevPage: false },
      stats: {
        totalProjects: projects.length,
        activeProjects: projects.filter((p) => p.status === 'in_progress' || p.status === 'planning').length,
        completedProjects: projects.filter((p) => p.status === 'completed').length,
        totalCommits: 100,
        totalPullRequests: 8,
        totalIssues: 3,
        languageDistribution: { Rust: 1, TypeScript: 1 },
        commitHistory: [],
      },
    },
  });
}

function renderProjectsPage() {
  return render(
    <MemoryRouter initialEntries={['/projects']}>
      <Routes>
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/focus" element={<FocusLocationMarker />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('ProjectsPage upgrades, sorting, views & Create/Edit modal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useProjectsStore.getState().reset();
    vi.mocked(fetchProject).mockResolvedValue({ success: true, timestamp: '', message: '', data: projectAlpha });
    vi.mocked(fetchProjectTasks).mockResolvedValue({ success: true, timestamp: '', message: '', data: [] });
  });

  afterEach(() => {
    cleanup();
    useProjectsStore.getState().reset();
  });

  it('uses singular/plural project grammar and shows truthful task-driven progress + metrics strip', async () => {
    mockProjectsResponse([projectAlpha]);
    renderProjectsPage();

    expect(await screen.findByText('Alpha Pipeline')).toBeInTheDocument();
    expect(screen.getByTestId('projects-count-label')).toHaveTextContent(/^1\s+project$/);
    // Status is completed, yet 1/2 tasks remain open -> shows 50% rather than 100%
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByText('Open Tasks')).toBeInTheDocument();
    expect(screen.getByText('Total Stars')).toBeInTheDocument();
  });

  it('places on_hold projects into the On Hold board column and sorts by Stars or Name', async () => {
    mockProjectsResponse([projectAlpha, projectPaused]);
    renderProjectsPage();

    expect(await screen.findByText('Alpha Pipeline')).toBeInTheDocument();
    expect(screen.getByTestId('projects-count-label')).toHaveTextContent(/^2\s+projects$/);

    // Sort by Stars -> Paused Sandbox (120 stars) before Alpha Pipeline (42 stars)
    fireEvent.change(screen.getByLabelText('Sort projects'), { target: { value: 'stars' } });
    const openButtons = screen.getAllByRole('button', { name: /Alpha Pipeline|Paused Sandbox/i }).filter((el) => el.hasAttribute('data-project-open'));
    expect(openButtons.map((el) => el.textContent)).toEqual(['Paused Sandbox', 'Alpha Pipeline']);

    // Switch to Board view -> Paused Sandbox sits inside board-col-on_hold, NOT planning
    fireEvent.click(screen.getByRole('button', { name: 'Board view' }));
    const onHoldCol = await screen.findByTestId('board-col-on_hold');
    expect(within(onHoldCol).getByText('Paused Sandbox')).toBeInTheDocument();
    const planningCol = screen.getByTestId('board-col-planning');
    expect(within(planningCol).queryByText('Paused Sandbox')).toBeNull();

    // Switch to List view -> verifies dense table renders truthful progress and quick actions
    fireEvent.click(screen.getByRole('button', { name: 'List view' }));
    expect(screen.getByText('1/2 tasks')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Focus on Alpha Pipeline' })).toBeInTheDocument();
  });

  it('creates projects with interactive tech chips & Live URL inside a viewport-safe modal, edits existing cards, and jumps to Focus', async () => {
    mockProjectsResponse([projectAlpha]);
    vi.mocked(createProject).mockResolvedValue({
      success: true,
      timestamp: '',
      message: 'Created',
      data: projectPaused,
    });
    vi.mocked(updateProject).mockResolvedValue({
      success: true,
      timestamp: '',
      message: 'Updated',
      data: { ...projectAlpha, name: 'Alpha v2' },
    });

    renderProjectsPage();
    expect(await screen.findByText('Alpha Pipeline')).toBeInTheDocument();

    // Open New Project modal -> verify max-h-[90vh] flex layout & Live URL + chip input
    fireEvent.click(screen.getByRole('button', { name: 'New Project' }));
    const createDialog = screen.getByRole('dialog', { name: 'New Project' });
    expect(createDialog.className).toContain('max-h-[90vh]');

    fireEvent.change(screen.getByLabelText('Project Name'), { target: { value: 'New App' } });
    const techInput = screen.getByLabelText('Tech Stack');
    fireEvent.change(techInput, { target: { value: 'React,' } });
    fireEvent.change(techInput, { target: { value: 'Node.js' } });
    fireEvent.keyDown(techInput, { key: 'Enter' });
    expect(screen.getByRole('button', { name: 'Remove React' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove Node.js' })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Live URL'), { target: { value: 'https://newapp.dev' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Project' }));

    await waitFor(() => {
      expect(createProject).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'New App',
          liveUrl: 'https://newapp.dev',
          techStack: ['React', 'Node.js'],
        })
      );
    });

    // Click Edit on card -> Edit Project modal opens cleanly
    fireEvent.click(screen.getByRole('button', { name: 'Edit Alpha Pipeline' }));
    expect(screen.getByRole('dialog', { name: 'Edit Project' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Project Name'), { target: { value: 'Alpha v2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Project' }));

    await waitFor(() => {
      expect(updateProject).toHaveBeenCalledWith(
        'proj-alpha',
        expect.objectContaining({ name: 'Alpha v2' })
      );
    });

    // Click Focus -> navigates to /focus?project=proj-alpha without opening workspace
    fireEvent.click(screen.getByRole('button', { name: 'Focus on Alpha Pipeline' }));
    expect(await screen.findByTestId('focus-location')).toHaveTextContent('/focus?project=proj-alpha');
  });

  it('opens projects in the inline full-page Project Workspace and returns cleanly via All Projects', async () => {
    mockProjectsResponse([projectAlpha]);
    renderProjectsPage();

    expect(await screen.findByText('Alpha Pipeline')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Open Alpha Pipeline' }));

    const workspace = await screen.findByTestId('project-workspace-view');
    expect(workspace).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('Delivery Progress')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'All Projects' }));
    expect(screen.queryByTestId('project-workspace-view')).toBeNull();
    expect(screen.getByText('Alpha Pipeline')).toBeInTheDocument();
  });
});
