import { describe, it, expect, beforeEach } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { handleSseEvent } from './eventHandlers';
import { useNotificationStore } from '../../store/notificationStore';
import type { SseEvent } from '../../hooks/useSse';

describe('handleSseEvent — streak_at_risk deduplication and auto-resolve', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient();
    useNotificationStore.getState().clearAll();
  });

  it('coalesces same-day streak_at_risk events and formats contextual copy', () => {
    const baseEvent = {
      type: 'streak_at_risk',
      timestamp: new Date().toISOString(),
      payload: { currentStreak: 5, hoursRemaining: 3 },
    } as unknown as SseEvent;

    handleSseEvent(baseEvent, queryClient);
    handleSseEvent(
      {
        ...baseEvent,
        payload: { currentStreak: 5, hoursRemaining: 1 },
      } as unknown as SseEvent,
      queryClient
    );

    const { notifications, unreadCount } = useNotificationStore.getState();
    expect(notifications).toHaveLength(1);
    expect(unreadCount).toBe(1);
    expect(notifications[0].title).toBe('5-Day Streak at Risk');
    expect(notifications[0].body).toContain('Less than 1 hour left today');
  });

  it('auto-resolves streak_at_risk notifications when xp_updated awards XP', () => {
    handleSseEvent(
      {
        type: 'streak_at_risk',
        timestamp: new Date().toISOString(),
        payload: { currentStreak: 4, hoursRemaining: 2 },
      } as unknown as SseEvent,
      queryClient
    );

    expect(useNotificationStore.getState().unreadCount).toBe(1);

    handleSseEvent(
      {
        type: 'xp_updated',
        timestamp: new Date().toISOString(),
        payload: { newTotalXp: 120, xpAwarded: 20, reason: 'problem_solved' },
      } as unknown as SseEvent,
      queryClient
    );

    const { notifications, unreadCount } = useNotificationStore.getState();
    expect(notifications[0].read).toBe(true);
    expect(unreadCount).toBe(0);
  });
});
