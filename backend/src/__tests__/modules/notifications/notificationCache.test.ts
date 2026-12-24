import { beforeEach, describe, expect, it, vi } from 'vitest';

const deleteManyMock = vi.fn();
const updateManyMock = vi.fn();
const createMock = vi.fn();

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

describe('notificationService MongoDB-authoritative lifecycle (Redis removed)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createMock.mockResolvedValue({});
    updateManyMock.mockResolvedValue({ modifiedCount: 1 });
    deleteManyMock.mockResolvedValue({ deletedCount: 2 });
  });

  it('persists notifications and marks all as read directly in MongoDB', async () => {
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

    expect(createMock).toHaveBeenCalledTimes(1);
    expect(updateManyMock).toHaveBeenCalledWith({ userId: 'u1', read: false }, { $set: { read: true } });
  });

  it('deletes all notifications when readOnly is false and returns deletedCount', async () => {
    const deleted = await notificationService.clearNotifications('u1', false);

    expect(deleted).toBe(2);
    expect(deleteManyMock).toHaveBeenCalledWith({ userId: 'u1' });
  });

  it('scopes clearNotifications to read records by default', async () => {
    const deleted = await notificationService.clearNotifications('u1', true);

    expect(deleted).toBe(2);
    expect(deleteManyMock).toHaveBeenCalledWith({ userId: 'u1', read: true });
  });

  it('completes purgeUserNotificationCache as a safe no-op without external cache calls', async () => {
    await expect(notificationService.purgeUserNotificationCache('u1', 20)).resolves.toBeUndefined();
  });
});
