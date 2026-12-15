import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { asyncHandler, authMiddleware, validateBody } from '../../middleware/index.js';
import type { AuthenticatedRequest } from '../../middleware/auth.js';
import { ContestRegistration } from '../../db/models/contestRegistration.model.js';
import { DsaContest } from '../../db/models/dsaContest.model.js';
import { User } from '../../db/models/user.model.js';
import { UserSettings } from '../../db/models/userSettings.model.js';
import { contestReminderEmailEnabled, contestReminderUrl } from '../notifications/contestReminderEmail.service.js';
import { commonErrors, successResponse } from '../../shared/response.js';
import { contestRefreshService } from './contests/contestRefresh.service.js';
import type { ContestPlatform } from './contests/ContestSource.js';
import {
  buildIcs,
  findUserIdByCalendarToken,
  getPreferredPlatforms,
  parsePlatformFilter,
  rotateCalendarToken,
} from './contests/calendarFeed.service.js';

const router = Router();
const supportedPlatforms: ContestPlatform[] = ['leetcode', 'codeforces', 'atcoder', 'codechef'];

router.get(
  '/upcoming',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const platformParam = typeof req.query.platform === 'string' ? req.query.platform : undefined;
    const forceRefresh = req.query.refresh === 'true';

    if (platformParam && !supportedPlatforms.includes(platformParam as ContestPlatform)) {
      commonErrors.badRequest(res, `Unsupported contest platform. Supported: ${supportedPlatforms.join(', ')}`);
      return;
    }

    const contests = await contestRefreshService.getUpcomingContests(
      platformParam as ContestPlatform | undefined,
      forceRefresh
    );

    const userId = (req as AuthenticatedRequest).user?.id;
    let registrationMap = new Map<string, { registered: boolean; emailReminder?: boolean }>();
    if (userId && Types.ObjectId.isValid(userId)) {
      const registrations = await ContestRegistration.find({
        userId: new Types.ObjectId(userId),
        $or: [{ registered: true }, { emailReminder: true }],
      })
        .select('platform externalId registered emailReminder')
        .lean();
      registrationMap = new Map(
        registrations.map((r) => [`${r.platform}:${r.externalId}`, r])
      );
    }

    const emailEnabled = contestReminderEmailEnabled();
    const enriched = contests.map((c) => {
      const registration = registrationMap.get(`${c.platform}:${c.externalId}`);
      return {
        ...c,
        registered: registration?.registered ?? false,
        emailReminder: registration?.emailReminder ?? false,
        emailReminderAvailable: emailEnabled && Boolean(contestReminderUrl(c.url)),
      };
    });

    successResponse(res, enriched, 'Upcoming contests retrieved');
  })
);

router.patch(
  '/:platform/:externalId/email-reminder',
  authMiddleware,
  validateBody(z.object({ enabled: z.boolean() }).strict()),
  asyncHandler(async (req, res) => {
    const platform = String(req.params.platform ?? '') as ContestPlatform;
    const externalId = String(req.params.externalId ?? '').trim();
    const userId = (req as AuthenticatedRequest).user!.id;
    if (!supportedPlatforms.includes(platform) || !externalId || externalId.length > 160 || !Types.ObjectId.isValid(userId)) {
      commonErrors.badRequest(res, 'Invalid contest platform or identifier');
      return;
    }

    const key = { userId: new Types.ObjectId(userId), platform, externalId };
    const enabled: boolean = req.body.enabled;
    if (enabled) {
      if (!contestReminderEmailEnabled()) {
        res.status(503).json({ success: false, message: 'Contest email reminders are unavailable.' });
        return;
      }
      const [contest, user, settings] = await Promise.all([
        DsaContest.findOne({ platform, externalId, kind: 'scheduled', startTime: { $gt: new Date() } }).select('url').lean(),
        User.exists({ _id: key.userId, isEmailVerified: true }),
        UserSettings.findOne({ userId: key.userId }).select('notifications.emailNotifications').lean(),
      ]);
      if (!contest || !contestReminderUrl(contest.url)) {
        commonErrors.badRequest(res, 'An upcoming contest with a direct link is required.');
        return;
      }
      if (!user) {
        commonErrors.badRequest(res, 'Verify your account email to enable reminders.');
        return;
      }
      if (settings?.notifications?.emailNotifications === false) {
        commonErrors.badRequest(res, 'Your account preferences disable email notifications.');
        return;
      }
      try {
        await ContestRegistration.updateOne(key, {
          $set: { emailReminder: true },
          $setOnInsert: { registered: false, registeredAt: null },
        }, { upsert: true });
      } catch (error) {
        if ((error as { code?: number }).code !== 11000) throw error;
        await ContestRegistration.updateOne(key, { $set: { emailReminder: true } });
      }
    } else {
      await ContestRegistration.updateOne(key, { $set: { emailReminder: false } });
    }
    successResponse(res, { emailReminder: enabled });
  }),
);

