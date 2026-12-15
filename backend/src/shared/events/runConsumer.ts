// src/shared/events/runConsumer.ts — Domain event consumer runner with inbox deduplication
// Implements transactional ProcessedEvent checks to guarantee idempotent processing.

import mongoose, { type ClientSession, Types } from 'mongoose';
import { ProcessedEvent } from '../../db/models/processedEvent.model.js';
import { logger } from '../logger.js';
import type { DomainEventEnvelope } from './eventContract.js';
import type { ConsumerDefinition } from './consumerRegistry.js';
import { consumerRegistry } from './consumerRegistry.js';

export interface RunConsumerResult {
  consumerName: string;
  eventId: string;
  eventType: string;
  executed: boolean;
  skipped: boolean;
  reason: 'executed' | 'duplicate_inbox' | 'error';
  /** Duplicate whose original delivery is still running (unexpired lease): nothing is committed yet. */
  inFlight?: boolean;
}

/** How long a standalone-mode inbox claim blocks other deliveries before it can be reclaimed. */
export const INBOX_LEASE_MS = 5 * 60 * 1000;

class DuplicateInboxError extends Error {
  constructor() {
    super('Duplicate event detected in inbox');
    this.name = 'DuplicateInboxError';
  }
}

/**
 * Runs a single consumer against an incoming domain event envelope.
 * For 'natural' dedup consumers, it executes the handler directly.
 * For 'inbox' dedup consumers, it records the event in ProcessedEvent atomically.
 * If a duplicate key error (11000) occurs, execution is safely skipped without throwing.
 */
export async function runConsumer<P = unknown>(
  consumer: ConsumerDefinition<P>,
  event: DomainEventEnvelope<any, P>,
): Promise<RunConsumerResult> {
  const result = await executeConsumer(consumer, event);
  // afterCommit runs after our own execution. A committed duplicate runs it only for consumers
  // that opted in (retry path for post-commit work); an in-flight duplicate never does, since
  // the original delivery still owns it.
  const runAfterCommit = result.executed || (result.reason === 'duplicate_inbox' && !result.inFlight && consumer.afterCommitOnDuplicate === true);
  if (runAfterCommit) {
    await consumer.afterCommit?.(event);
  }
  return result;
}

