import { Types, type ClientSession } from 'mongoose';
import type { StreakType } from '../../../db/models/index.js';
import type { DomainEventEnvelope } from '../../../shared/events/eventContract.js';
import { logger } from '../../../shared/logger.js';
import { recordActivity } from '../streak.service.js';

function hasNonEmptyInput(value: unknown): boolean {
  if (value === undefined || value === null) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  return true;
}

export function resolveEventDate(candidate: unknown, fallbackTimestamp?: string): Date | null {
  const raw = hasNonEmptyInput(candidate)
    ? candidate
    : hasNonEmptyInput(fallbackTimestamp)
      ? fallbackTimestamp
      : null;
  if (raw === null) return new Date();
  if (!(raw instanceof Date) && typeof raw !== 'string' && typeof raw !== 'number') {
    return null;
  }
  const parsed = raw instanceof Date ? raw : new Date(raw);
  return Number.isFinite(parsed.getTime()) ? parsed : null;
}

type DeferredEffect = () => Promise<void>;
const pendingEffects = new WeakMap<object, DeferredEffect[]>();

/**
 * Runs the milestone side effects collected while the consumer's transaction was open.
 * Call from the consumer's `afterCommit`, which only runs once the handler succeeded.
 */
export async function flushStreakEffects(event: DomainEventEnvelope<string, unknown>): Promise<void> {
  const effects = pendingEffects.get(event);
  pendingEffects.delete(event);
  for (const effect of effects ?? []) {
    try {
      await effect();
    } catch (err) {
      logger.warn('[streak] Deferred streak effect failed', {
        eventId: event.id,
        eventType: event.type,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
}

export async function recordStreakDomainEvent(params: {
  consumerName: string;
  event: DomainEventEnvelope<string, unknown>;
  streakType: StreakType;
  source: string;
  activityDate: Date;
  timezone?: string;
  metadata?: Record<string, unknown>;
  session?: ClientSession;
}): Promise<boolean> {
  const { consumerName, event, streakType, source, activityDate, timezone, metadata, session } = params;
  if (!Types.ObjectId.isValid(event.userId)) {
    logger.warn(`[streak] Ignoring ${event.type} with invalid userId`, {
      consumer: consumerName,
      eventId: event.id,
      userId: event.userId,
    });
    return false;
  }
  if (
    typeof source !== 'string' ||
    !source.trim() ||
    !(activityDate instanceof Date) ||
    !Number.isFinite(activityDate.getTime())
  ) {
    logger.warn(`[streak] Ignoring ${event.type} with invalid source or activityDate`, {
      consumer: consumerName,
      eventId: event.id,
      userId: event.userId,
    });
    return false;
  }

  // A transaction may be retried, so only the latest attempt's effects are kept.
  const effects: DeferredEffect[] = [];
  pendingEffects.set(event, effects);
  await recordActivity(
    {
      userId: event.userId,
      streakType,
      source,
      activityDate,
      timezone,
      metadata: {
        eventId: event.id,
        eventType: event.type,
        ...metadata,
      },
    },
    { trustedCompletion: true, session, deferEffects: (effect) => { effects.push(effect); } }
  );

  return true;
}
