// backend/src/__tests__/shared/consumer-inbox-lease.test.ts
// Standalone-mode inbox: leased 'processing' claims, crash recovery and afterCommit gating.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import mongoose, { Types } from 'mongoose';
import { ProcessedEvent } from '../../db/models/processedEvent.model.js';
import { createDomainEvent } from '../../shared/events/eventContract.js';
import type { ConsumerDefinition } from '../../shared/events/consumerRegistry.js';
import { runConsumer, executeInboxNonTransactional, INBOX_LEASE_MS } from '../../shared/events/runConsumer.js';

function makeEvent() {
  return createDomainEvent('xp.awarded', { amount: 10 }, { userId: new Types.ObjectId().toString() });
}

function makeConsumer(overrides: Partial<ConsumerDefinition> = {}): ConsumerDefinition {
  return {
    name: `lease-consumer-${new Types.ObjectId().toString()}`,
    pool: 'test',
    dedup: 'inbox',
    handle: vi.fn(async () => {}),
    ...overrides,
  };
}

describe('standalone inbox lease', () => {
  beforeEach(async () => {
    await ProcessedEvent.init();
    await ProcessedEvent.deleteMany({});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('marks the entry completed and clears the lease after a successful run', async () => {
    const consumer = makeConsumer();
    const event = makeEvent();

    const result = await executeInboxNonTransactional(consumer, event);

    expect(result.executed).toBe(true);
    const row = await ProcessedEvent.findOne({ consumer: consumer.name, eventId: event.id }).lean();
    expect(row?.status).toBe('completed');
    expect(row?.leaseExpiresAt).toBeUndefined();
  });

  it('holds a processing claim while the handler runs and skips concurrent deliveries as in-flight', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const handle = vi.fn(async () => { await gate; });
    const consumer = makeConsumer({ handle });
    const event = makeEvent();

    const first = executeInboxNonTransactional(consumer, event);
    await vi.waitFor(async () => {
      const row = await ProcessedEvent.findOne({ consumer: consumer.name, eventId: event.id }).lean();
      expect(row?.status).toBe('processing');
      expect(row?.leaseExpiresAt?.getTime()).toBeGreaterThan(Date.now());
    });

    const second = await executeInboxNonTransactional(consumer, event);
    expect(second).toMatchObject({ executed: false, skipped: true, reason: 'duplicate_inbox', inFlight: true });
    expect(handle).toHaveBeenCalledTimes(1);

    release();
    await first;
  });

  it('recovers from a crash mid-handler: the expired processing claim is reclaimed and re-run', async () => {
    const consumer = makeConsumer();
    const event = makeEvent();
    // What a worker that died inside handle() leaves behind.
    await ProcessedEvent.create({
      consumer: consumer.name,
      eventId: event.id,
      eventType: event.type,
      processedAt: new Date(Date.now() - 2 * INBOX_LEASE_MS),
      status: 'processing',
      leaseExpiresAt: new Date(Date.now() - 1000),
    });

    const result = await executeInboxNonTransactional(consumer, event);

    expect(result).toMatchObject({ executed: true, skipped: false, reason: 'executed' });
    expect(consumer.handle).toHaveBeenCalledTimes(1);
    const row = await ProcessedEvent.findOne({ consumer: consumer.name, eventId: event.id }).lean();
    expect(row?.status).toBe('completed');
  });

  it('does not reclaim a processing claim whose lease is still valid', async () => {
    const consumer = makeConsumer();
    const event = makeEvent();
    await ProcessedEvent.create({
      consumer: consumer.name,
      eventId: event.id,
      processedAt: new Date(),
      status: 'processing',
      leaseExpiresAt: new Date(Date.now() + 60_000),
    });

    const result = await executeInboxNonTransactional(consumer, event);

    expect(result).toMatchObject({ skipped: true, reason: 'duplicate_inbox', inFlight: true });
    expect(consumer.handle).not.toHaveBeenCalled();
  });

  it('never re-runs a completed entry or a legacy entry without a status', async () => {
    const consumer = makeConsumer();
    const completed = makeEvent();
    const legacy = makeEvent();
    await ProcessedEvent.create({ consumer: consumer.name, eventId: completed.id, processedAt: new Date(), status: 'completed' });
    await ProcessedEvent.create({ consumer: consumer.name, eventId: legacy.id, processedAt: new Date() });

    for (const event of [completed, legacy]) {
      const result = await executeInboxNonTransactional(consumer, event);
      expect(result).toMatchObject({ skipped: true, reason: 'duplicate_inbox' });
      expect(result.inFlight).toBeUndefined();
    }
    expect(consumer.handle).not.toHaveBeenCalled();
  });

  it('keeps a reclaimable claim when the handler fails and the release also fails', async () => {
    const consumer = makeConsumer({ handle: vi.fn(async () => { throw new Error('boom'); }) });
    const event = makeEvent();
    vi.spyOn(ProcessedEvent, 'deleteOne').mockRejectedValueOnce(new Error('mongo down') as never);

    await expect(executeInboxNonTransactional(consumer, event)).rejects.toThrow('boom');

    const row = await ProcessedEvent.findOne({ consumer: consumer.name, eventId: event.id }).lean();
    expect(row?.status).toBe('processing');
    expect(row?.leaseExpiresAt).toBeInstanceOf(Date);

    // Once the lease lapses the retry runs instead of being swallowed.
    await ProcessedEvent.updateOne({ _id: row!._id }, { $set: { leaseExpiresAt: new Date(Date.now() - 1) } });
    (consumer.handle as ReturnType<typeof vi.fn>).mockResolvedValueOnce(undefined);
    const retry = await executeInboxNonTransactional(consumer, event);
    expect(retry.executed).toBe(true);
  });

  it('does not fail a delivery whose handler succeeded when marking completed fails', async () => {
    const consumer = makeConsumer();
    const event = makeEvent();
    vi.spyOn(ProcessedEvent, 'updateOne').mockRejectedValueOnce(new Error('mongo down') as never);

    const result = await executeInboxNonTransactional(consumer, event);

    expect(result.executed).toBe(true);
    const row = await ProcessedEvent.findOne({ consumer: consumer.name, eventId: event.id }).lean();
    expect(row?.status).toBe('processing');
  });

  describe('afterCommit gating in runConsumer', () => {
    beforeEach(() => {
      vi.spyOn(mongoose, 'startSession').mockRejectedValue(
        new Error('This MongoDB deployment does not support transactions'),
      );
    });

    it('runs afterCommit once on first delivery', async () => {
      const afterCommit = vi.fn(async () => {});
      const consumer = makeConsumer({ afterCommit });
      await runConsumer(consumer, makeEvent());
      expect(afterCommit).toHaveBeenCalledTimes(1);
    });

    it('suppresses afterCommit on a committed duplicate by default', async () => {
      const afterCommit = vi.fn(async () => {});
      const consumer = makeConsumer({ afterCommit });
      const event = makeEvent();
      await runConsumer(consumer, event);
      const again = await runConsumer(consumer, event);
      expect(again.reason).toBe('duplicate_inbox');
      expect(consumer.handle).toHaveBeenCalledTimes(1);
      expect(afterCommit).toHaveBeenCalledTimes(1);
    });

    it('still retries afterCommit on a committed duplicate for consumers that opt in', async () => {
      const afterCommit = vi.fn(async () => {});
      const consumer = makeConsumer({ afterCommit, afterCommitOnDuplicate: true });
      const event = makeEvent();
      await runConsumer(consumer, event);
      const again = await runConsumer(consumer, event);
      expect(again.reason).toBe('duplicate_inbox');
      expect(consumer.handle).toHaveBeenCalledTimes(1);
      expect(afterCommit).toHaveBeenCalledTimes(2);
    });

    it('lets an opted-in consumer recover from afterCommit failing after the handler committed', async () => {
      const afterCommit = vi.fn()
        .mockRejectedValueOnce(new Error('cache down'))
        .mockResolvedValueOnce(undefined);
      const consumer = makeConsumer({ afterCommit, afterCommitOnDuplicate: true });
      const event = makeEvent();
      await expect(runConsumer(consumer, event)).rejects.toThrow('cache down');
      await runConsumer(consumer, event);
      expect(consumer.handle).toHaveBeenCalledTimes(1);
      expect(afterCommit).toHaveBeenCalledTimes(2);
    });

    it('does not run afterCommit for an in-flight duplicate even when the consumer opts in', async () => {
      const afterCommit = vi.fn(async () => {});
      const consumer = makeConsumer({ afterCommit, afterCommitOnDuplicate: true });
      const event = makeEvent();
      await ProcessedEvent.create({
        consumer: consumer.name,
        eventId: event.id,
        processedAt: new Date(),
        status: 'processing',
        leaseExpiresAt: new Date(Date.now() + 60_000),
      });

      const result = await runConsumer(consumer, event);

      expect(result.inFlight).toBe(true);
      expect(afterCommit).not.toHaveBeenCalled();
    });

    it('does not run afterCommit when the handler fails', async () => {
      const afterCommit = vi.fn(async () => {});
      const consumer = makeConsumer({ afterCommit, handle: vi.fn(async () => { throw new Error('nope'); }) });
      await expect(runConsumer(consumer, makeEvent())).rejects.toThrow('nope');
      expect(afterCommit).not.toHaveBeenCalled();
    });
  });
});
