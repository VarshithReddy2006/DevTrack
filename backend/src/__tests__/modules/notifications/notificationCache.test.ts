import { beforeEach, describe, expect, it, vi } from 'vitest';

const redisState = vi.hoisted(() => ({
  client: null as Record<string, unknown> | null,
}));

const deleteManyMock = vi.fn();
const updateManyMock = vi.fn();
const createMock = vi.fn();

vi.mock('../../../shared/redis/client.js', () => ({
  getRedisClient: () => redisState.client,
}));

vi.mock('../../../db/models/notification.model.js', () => ({
  NotificationRecord: {
    create: (...a: unknown[]) => createMock(...a),
    updateMany: (...a: unknown[]) => updateManyMock(...a),
    deleteMany: (...a: unknown[]) => deleteManyMock(...a),
  },
  NotificationPreference: {
    findOne: vi.fn(),
  },
}));

vi.mock('../../../db/models/userSettings.model.js', () => ({
  UserSettings: { findOne: vi.fn() },
}));

vi.mock('../../../shared/sse/index.js', () => ({
  eventBus: { emitNotificationCreated: vi.fn() },
}));

vi.mock('../../../shared/jobs/index.js', () => ({
  getNotificationQueue: vi.fn(),
}));

vi.mock('../../../modules/runtime-state/unifiedRuntimeState.service.js', () => ({
  unifiedRuntimeStateService: { getRuntimeState: vi.fn() },
}));

import { notificationService } from '../../../modules/notifications/notification.service.js';

describe('notificationService Redis cache hardening (#925)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createMock.mockResolvedValue({});
    updateManyMock.mockResolvedValue({ modifiedCount: 1 });
    deleteManyMock.mockResolvedValue({ deletedCount: 2 });
  });

  it('skips Redis cache ops when Redis client status is reconnecting or disconnected', async () => {
    const set = vi.fn();
    const scan = vi.fn();
    const del = vi.fn();
    redisState.client = { status: 'reconnecting', set, scan, del };

    await notificationService.storeNotification('u1', {
      id: 'n1',
      userId: 'u1',
      type: 'system',
      title: 'Title',
      message: 'Body',
      read: false,
      createdAt: new Date(),
    });
    await notificationService.markAllAsRead('u1');
    await notificationService.invalidateCachedNotification('u1', 'n1');
    await notificationService.clearNotifications('u1', false);

    expect(createMock).toHaveBeenCalledTimes(1);
    expect(set).not.toHaveBeenCalled();
    expect(scan).not.toHaveBeenCalled();
    expect(del).not.toHaveBeenCalled();
  });

  it('purges cached notification keys on clearNotifications when records are deleted', async () => {
    const scan = vi.fn().mockResolvedValueOnce(['0', ['notification:u1:n1', 'notification:u1:n2']]);
    const del = vi.fn().mockResolvedValueOnce(2);
    redisState.client = { status: 'ready', scan, del };

    const deleted = await notificationService.clearNotifications('u1', true);

    expect(deleted).toBe(2);
    expect(scan).toHaveBeenCalledWith('0', 'MATCH', 'notification:u1:*', 'COUNT', 100);
    expect(del).toHaveBeenCalledWith('notification:u1:n1', 'notification:u1:n2');
  });

  it('times out stalled Redis scan calls without hanging purgeUserNotificationCache', async () => {
    const scan = vi.fn(() => new Promise(() => undefined));
    redisState.client = { status: 'ready', scan, del: vi.fn() };

    await expect(notificationService.purgeUserNotificationCache('u1', 20)).resolves.toBeUndefined();
    expect(scan).toHaveBeenCalledTimes(1);
  });
});
