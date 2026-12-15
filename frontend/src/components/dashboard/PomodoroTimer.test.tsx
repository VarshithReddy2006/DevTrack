import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PomodoroTimer, focusRemainingSeconds } from './PomodoroTimer';
import { useRuntimeState, type RuntimeState } from '../../hooks/useRuntimeState';
import { activityService } from '../../services/activityService';

vi.mock('../../hooks/useRuntimeState', () => ({ useRuntimeState: vi.fn() }));
vi.mock('../../services/activityService', () => ({ activityService: {
  startFocusSession: vi.fn(), pauseFocusSession: vi.fn(), resumeFocusSession: vi.fn(),
  cancelFocusSession: vi.fn(), stopFocusSession: vi.fn(), heartbeatFocusSession: vi.fn(),
} }));
vi.mock('../../store/missionStore', () => ({ useMissionStore: Object.assign(
  (selector: (state: { getActiveMission: () => null }) => unknown) => selector({ getActiveMission: () => null }),
  { getState: () => ({ getActiveMission: () => null }) },
) }));

beforeEach(() => {
  window.localStorage.clear();
  document.title = 'DevTrack';
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  document.title = 'DevTrack';
  vi.restoreAllMocks();
});

const idleSession: RuntimeState['sessionContext'] = {
  isActive: false,
  problemsThisSession: 0,
  xpThisSession: 0,
};

function runtime(sessionContext: RuntimeState['sessionContext'] | null = idleSession): RuntimeState {
  return { sessionContext: sessionContext ?? idleSession } as RuntimeState;
}

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><PomodoroTimer /></QueryClientProvider>);
}

it('keeps a paused countdown fixed across refetch and reload, then resumes from active time', async () => {
  const now = Date.parse('2026-11-02T11:02:00Z');
  vi.spyOn(Date, 'now').mockReturnValue(now);
  const paused = { isActive: true, status: 'paused' as const, duration: 25, mode: 'deep_work',
    startedAt: '2026-11-02T10:00:00Z', activeDurationMs: 120_000,
    lastResumedAt: null, problemsThisSession: 0, xpThisSession: 0 };
  vi.mocked(useRuntimeState).mockReturnValue({ data: runtime(paused), loading: false, error: null, refetch: vi.fn() });
  const view = mount();
  expect(await screen.findByText('23:00')).toBeTruthy();
  expect(screen.getByText('Paused')).toBeTruthy();
  vi.spyOn(Date, 'now').mockReturnValue(now + 3_600_000);
  vi.mocked(useRuntimeState).mockReturnValue({ data: runtime({ ...paused }), loading: false, error: null, refetch: vi.fn() });
  view.rerender(<QueryClientProvider client={new QueryClient()}><PomodoroTimer /></QueryClientProvider>);
  expect(await screen.findByText('23:00')).toBeTruthy();
  view.unmount();
  mount();
  expect(await screen.findByText('23:00')).toBeTruthy();
  vi.mocked(activityService.resumeFocusSession).mockResolvedValue({ data: { ...paused, status: 'running', lastResumedAt: new Date(now + 3_600_000).toISOString() } } as never);
  fireEvent.click(screen.getByRole('button', { name: /Resume Focus/ }));
  await waitFor(() => expect(activityService.resumeFocusSession).toHaveBeenCalledOnce());
  await waitFor(() => expect(screen.getByText('In Progress')).toBeTruthy());
  expect(focusRemainingSeconds({ ...paused, status: 'running', lastResumedAt: new Date(now + 3_600_000).toISOString() }, now + 3_720_000)).toBe(21 * 60);
}, 15_000);

it('calls the pause endpoint and leaves the timer paused after a refetch', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-11-02T10:02:00Z'));
  const running = { isActive: true, status: 'running' as const, duration: 25, mode: 'deep_work',
    startedAt: '2026-11-02T10:00:00Z', activeDurationMs: 0,
    lastResumedAt: '2026-11-02T10:00:00Z', problemsThisSession: 0, xpThisSession: 0 };
  vi.mocked(useRuntimeState).mockReturnValue({ data: runtime(running), loading: false, error: null, refetch: vi.fn() });
  vi.mocked(activityService.pauseFocusSession).mockResolvedValue({ data: { ...running, status: 'paused', activeDurationMs: 120_000, lastResumedAt: null } } as never);
  mount();
  fireEvent.click(await screen.findByRole('button', { name: 'Pause' }));
  await waitFor(() => expect(activityService.pauseFocusSession).toHaveBeenCalledOnce());
  expect(await screen.findByText('Paused')).toBeTruthy();
  expect(await screen.findByText('23:00')).toBeTruthy();
});

