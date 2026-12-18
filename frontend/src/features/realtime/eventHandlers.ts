// ============================================================================
// eventHandlers.ts — Centralized SSE Event → UI Action Mapping
// ============================================================================
// Single source of truth for how SSE events affect UI state.
// Called by the SseProvider / AppProviders on each SSE event.
// ============================================================================

import type { QueryClient } from '@tanstack/react-query';
import type { SseEvent } from '../../hooks/useSse';
import { useGamificationStore } from '../../store/gamificationStore';
import { useNotificationStore } from '../../store/notificationStore';
import { useUIStore } from '../../store/uiStore';
import { queryKeys } from '../../lib/queryClient';

// ---------------------------------------------------------------------------
// Handler
// ---------------------------------------------------------------------------

export function handleSseEvent(
  event: SseEvent,
  queryClient: QueryClient
): void {
  const gamification = useGamificationStore.getState();
  const notifications = useNotificationStore.getState();

  switch (event.type) {
    // ─── XP gain ───
    case 'xp_updated': {
      const p = event.payload || {};
      const newXp = p.newTotalXp ?? event.stats?.totalSolved;
      const xpGained = p.xpAwarded ?? event.stats?.easySolved;
      const reason = p.reason;
      if (typeof newXp === 'number') {
        gamification.setLiveXp(newXp);
      }
      if (typeof xpGained === 'number' && xpGained > 0) {
        gamification.enqueueXpReveal(xpGained, reason || null);
        notifications.resolveNotificationsByType?.('streak_at_risk');
      }
      queryClient.invalidateQueries({ queryKey: ['xp', 'state'] });
      break;
    }

    // ─── Level up ───
    case 'level_up': {
      const p = event.payload || {};
      const newLevel = p.newLevel ?? event.stats?.rating;
      const totalXp = p.totalXp ?? event.stats?.totalSolved;
      if (typeof newLevel === 'number') {
        gamification.triggerLevelUp(newLevel, totalXp ?? 0);
        // Auto-dismiss after 5s
        setTimeout(() => {
          useGamificationStore.getState().dismissCurrentOverlay();
        }, 5000);
      }
      queryClient.invalidateQueries({ queryKey: ['xp', 'state'] });
      notifications.addNotification({
        type: 'level_up',
        title: `Level Up!`,
        body: `You've reached Level ${newLevel}!`,
        priority: 'high',
      });
      break;
    }

    // ─── Streak milestone ───
    case 'streak_milestone': {
      const p = event.payload || {};
      const streakDays = p.days ?? event.stats?.totalSolved;
      if (typeof streakDays === 'number') {
        gamification.triggerStreakMilestone(streakDays);
        // Auto-dismiss after 4s
        setTimeout(() => {
          useGamificationStore.getState().dismissCurrentOverlay();
        }, 4000);
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.streak });
      notifications.resolveNotificationsByType?.('streak_at_risk');
      notifications.addNotification({
        type: 'streak_milestone',
        title: `${streakDays} Day Streak! 🔥`,
        body: 'Your consistency is paying off!',
        priority: 'high',
      });
      break;
    }

    // ─── Streak at risk ───
    case 'streak_at_risk': {
      const p = (event.payload || {}) as { currentStreak?: number; hoursRemaining?: number };
      const currentStreak = typeof p.currentStreak === 'number' ? p.currentStreak : undefined;
      const hoursRemaining = typeof p.hoursRemaining === 'number' ? p.hoursRemaining : undefined;
      const title =
        currentStreak && currentStreak > 0
          ? `${currentStreak}-Day Streak at Risk`
          : 'Streak at Risk';
      const body =
        hoursRemaining !== undefined
          ? hoursRemaining <= 1
            ? 'Less than 1 hour left today — log 1 problem or a quick focus session to keep it.'
            : `${hoursRemaining}h left today — log 1 problem or a quick focus session to keep it.`
          : 'Log 1 problem or a quick focus session today to keep your streak alive.';
      notifications.addNotification({
        type: 'streak_at_risk',
        title,
        body,
        priority: 'high',
        tone: 'gentle-nudge',
      });
      break;
    }

    // ─── Mission progress ───
    case 'mission_progress': {
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
      break;
    }

    case 'quest.completed':
    case 'quest.claimed': {
      queryClient.invalidateQueries({ queryKey: queryKeys.quests.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.xp.current });
      break;
    }

    // ─── Achievement unlocked ───
    case 'achievement_unlocked':
    case 'badge_earned': {
      const statsPayload = event.stats as unknown as { id?: string; name?: string; rarity?: string; description?: string; icon?: string };
      const p = event.payload || statsPayload || {};
      gamification.triggerAchievementUnlock({
        id: p.id ?? `achievement-${Date.now()}`,
        name: p.name ?? 'Achievement',
        description: p.description ?? 'You unlocked an achievement!',
        icon: p.icon ?? '🏆',
        rarity: (p.rarity as 'common' | 'rare' | 'epic' | 'legendary') ?? 'common',
      });
      // Auto-dismiss after 4s
      setTimeout(() => {
        useGamificationStore.getState().dismissCurrentOverlay();
      }, 4000);
      queryClient.invalidateQueries({ queryKey: queryKeys.achievements.all });
      notifications.addNotification({
        type: 'achievement_unlocked',
        title: `Achievement Unlocked: ${p.name ?? 'Unknown'}`,
        body: p.description ?? 'Keep it up!',
        priority: 'medium',
      });
      break;
    }

    // ─── Challenge completed ───
    case 'challenge_completed': {
      const p = event.payload || {};
      const challengeId = p.challengeId ?? `challenge-${Date.now()}`;
      const title = p.title ?? 'Daily Challenge';
      const xpReward = p.xpReward ?? 35;

      gamification.triggerChallengeCompleted({
        challengeId,
        title,
        xpReward,
      });

      // Auto-dismiss after 5s
      setTimeout(() => {
        useGamificationStore.getState().dismissCurrentOverlay();
      }, 5000);

      // Invalidate queries
      queryClient.invalidateQueries({ queryKey: ['dailyChallenge', 'today'] });
      queryClient.invalidateQueries({ queryKey: ['xp', 'state'] });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });

      // Show notification
      notifications.addNotification({
        type: 'challenge_completed',
        title: 'Daily Challenge Completed! 🏆',
        body: `You solved "${title}" and earned +${xpReward} XP!`,
        priority: 'high',
      });

      // Add custom green success toast
      useUIStore.getState().addToast({
        type: 'success',
        title: 'Daily Challenge Completed!',
        message: `Awarded +${xpReward} XP for solving "${title}"`,
        duration: 5000,
      });
      break;
    }

    // ─── Sync completed ───
    case 'sync_completed': {
      const p = event.payload || {};
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.dsa.dashboard });
      queryClient.invalidateQueries({ queryKey: ['cp31Sheet'] });
      queryClient.invalidateQueries({ queryKey: ['xp', 'state'] });
      
      const ingested = p.stats?.ingested ?? event.stats?.ingested ?? 0;
      if (ingested > 0) {
        notifications.resolveNotificationsByType?.('streak_at_risk');
      }
      const platformName = event.platform 
        ? event.platform.charAt(0).toUpperCase() + event.platform.slice(1) 
        : 'Platform';

      notifications.addNotification({
        type: 'sync_completed',
        title: `${event.platform ?? 'Platform'} sync complete`,
        body: `${ingested} new submissions ingested`,
        priority: 'low',
        platform: event.platform,
      });

      // Show beautiful custom status toast
      const ui = useUIStore.getState();
      if (ingested > 0) {
        ui.addToast({
          type: 'success',
          title: 'Sync complete',
          message: `${platformName} synced — ${ingested} new submission${ingested === 1 ? '' : 's'} ingested!`,
          duration: 5000,
        });
      } else {
        ui.addToast({
          type: 'info',
          title: 'Ecosystem synced',
          message: `${platformName} synced — No new activity found. Keep coding!`,
          duration: 5000,
        });
      }
      break;
    }

    // ─── Sync failed ───
    case 'sync_failed': {
      queryClient.invalidateQueries({ queryKey: ['cp31Sheet'] });
      const errorMsg = event.stats?.error ?? 'Sync encountered an error';
      const platformName = event.platform 
        ? event.platform.charAt(0).toUpperCase() + event.platform.slice(1) 
        : 'Platform';

      notifications.addNotification({
        type: 'sync_failed',
        title: `${event.platform ?? 'Platform'} sync failed`,
        body: errorMsg,
        priority: 'high',
      });

      // Show red failure toast
      useUIStore.getState().addToast({
        type: 'error',
        title: 'Sync failed',
        message: `${platformName} is unreachable: ${errorMsg}.`,
        duration: 6000,
      });
      break;
    }

    // ─── Notification created (generic) ───
    case 'notification_created': {
      const p = event.stats as unknown as { title?: string; body?: string; priority?: string };
      notifications.addNotification({
        type: 'notification_created',
        title: p?.title ?? 'Notification',
        body: p?.body,
        priority: (p?.priority as 'low' | 'medium' | 'high') ?? 'low',
      });
      break;
    }

    // ─── Runtime state patches → invalidate dashboard ───
    case 'runtime_state_patch':
    case 'runtime_state_full': {
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard.all });
      queryClient.invalidateQueries({ queryKey: ['xp', 'state'] });
      break;
    }

    default:
      break;
  }
}
