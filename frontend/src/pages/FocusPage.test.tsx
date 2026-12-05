import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FocusPage from './FocusPage';
import { useRuntimeState, type RuntimeState } from '../hooks/useRuntimeState';
import { focusService } from '../features/focus/services/focusService';
import { useMissionStore } from '../store/missionStore';
import { useProjectsStore } from '../store/projectsStore';

vi.mock('../hooks/useRuntimeState', () => ({ useRuntimeState: vi.fn() }));
vi.mock('../services/activityService', () => ({
  activityService: {
    startFocusSession: vi.fn(),
    pauseFocusSession: vi.fn(),
    resumeFocusSession: vi.fn(),
    cancelFocusSession: vi.fn(),
    stopFocusSession: vi.fn(),
    heartbeatFocusSession: vi.fn(),
  },
}));

function renderFocusPage(initialEntry = '/focus') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <FocusPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('FocusPage Studio', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.title = 'DevTrack';
    vi.clearAllMocks();

    vi.mocked(useRuntimeState).mockReturnValue({
      data: { sessionContext: null } as unknown as RuntimeState,
      loading: false,
      error: null,
      refetch: vi.fn(),
    });

    vi.spyOn(focusService, 'getTodaySummary').mockResolvedValue({
      todayMinutes: 50,
      completedSessionsToday: 2,
      currentStreak: 4,
    });
    vi.spyOn(focusService, 'getHistory').mockResolvedValue([]);

    useMissionStore.setState({
      missions: [
        {
          id: 'm1',
          title: 'DevTrack Runtime Stabilization',
          description: 'Core stabilization',
          status: 'active',
          priority: 'high',
          category: 'backend',
          progress: 45,
          executionConfidence: 72,
          velocity: 92,
          linkedTasks: 7,
          completedTasks: 3,
          focusSessions: 2,
          focusHours: 1.5,
          deepWorkHours: 1.5,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
          estimatedHours: 10,
          actualHours: 1.5,
          tags: ['backend'],
          aiInsight: 'Steady progress',
          health: 'healthy',
          blocked: false,
          streakContribution: 1,
          notes: '',
          sessions: [],
        },
      ],
      activeMissionId: 'm1',
    });

    useProjectsStore.setState({
      listData: {
        projects: [
          {
            id: 'proj-42',
            name: 'Realtime Graph Engine',
          } as never,
        ],
      } as never,
    });
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    document.title = 'DevTrack';
    vi.restoreAllMocks();
  });

  it('renders a distraction-free 2-column Focus Studio with zero mock intelligence widgets', async () => {
    renderFocusPage();

    expect(screen.getByRole('heading', { name: 'Focus Studio' })).toBeDefined();
    expect(screen.getByTestId('focus-companion-panel')).toBeDefined();
    expect(await screen.findByText('2 sprints completed')).toBeDefined();

    // Ensure all removed heavy / mock sections stay out of /focus
    expect(screen.queryByText(/Operational Momentum/i)).toBeNull();
    expect(screen.queryByText(/Runtime Intelligence/i)).toBeNull();
    expect(screen.queryByText(/Neural Coaching/i)).toBeNull();
    expect(screen.queryByText(/Session Telemetry/i)).toBeNull();
    expect(screen.queryByText(/Recovery Intelligence/i)).toBeNull();
    expect(screen.queryByText(/Mission Control/i)).toBeNull();
    expect(screen.queryByText(/Live Intelligence/i)).toBeNull();
    expect(screen.queryByText(/Session Memory/i)).toBeNull();
    expect(screen.queryByText(/Peak Focus Window/i)).toBeNull();
  });

  it('pre-selects ?mission= and ?duration= params from DSA deep links cleanly', async () => {
    renderFocusPage('/focus?mission=Binary+Search+Trees&duration=45');
    expect(await screen.findByText('2 sprints completed')).toBeDefined();

    const goalSelect = screen.getByLabelText('Active focus goal') as HTMLSelectElement;
    await waitFor(() => {
      const selectedOption = goalSelect.options[goalSelect.selectedIndex];
      expect(selectedOption?.text).toBe('Binary Search Trees');
    });

    expect(screen.getByText('45:00')).toBeDefined();
    expect(screen.getByText('DSA Sprint Mode')).toBeDefined();
  });

  it('pre-selects ?project= goal when routed from Projects workspace', async () => {
    renderFocusPage('/focus?project=proj-42');
    expect(await screen.findByText('2 sprints completed')).toBeDefined();

    const goalSelect = screen.getByLabelText('Active focus goal') as HTMLSelectElement;
    await waitFor(() => {
      const selectedOption = goalSelect.options[goalSelect.selectedIndex];
      expect(selectedOption?.text).toBe('Realtime Graph Engine');
    });
  });

  it('creates quick goals, persists Sprint Checklist steps, and toggles Zen Mode & History drawer', async () => {
    const view = renderFocusPage();
    expect(await screen.findByText('2 sprints completed')).toBeDefined();

    // Create a Quick Goal inline
    fireEvent.click(screen.getByRole('button', { name: /\+ Quick Goal/i }));
    fireEvent.change(screen.getByLabelText('Quick goal title'), {
      target: { value: 'Ship Focus Studio' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Goal' }));

    const goalSelect = screen.getByLabelText('Active focus goal') as HTMLSelectElement;
    expect(goalSelect.options[goalSelect.selectedIndex]?.text).toBe('Ship Focus Studio');

    // Add & toggle checklist steps
    fireEvent.change(screen.getByLabelText('Add checklist step'), {
      target: { value: 'Implement Web Audio SFX' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));

    fireEvent.change(screen.getByLabelText('Add checklist step'), {
      target: { value: 'Verify shortcuts' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));

    expect(screen.getByText('0/2')).toBeDefined();
    fireEvent.click(screen.getByLabelText('Toggle Implement Web Audio SFX'));
    expect(screen.getByText('1/2')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /Clear done/i }));
    expect(screen.queryByText('Implement Web Audio SFX')).toBeNull();
    expect(screen.getByText('Verify shortcuts')).toBeDefined();

    // Persistence check across remount (active mission + checklist preserved)
    view.unmount();
    renderFocusPage();
    expect(await screen.findByText('2 sprints completed')).toBeDefined();
    expect(screen.getByText('Verify shortcuts')).toBeDefined();

    // Zen Mode toggle & Esc close shows currently active goal
    fireEvent.click(screen.getByRole('button', { name: /Zen Mode \(F\)/i }));
    const zenOverlay = screen.getByTestId('focus-zen-overlay');
    expect(zenOverlay).toBeDefined();
    expect(screen.getByRole('heading', { name: 'Ship Focus Studio' })).toBeDefined();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('focus-zen-overlay')).toBeNull();

    // Focus History drawer
    fireEvent.click(screen.getByRole('button', { name: /Focus History/i }));
    expect(await screen.findByText('No sessions recorded yet')).toBeDefined();
  });
});