router.patch(
  '/:platform/:externalId/registration',
  authMiddleware,
  validateBody(z.object({ registered: z.boolean() })),
  asyncHandler(async (req, res) => {
    const platform = String(req.params.platform || '') as ContestPlatform;
    const externalId = decodeURIComponent(String(req.params.externalId || '')).trim();
    const userId = (req as AuthenticatedRequest).user!.id;

    if (!supportedPlatforms.includes(platform) || !externalId) {
      commonErrors.badRequest(res, 'Invalid contest platform or identifier');
      return;
    }

    const registered = Boolean(req.body.registered);
    const updated = await ContestRegistration.findOneAndUpdate(
      {
        userId: new Types.ObjectId(userId),
        platform,
        externalId,
      },
      {
        $set: {
          registered,
          registeredAt: registered ? new Date() : null,
        },
      },
      { upsert: true, new: true }
    ).lean();

    successResponse(
      res,
      {
        platform,
        externalId,
        registered: Boolean(updated?.registered),
        registeredAt: updated?.registeredAt ?? null,
      },
      registered ? 'Contest marked as registered' : 'Contest marked as not registered'
    );
  })
);


async function sendCalendar(res: import('express').Response, platforms: ContestPlatform[], filename: string, inline: boolean) {
  const all = await Promise.all(platforms.map((p) => contestRefreshService.getUpcomingContests(p)));
  const now = new Date();
  const upcoming = all.flat().filter((c) => new Date(c.endTime).getTime() > now.getTime());
  upcoming.sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  if (!inline) res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.send(buildIcs(upcoming, now));
}

router.get(
  '/export.ics',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const platforms = parsePlatformFilter(req.query.platform);
    if (!platforms) {
      commonErrors.badRequest(res, `Unsupported contest platform. Supported: ${supportedPlatforms.join(', ')}`);
      return;
    }
    await sendCalendar(res, platforms, 'devtrack-contests.ics', false);
  })
);

// Calendar apps cannot send a bearer token, so the feed authenticates with the per-user calendar token.
router.get(
  '/feed.ics',
  asyncHandler(async (req, res) => {
    const userId = await findUserIdByCalendarToken(req.query.token);
    if (!userId) {
      commonErrors.unauthorized(res);
      return;
    }
    await sendCalendar(res, await getPreferredPlatforms(userId), 'devtrack-contests.ics', true);
  })
);

// Creates (or replaces) the token and returns the subscription URLs. The token is only shown here.
router.post(
  '/calendar-token',
  authMiddleware,
  asyncHandler(async (req, res) => {
    const token = await rotateCalendarToken((req as AuthenticatedRequest).user!.id);
    const host = req.get('host');
    const path = `${req.baseUrl}/feed.ics?token=${token}`;
    successResponse(
      res,
      { feedUrl: `${req.protocol}://${host}${path}`, webcalUrl: `webcal://${host}${path}` },
      'Calendar feed token created'
    );
  })
);

export default router;
