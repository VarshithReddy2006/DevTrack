// Zero-Redis maintenance worker verification: prune_old_events and health_check are safe no-ops.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fx = vi.hoisted(() => ({
  processor: undefined as undefined | ((job: unknown) => Promise<unknown>),
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock('./dlq.service.js', () => ({
  createDlqWorker: (_queue: string, processor: (job: unknown) => Promise<unknown>) => {
    fx.processor = processor;
    return { on: vi.fn(), close: vi.fn(async () => undefined) };
  },
  dlqService: { cleanupDlq: vi.fn() },
  DLQ_QUEUE_NAMES: [],
}));
vi.mock('../../config/env.js', () => ({ env: { SYNC_ENABLED: false, NODE_ENV: 'test' } }));
vi.mock('../logger.js', () => ({ logger: fx.logger }));
vi.mock('../redis/index.js', () => ({
  withDistributedLock: async (_name: string, task: (lock: { isHeld: boolean }) => Promise<unknown>) => ({
    executed: true,
    result: await task({ isHeld: true }),
  }),
}));
vi.mock('../redis/syncLock.service.js', () => ({ cleanupStaleLocks: vi.fn() }));
vi.mock('../scheduler/missionScheduler.js', () => ({ runScheduledMissionSweep: vi.fn() }));
vi.mock('../syncScheduler.js', () => ({ runScheduledSync: vi.fn() }));
vi.mock('../../db/models/index.js', () => ({ User: {}, UserAnalytics: {}, UserStreakLog: {} }));
vi.mock('../../modules/activity/focusEngine.service.js', () => ({ focusEngine: { reapStaleSessions: vi.fn() } }));
vi.mock('../../modules/profile/antiGaming.worker.js', () => ({ AntiGamingWorker: { startAuditJob: vi.fn() } }));
vi.mock('../../modules/audit/auditCheckpoint.service.js', () => ({ runDailyAuditCheckpoint: vi.fn() }));
vi.mock('../../modules/quests/questScheduler.js', () => ({ scheduleQuestGeneration: vi.fn() }));
vi.mock('../../modules/quests/questExpiration.worker.js', () => ({ scheduleQuestExpiration: vi.fn() }));
vi.mock('./queueFactory.js', () => ({ getNotificationQueue: vi.fn() }));
vi.mock('../../modules/daily-challenge/daily-challenge.service.js', () => ({ seedDailyChallengeWindow: vi.fn() }));
vi.mock('../../modules/daily-challenge/daily-challenge.time.js', () => ({
  localDateString: vi.fn(), localDayBounds: vi.fn(), resolveTimezone: vi.fn(),
}));

import { startMaintenanceWorker, stopMaintenanceWorker } from './maintenanceWorker.js';

async function run(task: string) {
  startMaintenanceWorker();
  await fx.processor!({ id: `job-${task}`, data: { task } });
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(async () => {
  await stopMaintenanceWorker();
});

describe('maintenanceWorker (zero-Redis mode)', () => {
  it('skips prune_old_events cleanly because MongoDB TTL indexes manage expiration', async () => {
    await expect(run('prune_old_events')).resolves.toBeUndefined();
    expect(fx.logger.error).not.toHaveBeenCalled();
  });

  it('skips Redis health_check cleanly without errors', async () => {
    await expect(run('health_check')).resolves.toBeUndefined();
    expect(fx.logger.error).not.toHaveBeenCalled();
  });
});