async function executeConsumer<P>(
  consumer: ConsumerDefinition<P>,
  event: DomainEventEnvelope<any, P>
): Promise<RunConsumerResult> {
  const { name: consumerName, dedup } = consumer;
  const eventId = event.id;
  const eventType = event.type;

  // Natural deduplication: delegate idempotency to the domain entity/handler directly
  if (dedup === 'natural') {
    try {
      await consumer.handle(event);
      return {
        consumerName,
        eventId,
        eventType,
        executed: true,
        skipped: false,
        reason: 'executed',
      };
    } catch (error) {
      logger.error('[runConsumer] Consumer execution failed (natural dedup)', {
        consumer: consumerName,
        eventId,
        eventType,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  // Inbox deduplication: use transactional ProcessedEvent inbox record
  let session: ClientSession | null = null;
  try {
    session = await mongoose.startSession();
  } catch {
    session = null;
  }

  if (session) {
    try {
      await session.withTransaction(async () => {
        // Fast-path duplicate check within session
        const existing = await ProcessedEvent.findOne({
          consumer: consumerName,
          eventId,
        }).session(session);

        if (existing) {
          throw new DuplicateInboxError();
        }

        try {
          await ProcessedEvent.create(
            [
              {
                consumer: consumerName,
                eventId,
                eventType,
                userId: event.userId && Types.ObjectId.isValid(event.userId)
                  ? new Types.ObjectId(event.userId)
                  : undefined,
                processedAt: new Date(),
                ttlExpiresAt: consumer.retainInbox ? undefined : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
                result: { success: true },
              },
            ],
            { session }
          );
        } catch (err: unknown) {
          const code = (err as { code?: number })?.code;
          const message = (err as Error)?.message || '';
          if (code === 11000 || message.includes('E11000') || message.includes('duplicate key')) {
            throw new DuplicateInboxError();
          }
          throw err;
        }

        await consumer.handle(event, session);
      });

      return {
        consumerName,
        eventId,
        eventType,
        executed: true,
        skipped: false,
        reason: 'executed',
      };
    } catch (error: unknown) {
      if (error instanceof DuplicateInboxError) {
        logger.info('[runConsumer] Duplicate event detected in inbox; skipping consumer', {
          consumer: consumerName,
          eventId,
          eventType,
        });
        return {
          consumerName,
          eventId,
          eventType,
          executed: false,
          skipped: true,
          reason: 'duplicate_inbox',
        };
      }

      const errMsg = error instanceof Error ? error.message : String(error);
      if (
        errMsg.includes('Transaction numbers are only allowed on a replica set member') ||
        errMsg.includes('This MongoDB deployment does not support transactions')
      ) {
        logger.debug('[runConsumer] Replica set transactions unavailable, falling back to standalone inbox check');
        return executeInboxNonTransactional(consumer, event);
      }

      logger.error('[runConsumer] Consumer transaction failed', {
        consumer: consumerName,
        eventId,
        eventType,
        error: errMsg,
      });
      throw error;
    } finally {
      await session.endSession();
    }
  } else {
    return executeInboxNonTransactional(consumer, event);
  }
}

/**
 * Fallback execution for standalone MongoDB environments without replica set support.
 * Claims the event with a 'processing' ProcessedEvent row that carries a lease, runs the
 * handler, then marks the row 'completed'. A failed handler releases the claim; if the
 * process dies (or the release fails) the row stays 'processing' and the next delivery
 * reclaims it once the lease expires, so a retry is never permanently dropped.
 */
export async function executeInboxNonTransactional<P>(
  consumer: ConsumerDefinition<P>,
  event: DomainEventEnvelope<any, P>
): Promise<RunConsumerResult> {
  const { name: consumerName } = consumer;
  const eventId = event.id;
  const eventType = event.type;
  const key = { consumer: consumerName, eventId };

  const duplicate = (inFlight: boolean): RunConsumerResult => {
    logger.info('[runConsumer] Duplicate event detected in inbox; skipping consumer', {
      consumer: consumerName,
      eventId,
      eventType,
      inFlight,
    });
    return {
      consumerName,
      eventId,
      eventType,
      executed: false,
      skipped: true,
      reason: 'duplicate_inbox',
      ...(inFlight ? { inFlight: true } : {}),
    };
  };

  const leaseExpiresAt = new Date(Date.now() + INBOX_LEASE_MS);

  try {
    await ProcessedEvent.create({
      ...key,
      eventType,
      userId: event.userId && Types.ObjectId.isValid(event.userId)
        ? new Types.ObjectId(event.userId)
        : undefined,
      processedAt: new Date(),
      ttlExpiresAt: consumer.retainInbox ? undefined : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      status: 'processing',
      leaseExpiresAt,
      result: { success: true },
    });
  } catch (err: unknown) {
    const code = (err as { code?: number })?.code;
    const message = (err as Error)?.message || '';
    if (!(code === 11000 || message.includes('E11000') || message.includes('duplicate key'))) {
      throw err;
    }

    // Only an expired 'processing' claim can be taken over; rows without a status are committed.
    const reclaimed = await ProcessedEvent.findOneAndUpdate(
      { ...key, status: 'processing', leaseExpiresAt: { $lte: new Date() } },
      { $set: { leaseExpiresAt, processedAt: new Date() } },
    );
    if (!reclaimed) {
      const current = await ProcessedEvent.findOne(key).lean();
      return duplicate(current?.status === 'processing');
    }
    logger.warn('[runConsumer] Reclaimed expired inbox lease; re-running consumer', {
      consumer: consumerName,
      eventId,
      eventType,
    });
  }

  try {
    await consumer.handle(event);
  } catch (error) {
    logger.error('[runConsumer] Consumer execution failed', {
      consumer: consumerName,
      eventId,
      eventType,
      error: error instanceof Error ? error.message : String(error),
    });
    // Release our own claim so a retry is not dropped. If this fails, the lease expiry makes
    // the row reclaimable; the lease match avoids deleting a claim another worker took over.
    try {
      await ProcessedEvent.deleteOne({ ...key, status: 'processing', leaseExpiresAt });
    } catch (cleanupErr) {
      logger.error('[runConsumer] Failed to release inbox claim after handler failure; it will be reclaimable after the lease expires', {
        consumer: consumerName,
        eventId,
        error: cleanupErr instanceof Error ? cleanupErr.message : String(cleanupErr),
      });
    }
    throw error;
  }

  try {
    await ProcessedEvent.updateOne(key, {
      $set: { status: 'completed', processedAt: new Date() },
      $unset: { leaseExpiresAt: '' },
    });
  } catch (err) {
    // The handler already succeeded; leaving the claim to expire means a later redelivery
    // re-runs it (at-least-once) instead of failing a delivery whose work is done.
    logger.error('[runConsumer] Failed to mark inbox entry completed; it will be reclaimable after the lease expires', {
      consumer: consumerName,
      eventId,
      error: err instanceof Error ? err.message : String(err),
    });
  }

  return {
    consumerName,
    eventId,
    eventType,
    executed: true,
    skipped: false,
    reason: 'executed',
  };
}

/**
 * Dispatches an event to all consumers registered in consumerRegistry for its type.
 */
export async function runConsumersForEvent(
  event: DomainEventEnvelope
): Promise<RunConsumerResult[]> {
  const consumers = consumerRegistry.getConsumers(event.type);
  const results: RunConsumerResult[] = [];

  for (const consumer of consumers) {
    const result = await runConsumer(consumer, event);
    results.push(result);
  }

  return results;
}