it('omits mock Live Intelligence & Session Memory wings and adjusts duration with presets and +/-5m', () => {
  vi.mocked(useRuntimeState).mockReturnValue({ data: runtime(null), loading: false, error: null, refetch: vi.fn() });
  mount();

  expect(screen.queryByText(/Live Intelligence/i)).toBeNull();
  expect(screen.queryByText(/Session Memory/i)).toBeNull();
  expect(screen.queryByText(/Peak Focus Window/i)).toBeNull();
  expect(screen.queryByText(/View Session History/i)).toBeNull();

  // Default Deep Work duration is 90m -> 90:00
  expect(screen.getByText('90:00')).toBeTruthy();

  // Switch to 25m preset
  fireEvent.click(screen.getByRole('button', { name: '25m' }));
  expect(screen.getByText('25:00')).toBeTruthy();

  // Decrement by 5m and increment by 5m
  fireEvent.click(screen.getByRole('button', { name: 'Decrease duration by 5 minutes' }));
  expect(screen.getByText('20:00')).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Increase duration by 5 minutes' }));
  expect(screen.getByText('25:00')).toBeTruthy();
});

it('updates browser document.title while running and restores original title when reset', async () => {
  document.title = 'DevTrack Studio';
  vi.mocked(useRuntimeState).mockReturnValue({ data: runtime(null), loading: false, error: null, refetch: vi.fn() });
  vi.mocked(activityService.startFocusSession).mockResolvedValue({
    data: {
      isActive: true,
      status: 'running',
      duration: 25,
      mode: 'deep_work',
      startedAt: new Date().toISOString(),
      activeDurationMs: 0,
      lastResumedAt: new Date().toISOString(),
      problemsThisSession: 0,
      xpThisSession: 0,
    },
  } as never);
  vi.mocked(activityService.cancelFocusSession).mockResolvedValue({ data: {} } as never);

  const view = mount();
  fireEvent.click(screen.getByRole('button', { name: '25m' }));
  fireEvent.click(screen.getByRole('button', { name: 'Start Focus' }));

  await waitFor(() => expect(document.title).toContain('Deep Work - DevTrack'));

  fireEvent.click(screen.getByRole('button', { name: 'Reset timer' }));
  await waitFor(() => expect(document.title).toBe('DevTrack Studio'));

  view.unmount();
  expect(document.title).toBe('DevTrack Studio');
});

it('supports Auto Break (5m short / 15m every 4th sprint) locally without polluting work sessions and allows Skip Break', async () => {
  vi.mocked(useRuntimeState).mockReturnValue({ data: runtime(null), loading: false, error: null, refetch: vi.fn() });
  vi.mocked(activityService.startFocusSession).mockImplementation(async (duration, mode) => ({
    data: {
      isActive: true,
      status: 'running',
      duration,
      mode,
      startedAt: new Date().toISOString(),
      activeDurationMs: 0,
      lastResumedAt: new Date().toISOString(),
      problemsThisSession: 0,
      xpThisSession: 0,
    },
  }) as never);
  vi.mocked(activityService.stopFocusSession).mockResolvedValue({
    data: { plannedSec: 1500, mode: 'deep_work', xpAwarded: 25, xpReason: 'qualified', status: 'completed' },
  } as never);

  const onSessionComplete = vi.fn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <PomodoroTimer onSessionComplete={onSessionComplete} />
    </QueryClientProvider>
  );

  fireEvent.click(screen.getByRole('button', { name: /Auto Break \(5m\)/i }));

  // Complete 3 sprints -> each starts a 5m Short Break, then Skip Break cleanly
  for (let i = 0; i < 3; i++) {
    fireEvent.click(screen.getByRole('button', { name: 'Start Focus' }));
    await waitFor(() => expect(screen.getByText('In Progress')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: /Finish & Save/i }));
    await waitFor(() => {
      expect(screen.getAllByText('Short Break').length).toBeGreaterThanOrEqual(1);
    });
    expect(screen.getByText('05:00')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Skip Break/i }));
    expect(screen.getByText('Ready To Focus')).toBeTruthy();
  }

  // 4th sprint transitions into 15m Long Break without extra server startFocusSession calls
  fireEvent.click(screen.getByRole('button', { name: 'Start Focus' }));
  await waitFor(() => expect(screen.getByText('In Progress')).toBeTruthy());
  fireEvent.click(screen.getByRole('button', { name: /Finish & Save/i }));

  await waitFor(() => {
    expect(screen.getAllByText('Long Break').length).toBeGreaterThanOrEqual(1);
  });
  expect(screen.getByText('15:00')).toBeTruthy();
  expect(activityService.startFocusSession).toHaveBeenCalledTimes(4);
  expect(activityService.stopFocusSession).toHaveBeenCalledTimes(4);
  expect(onSessionComplete).toHaveBeenCalledTimes(4);
});

