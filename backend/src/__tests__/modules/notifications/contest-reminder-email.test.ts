import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ContestRegistration } from '../../../db/models/contestRegistration.model.js';
import { DsaContest } from '../../../db/models/dsaContest.model.js';
import { User } from '../../../db/models/user.model.js';
import { UserSettings } from '../../../db/models/userSettings.model.js';
import { runContestEmailReminders } from '../../../modules/notifications/contestReminderEmail.service.js';

let fixtureId = 0;
const send = vi.fn<typeof fetch>();

beforeEach(async () => {
  vi.stubEnv('RESEND_API_KEY', 'fixture-key');
  vi.stubEnv('CONTEST_REMINDER_EMAIL_FROM', 'DevTrack <reminders@example.test>');
  vi.stubGlobal('fetch', send);
  send.mockReset().mockImplementation(async () => Response.json({ id: 'email-fixture' }));
  await Promise.all([ContestRegistration.deleteMany({}), DsaContest.deleteMany({})]);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function fixture(minutes: number, url = 'https://codeforces.com/contest/999') {
  const externalId = String(++fixtureId);
  const startTime = new Date(Date.now() + minutes * 60_000);
  const contest = await DsaContest.create({
    platform: 'codeforces', externalId, contestName: 'Practice Round', kind: 'scheduled', startTime, url,
  });
  return contest;
}

async function subscribe(externalId: string, verified = true, enabled = true) {
  const id = ++fixtureId;
  const user = await User.create({
    clerkId: `fixture-${id}`, username: `fixture-${id}`, displayName: 'Contest learner',
    email: `learner-${id}@example.test`, timezone: 'Asia/Kolkata', isEmailVerified: verified,
  });
  await ContestRegistration.create({ userId: user._id, platform: 'codeforces', externalId, registered: false, emailReminder: enabled });
  return user;
}

it('sends one email inside the hour with the contest name, local start and direct URL', async () => {
  const contest = await fixture(59);
  const user = await subscribe(contest.externalId!);
  const early = await fixture(61);
  await subscribe(early.externalId!);
  const ended = await fixture(-1);
  await subscribe(ended.externalId!);

  expect(await runContestEmailReminders()).toBe(1);
  expect(await runContestEmailReminders()).toBe(0);
  expect(send).toHaveBeenCalledOnce();
  const [url, options] = send.mock.calls[0];
  expect(url).toBe('https://api.resend.com/emails');
  const body = JSON.parse(String(options?.body));
  expect(body.to).toEqual([user.email]);
  expect(body.subject).toContain(contest.contestName);
  expect(body.text).toContain(contest.url);
  expect(body.text).toContain(new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
    hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
  }).format(contest.startTime!));
});

it('honors opt-out, verification, and email preferences and requires a safe link', async () => {
  const contest = await fixture(40);
  await subscribe(contest.externalId!, true, false);
  await subscribe(contest.externalId!, false);
  const optedOut = await subscribe(contest.externalId!);
  await UserSettings.create({ userId: optedOut._id, notifications: { emailNotifications: false } });
  const badLink = await fixture(35, 'javascript:alert(1)');
  await subscribe(badLink.externalId!);

  expect(await runContestEmailReminders()).toBe(0);
  expect(send).not.toHaveBeenCalled();
});

it('retries failed delivery with the same provider key and records a rescheduled start separately', async () => {
  const contest = await fixture(40);
  await subscribe(contest.externalId!);
  send.mockResolvedValueOnce(new Response(null, { status: 503 }));
  expect(await runContestEmailReminders()).toBe(0);
  expect(await runContestEmailReminders()).toBe(1);
  expect(await runContestEmailReminders()).toBe(0);
  const key = (index: number) => new Headers(send.mock.calls[index][1]?.headers).get('Idempotency-Key');
  expect(key(0)).toMatch(/^contest-reminder\//);
  expect(key(1)).toBe(key(0));
  await DsaContest.updateOne({ _id: contest._id }, { startTime: new Date(Date.now() + 45 * 60_000) });
  expect(await runContestEmailReminders()).toBe(1);
  expect(key(2)).not.toBe(key(0));
});

it('skips delivery when the sender is unconfigured', async () => {
  vi.stubEnv('CONTEST_REMINDER_EMAIL_FROM', '');
  expect(await runContestEmailReminders()).toBe(0);
  expect(send).not.toHaveBeenCalled();
});

it('processes multiple reminders concurrently within bounded concurrency (#954)', async () => {
  const contest = await fixture(30);
  await Promise.all([
    subscribe(contest.externalId!),
    subscribe(contest.externalId!),
    subscribe(contest.externalId!),
    subscribe(contest.externalId!),
  ]);

  let active = 0;
  let maxActive = 0;
  send.mockImplementation(async () => {
    active++;
    maxActive = Math.max(maxActive, active);
    await new Promise(resolve => setTimeout(resolve, 15));
    active--;
    return Response.json({ id: 'email-fixture' });
  });

  const sent = await runContestEmailReminders(new Date(), { concurrency: 2 });
  expect(sent).toBe(4);
  expect(maxActive).toBeLessThanOrEqual(2);
  expect(maxActive).toBeGreaterThan(1);
});

it('falls back to Upcoming Contest when contestName is null (#954)', async () => {
  const contest = await fixture(25);
  await DsaContest.collection.updateOne({ _id: contest._id }, { $set: { contestName: null } });
  await subscribe(contest.externalId!);

  expect(await runContestEmailReminders()).toBe(1);
  const body = JSON.parse(String(send.mock.calls[0][1]?.body));
  expect(body.subject).toContain('Upcoming Contest');
});

it('rejects invalid now Date and falls back to bounded concurrency when NaN is passed (#1037)', async () => {
  await expect(runContestEmailReminders(new Date('invalid'))).rejects.toMatchObject({ statusCode: 400 });

  const contest = await fixture(30);
  await subscribe(contest.externalId!);
  expect(await runContestEmailReminders(new Date(), { concurrency: Number.NaN })).toBe(1);
  expect(send).toHaveBeenCalledWith(
    'https://api.resend.com/emails',
    expect.objectContaining({ signal: expect.any(AbortSignal) }),
  );
});
