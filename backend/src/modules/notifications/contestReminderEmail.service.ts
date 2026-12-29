import { createHash } from 'node:crypto';
import { ContestRegistration } from '../../db/models/contestRegistration.model.js';
import { DsaContest } from '../../db/models/dsaContest.model.js';
import { User } from '../../db/models/user.model.js';
import { UserSettings } from '../../db/models/userSettings.model.js';
import { resolveTimezone } from '../../shared/date.js';
import { logger } from '../../shared/logger.js';

const ONE_HOUR_MS = 60 * 60 * 1000;
export const CONTEST_REMINDER_CONCURRENCY = 8;

function emailConfig() {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.CONTEST_REMINDER_EMAIL_FROM?.trim();
  return apiKey && from ? { apiKey, from } : null;
}

export function contestReminderEmailEnabled(): boolean {
  return emailConfig() !== null;
}

export function contestReminderUrl(value?: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

class ContestEmailError extends Error {
  constructor(readonly status: number) {
    super(`Contest email request returned HTTP ${status}`);
  }
}

export async function runContestEmailReminders(
  now = new Date(),
  options: { concurrency?: number } = {},
): Promise<number> {
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
    throw Object.assign(new Error('Invalid now timestamp for contest email reminders'), { statusCode: 400 });
  }
  const config = emailConfig();
  if (!config) return 0;
  const rawConcurrency = options.concurrency ?? CONTEST_REMINDER_CONCURRENCY;
  const numericConcurrency =
    typeof rawConcurrency === 'number' && Number.isFinite(rawConcurrency)
      ? Math.floor(rawConcurrency)
      : CONTEST_REMINDER_CONCURRENCY;
  const concurrency = Math.max(1, Math.min(25, numericConcurrency));
  const contests = await DsaContest.find({
    kind: 'scheduled',
    externalId: { $type: 'string', $ne: '' },
    startTime: { $gt: now, $lte: new Date(now.getTime() + ONE_HOUR_MS) },
  }).sort({ startTime: 1 }).select('contestName externalId platform startTime url').lean();

  let sent = 0;
  for (const contest of contests) {
    const startTime =
      contest.startTime instanceof Date
        ? contest.startTime
        : contest.startTime
          ? new Date(contest.startTime)
          : null;
    const url = contestReminderUrl(contest.url);
    if (!startTime || !Number.isFinite(startTime.getTime()) || !url) continue;

    const rawName = typeof contest.contestName === 'string' ? contest.contestName : '';
    const name = rawName.replace(/[\r\n]+/g, ' ').trim() || 'Upcoming Contest';

    const reminders = ContestRegistration.find({
      platform: contest.platform,
      externalId: contest.externalId,
      emailReminder: true,
      emailReminderSentFor: { $ne: startTime },
    }).select('userId').lean().cursor({ batchSize: 100 });

    let stopAll = false;
    let stopContest = false;
    const inFlight = new Set<Promise<void>>();

    const deliverOne = async (reminder: { _id: unknown; userId: unknown }) => {
      if (stopAll || stopContest || startTime.getTime() <= Date.now()) {
        stopContest = true;
        return;
      }
      const [user, settings, stillEnabled, stillScheduled] = await Promise.all([
        User.findOne({ _id: reminder.userId, isEmailVerified: true }).select('email timezone').lean(),
        UserSettings.findOne({ userId: reminder.userId }).select('notifications.emailNotifications').lean(),
        ContestRegistration.exists({ _id: reminder._id, emailReminder: true, emailReminderSentFor: { $ne: startTime } }),
        DsaContest.exists({ _id: contest._id, kind: 'scheduled', startTime, url: contest.url }),
      ]);
      if (!stillScheduled) {
        stopContest = true;
        return;
      }
      if (!user?.email || settings?.notifications?.emailNotifications === false || !stillEnabled) return;
      if (startTime.getTime() <= Date.now()) {
        stopContest = true;
        return;
      }

      const startLabel = new Intl.DateTimeFormat('en-IN', {
        timeZone: resolveTimezone(user.timezone),
        weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
        hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
      }).format(startTime);
      const key = createHash('sha256')
        .update(JSON.stringify([contest.platform, contest.externalId, startTime.toISOString(), String(reminder.userId)]))
        .digest('hex');
      try {
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${config.apiKey}`,
            'Content-Type': 'application/json',
            'Idempotency-Key': `contest-reminder/${key}`,
          },
          body: JSON.stringify({
            from: config.from,
            to: [user.email],
            subject: `Contest starts within an hour: ${name}`,
            text: `${name} starts within the next hour.\n\nStart time: ${startLabel}\nContest link: ${url}\n\nYou enabled this email reminder in DevTrack.`,
          }),
          signal: AbortSignal.timeout(10_000),
        });
        await response.body?.cancel().catch(() => {});
        if (!response.ok) throw new ContestEmailError(response.status);

        await ContestRegistration.updateOne({ _id: reminder._id }, {
          $set: { emailReminderSentFor: startTime },
        });
        sent++;
      } catch (error) {
        // Leave the schedule eligible for the next sweep. The provider key protects
        // against duplicate delivery when a response or the database write is lost.
        const status = error instanceof ContestEmailError ? error.status : undefined;
        logger.warn('[contest-email] Reminder delivery failed', { contestId: String(contest._id), status });
        if (status === 429 || status === 401 || status === 403) {
          stopAll = true;
        }
      }
    };

    try {
      for await (const reminder of reminders) {
        if (stopAll || stopContest || startTime.getTime() <= Date.now()) break;
        const task = deliverOne(reminder).finally(() => {
          inFlight.delete(task);
        });
        inFlight.add(task);
        if (inFlight.size >= concurrency) {
          await Promise.race(inFlight);
        }
      }
      await Promise.allSettled(inFlight);
      if (stopAll) return sent;
    } finally {
      await reminders.close().catch(() => {});
    }
  }
  return sent;
}
