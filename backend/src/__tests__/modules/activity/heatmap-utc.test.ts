import { afterEach, describe, expect, it } from 'vitest';
import { Types } from 'mongoose';
import { ActivityEvent, DailyActivity } from '../../../db/models/index.js';
import { getFeed, getHeatmap } from '../../../modules/activity/activity.service.js';

const ORIGINAL_TZ = process.env.TZ;
const TIMEZONES = ['UTC', 'America/New_York', 'Asia/Kolkata', 'Pacific/Auckland', 'Pacific/Honolulu'];

function setTz(tz: string | undefined) {
  if (tz === undefined) delete process.env.TZ;
  else process.env.TZ = tz;
}

describe('getHeatmap is independent of the server timezone', () => {
  afterEach(async () => {
    setTz(ORIGINAL_TZ);
    await DailyActivity.deleteMany({});
    await ActivityEvent.deleteMany({});
  });

  // 2024-03-04 is a Monday, 2024-03-10 is the US DST switch, 2024-10-27 is the EU DST switch.
  async function seed(userId: string) {
    await DailyActivity.insertMany([
      { userId, date: new Date('2024-01-01T00:00:00.000Z'), count: 1 },
      { userId, date: new Date('2024-03-04T00:00:00.000Z'), count: 9, activities: [{ type: 'problem_solved', count: 9 }] },
      { userId, date: new Date('2024-03-10T00:00:00.000Z'), count: 2 },
      { userId, date: new Date('2024-03-11T00:00:00.000Z'), count: 3 },
      { userId, date: new Date('2024-10-27T00:00:00.000Z'), count: 4 },
      { userId, date: new Date('2024-12-31T00:00:00.000Z'), count: 1 },
    ]);
  }

  it('returns identical days and mostActiveDay under every host TZ', async () => {
    const userId = new Types.ObjectId().toHexString();
    await seed(userId);

    const results = [];
    for (const tz of TIMEZONES) {
      setTz(tz);
      results.push(await getHeatmap(userId, 2024));
    }

    const [baseline, ...others] = results;
    expect(baseline.days).toHaveLength(366);
    expect(baseline.days[0].date).toBe('2024-01-01');
    expect(baseline.days[365].date).toBe('2024-12-31');
    expect(baseline.summary.mostActiveDay).toBe('Monday');
    for (const other of others) {
      expect(other.days).toEqual(baseline.days);
      expect(other.summary.mostActiveDay).toBe(baseline.summary.mostActiveDay);
    }
  });

  it('emits every calendar day exactly once across DST boundaries', async () => {
    const userId = new Types.ObjectId().toHexString();
    for (const tz of ['America/New_York', 'Europe/London', 'Australia/Sydney']) {
      setTz(tz);
      const { days } = await getHeatmap(userId, 2024);
      const dates = days.map((d) => d.date);
      expect(new Set(dates).size).toBe(366);
      const expected = Array.from({ length: 366 }, (_, i) =>
        new Date(Date.UTC(2024, 0, 1 + i)).toISOString().slice(0, 10),
      );
      expect(dates).toEqual(expected);
    }
  });

  it('attributes counts to the UTC weekday on a negative-offset host', async () => {
    setTz('America/Los_Angeles');
    const userId = new Types.ObjectId().toHexString();
    // Friday 2024-03-08 only: a local-time weekday lookup would report Thursday.
    await DailyActivity.create({ userId, date: new Date('2024-03-08T00:00:00.000Z'), count: 5 });

    const { summary } = await getHeatmap(userId, 2024);

    expect(summary.mostActiveDay).toBe('Friday');
  });
});

describe('getHeatmap byPlatform', () => {
  afterEach(async () => {
    await DailyActivity.deleteMany({});
    await ActivityEvent.deleteMany({});
  });

  function event(userId: string, platform: string, occurredAt: string) {
    return { userId, type: 'problem_solved', title: 't', platform, occurredAt: new Date(occurredAt) };
  }

  it('counts the requested year events per platform for that user only', async () => {
    const userId = new Types.ObjectId().toHexString();
    const otherUser = new Types.ObjectId().toHexString();
    await ActivityEvent.insertMany([
      event(userId, 'leetcode', '2024-02-01T10:00:00.000Z'),
      event(userId, 'leetcode', '2024-12-31T23:59:59.000Z'),
      event(userId, 'github', '2024-01-01T00:00:00.000Z'),
      event(userId, 'github', '2023-12-31T23:59:59.000Z'),
      event(userId, 'codeforces', '2025-01-01T00:00:00.000Z'),
      event(otherUser, 'leetcode', '2024-05-05T10:00:00.000Z'),
    ]);

    const { summary } = await getHeatmap(userId, 2024);

    expect(summary.byPlatform).toEqual({ leetcode: 2, github: 1 });
  });

  it('returns an empty byPlatform when there are no events', async () => {
    const { summary } = await getHeatmap(new Types.ObjectId().toHexString(), 2024);

    expect(summary.byPlatform).toEqual({});
  });
});

describe('activity service userId validation', () => {
  it('rejects an invalid userId with a 400 instead of a BSON error', async () => {
    const heatmap = getHeatmap('not-an-object-id', 2024);
    await expect(heatmap).rejects.toMatchObject({ statusCode: 400, message: 'Invalid user id' });

    const feed = getFeed('not-an-object-id', {});
    await expect(feed).rejects.toMatchObject({ statusCode: 400, message: 'Invalid user id' });
  });
});
