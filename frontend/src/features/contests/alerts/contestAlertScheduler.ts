// frontend/src/features/contests/alerts/contestAlertScheduler.ts

export interface ContestAlertItem {
  id: string;
  name: string;
  platform: string;
  startTime: string | Date;
  url: string;
}

const activeTimers = new Map<string, number>();

/**
 * Requests browser notification permission if not yet decided.
 */
export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'denied';
  }
  if (Notification.permission === 'granted' || Notification.permission === 'denied') {
    return Notification.permission;
  }
  try {
    return await Notification.requestPermission();
  } catch (err) {
    console.warn('[contestAlertScheduler] Permission request error:', err);
    return 'default';
  }
}

/**
 * Registers the Service Worker for background and offline contest alerts.
 */
export async function registerContestServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    return registration;
  } catch (err) {
    console.warn('[contestAlertScheduler] Service Worker registration failed:', err);
    return null;
  }
}

/**
 * Schedules a local alert 30 minutes before a contest start time.
 */
export function scheduleContestAlert(contest: ContestAlertItem): number | null {
  if (typeof window === 'undefined') return null;

  const startMs = new Date(contest.startTime).getTime();
  const alertMs = startMs - 30 * 60 * 1000;
  const nowMs = Date.now();
  const delayMs = alertMs - nowMs;

  // Clear existing timer for this contest if any
  if (activeTimers.has(contest.id)) {
    window.clearTimeout(activeTimers.get(contest.id));
    activeTimers.delete(contest.id);
  }

  // If the 30-minute alert window has already passed, don't schedule
  if (delayMs < 0) {
    return null;
  }

  // Schedule notification
  const timerId = window.setTimeout(async () => {
    activeTimers.delete(contest.id);

    if (Notification.permission !== 'granted') return;

    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: 'SHOW_CONTEST_NOTIFICATION',
        contestId: contest.id,
        contestName: contest.name,
        platform: contest.platform,
        url: contest.url,
        message: `${contest.name} on ${contest.platform.toUpperCase()} starts in 30 minutes!`,
      });
    } else {
      new Notification(`Upcoming Contest: ${contest.name}`, {
        body: `${contest.name} on ${contest.platform.toUpperCase()} starts in 30 minutes!`,
        icon: '/favicon.svg',
      });
    }
  }, delayMs);

  activeTimers.set(contest.id, timerId);
  return timerId;
}

function dispatchLocalContestNotification(
  id: string,
  title: string,
  body: string,
  contest: ContestAlertItem
): void {
  if (typeof window === 'undefined' || Notification.permission !== 'granted') return;
  if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage({
      type: 'SHOW_CONTEST_NOTIFICATION',
      contestId: id,
      contestName: contest.name,
      platform: contest.platform,
      url: contest.url,
      message: body,
    });
  } else {
    new Notification(title, {
      body,
      icon: '/favicon.svg',
    });
  }
}

/**
 * Schedules both a morning-of-day reminder (08:00 local time on the contest day)
 * and a pre-start reminder (default 120 minutes / 2 hours or 60 minutes / 1 hour before start).
 */
export function scheduleContestMorningAndLeadAlerts(
  contest: ContestAlertItem,
  leadMinutes: 120 | 60 = 120
): void {
  if (typeof window === 'undefined' || Notification.permission !== 'granted') return;

  const startDate = new Date(contest.startTime);
  const startMs = startDate.getTime();
  if (!Number.isFinite(startMs) || startMs <= Date.now()) return;

  // 1. Morning-of-day reminder (08:00 local time on contest date)
  const morningDate = new Date(startDate);
  morningDate.setHours(8, 0, 0, 0);
  const morningDelay = morningDate.getTime() - Date.now();
  const morningKey = `${contest.id}:morning`;
  if (activeTimers.has(morningKey)) {
    window.clearTimeout(activeTimers.get(morningKey));
    activeTimers.delete(morningKey);
  }
  if (morningDelay > 0 && morningDelay < 7 * 24 * 60 * 60 * 1000) {
    const t = window.setTimeout(() => {
      activeTimers.delete(morningKey);
      const timeText = startDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      dispatchLocalContestNotification(
        morningKey,
        `Contest Today: ${contest.name}`,
        `${contest.name} on ${contest.platform.toUpperCase()} starts today at ${timeText}.`,
        contest
      );
    }, morningDelay);
    activeTimers.set(morningKey, t);
  }

  // 2. Pre-start reminder (2h or 1h before)
  const leadDelay = startMs - leadMinutes * 60 * 1000 - Date.now();
  const leadKey = `${contest.id}:lead:${leadMinutes}`;
  if (activeTimers.has(leadKey)) {
    window.clearTimeout(activeTimers.get(leadKey));
    activeTimers.delete(leadKey);
  }
  if (leadDelay > 0 && leadDelay < 7 * 24 * 60 * 60 * 1000) {
    const label = leadMinutes === 120 ? '2 hours' : '1 hour';
    const t = window.setTimeout(() => {
      activeTimers.delete(leadKey);
      dispatchLocalContestNotification(
        leadKey,
        `Starting in ${label}: ${contest.name}`,
        `${contest.name} on ${contest.platform.toUpperCase()} starts in ${label}!`,
        contest
      );
    }, leadDelay);
    activeTimers.set(leadKey, t);
  }
}

/**
 * Schedules alerts for multiple upcoming contests if the user has opted in.
 */
export function scheduleAllContestAlerts(
  contests: ContestAlertItem[],
  isOptedIn = true
): void {
  if (!isOptedIn || typeof window === 'undefined' || Notification.permission !== 'granted') {
    return;
  }

  for (const contest of contests) {
    scheduleContestAlert(contest);
  }
}

/**
 * Cancels all pending alert timers.
 */
export function clearScheduledAlerts(): void {
  if (typeof window === 'undefined') return;
  for (const timerId of activeTimers.values()) {
    window.clearTimeout(timerId);
  }
  activeTimers.clear();
}