it('handles Space/F/M/R keyboard shortcuts globally and ignores shortcuts while typing in inputs', async () => {
  vi.mocked(useRuntimeState).mockReturnValue({ data: runtime(null), loading: false, error: null, refetch: vi.fn() });
  vi.mocked(activityService.startFocusSession).mockResolvedValue({
    data: {
      isActive: true,
      status: 'running',
      duration: 90,
      mode: 'deep_work',
      startedAt: new Date().toISOString(),
      activeDurationMs: 0,
      lastResumedAt: new Date().toISOString(),
      problemsThisSession: 0,
      xpThisSession: 0,
    },
  } as never);
  vi.mocked(activityService.cancelFocusSession).mockResolvedValue({ data: {} } as never);

  const onToggleZen = vi.fn();
  const onToggleMute = vi.fn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <div>
        <input aria-label="Quick note" />
        <PomodoroTimer onToggleZen={onToggleZen} onToggleMute={onToggleMute} />
      </div>
    </QueryClientProvider>
  );

  // Typing inside input must NOT trigger Space/F/M/R shortcuts
  const input = screen.getByLabelText('Quick note');
  await act(async () => {
    fireEvent.keyDown(input, { key: ' ', bubbles: true });
    fireEvent.keyDown(input, { key: 'f', bubbles: true });
    fireEvent.keyDown(input, { key: 'm', bubbles: true });
    fireEvent.keyDown(input, { key: 'r', bubbles: true });
  });
  expect(activityService.startFocusSession).not.toHaveBeenCalled();
  expect(onToggleZen).not.toHaveBeenCalled();
  expect(onToggleMute).not.toHaveBeenCalled();

  // Global shortcuts trigger cleanly
  fireEvent.keyDown(view.container, { key: 'f', bubbles: true });
  expect(onToggleZen).toHaveBeenCalledOnce();

  fireEvent.keyDown(view.container, { key: 'm', bubbles: true });
  expect(onToggleMute).toHaveBeenCalledOnce();

  fireEvent.keyDown(view.container, { key: ' ', bubbles: true });
  await waitFor(() => expect(activityService.startFocusSession).toHaveBeenCalledOnce());
  await waitFor(() => expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Pause' }).disabled).toBe(false));

  fireEvent.keyDown(view.container, { key: 'r', bubbles: true });
  await waitFor(() => expect(activityService.cancelFocusSession).toHaveBeenCalledOnce());
});

it('recovers from 409 session conflict and ticks down in local fallback mode when server start fails', async () => {
  vi.useFakeTimers();
  try {
    vi.mocked(useRuntimeState).mockReturnValue({ data: runtime(null), loading: false, error: null, refetch: vi.fn() });
    // First attempt hits 409 conflict, cancel + retry succeeds cleanly
    vi.mocked(activityService.startFocusSession)
      .mockRejectedValueOnce({ statusCode: 409, code: 'FOCUS_SESSION_ALREADY_OPEN', message: 'Already open' })
      .mockResolvedValueOnce({
        data: {
          isActive: true,
          status: 'running',
          duration: 25,
          mode: 'deep_work',
          startedAt: new Date(Date.now()).toISOString(),
          activeDurationMs: 0,
          lastResumedAt: new Date(Date.now()).toISOString(),
          problemsThisSession: 0,
          xpThisSession: 0,
        },
      } as never)
      .mockRejectedValueOnce(new Error('Network down'));
    vi.mocked(activityService.cancelFocusSession).mockResolvedValue({ data: { isActive: false } } as never);
    vi.mocked(activityService.stopFocusSession).mockResolvedValue({ data: { isActive: false } } as never);

    const onSessionComplete = vi.fn();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <PomodoroTimer onSessionComplete={onSessionComplete} />
      </QueryClientProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: '25m' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Start Focus' }));
    });
    expect(activityService.cancelFocusSession).toHaveBeenCalledOnce();
    expect(activityService.startFocusSession).toHaveBeenCalledTimes(2);
    expect(screen.getByText('In Progress')).toBeTruthy();

    await act(async () => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByText('24:57')).toBeTruthy();

    // Reset back to idle, then trigger complete server failure -> still starts in local fallback mode
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Reset timer' }));
    });
    expect(screen.getByText('Ready To Focus')).toBeTruthy();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Start Focus' }));
    });
    expect(screen.getByText('In Progress')).toBeTruthy();
    expect(screen.getByText(/Running locally/i)).toBeTruthy();

    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByText('24:58')).toBeTruthy();

    // Pause, resume, and Finish & Save locally without server failure blocking completion
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(screen.getByText('Paused')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Resume Focus' }));
    expect(screen.getByText('In Progress')).toBeTruthy();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Finish & Save/i }));
    });
    expect(onSessionComplete).toHaveBeenCalledWith(expect.objectContaining({ status: 'completed', xpAwarded: 0 }));
  } finally {
    vi.useRealTimers();
  }
});
