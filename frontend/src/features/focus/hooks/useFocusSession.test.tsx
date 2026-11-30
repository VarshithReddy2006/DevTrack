import { StrictMode, type PropsWithChildren } from 'react';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useFocusSession } from './useFocusSession';
import { focusService, type FocusSessionModel } from '../services/focusService';

const session: FocusSessionModel = {
  _id: 'session-123',
  userId: 'user-1',
  mode: 'deep_work',
  status: 'open',
  startedAt: new Date(0).toISOString(),
  plannedSec: 1,
  pausedSec: 0,
};

const strictModeWrapper = ({ children }: PropsWithChildren) => (
  <StrictMode>{children}</StrictMode>
);

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(focusService, 'getActiveSession').mockResolvedValue(null);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('useFocusSession auto-completion', () => {
  it('completes a session once when the timer reaches zero under StrictMode', async () => {
    vi.spyOn(focusService, 'startSession').mockResolvedValue(session);
    vi.spyOn(focusService, 'completeSession').mockResolvedValue({
      ...session,
      status: 'completed',
    });
    const { result } = renderHook(() => useFocusSession(), { wrapper: strictModeWrapper });

    await act(async () => {
      await Promise.resolve();
      await result.current.startSession('deep_work', 1);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });

    expect(focusService.completeSession).toHaveBeenCalledOnce();
    expect(focusService.completeSession).toHaveBeenCalledWith(session._id);
    expect(result.current.status).toBe('idle');
    expect(result.current.isResultDialogOpen).toBe(true);
  });

  it('surfaces auto-completion failures without an unhandled rejection', async () => {
    vi.spyOn(focusService, 'startSession').mockResolvedValue(session);
    vi.spyOn(focusService, 'completeSession').mockRejectedValue(new Error('offline'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { result } = renderHook(() => useFocusSession(), { wrapper: strictModeWrapper });

    await act(async () => {
      await Promise.resolve();
      await result.current.startSession('deep_work', 1);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });

    expect(focusService.completeSession).toHaveBeenCalledOnce();
    expect(result.current.status).toBe('paused');
    expect(result.current.completionError).toBe('Could not complete focus session. Please try again.');
  });
});
