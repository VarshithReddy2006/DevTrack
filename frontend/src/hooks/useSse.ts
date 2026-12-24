// ============================================================================
// useSse.ts — Server-Sent Events hook with Zod validation
// ============================================================================
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { queryKeys } from '../lib/queryClient';
import { useUIStore } from '../store/uiStore';
import { useUserStore } from '../store/userStore';
import { EventSequenceBuffer, type SseEventEnvelope } from '../features/realtime/eventBuffer';

const SSE_PATH = '/events';
const RECONNECT_DELAY_MS = 3_000;
const MAX_RECONNECT_DELAY_MS = 30_000;
const HEARTBEAT_INTERVAL_MS = 30_000;
const MAX_CONSECUTIVE_FAILURES = 5;
const MAX_SEEN_ENVELOPE_IDS = 1000;
// A connection has to stay open this long before earlier failures are forgiven, so a server that
// accepts and immediately drops keeps backing off (same idea as STABLE_CONNECTION_MS in
// lib/realtime/sse-manager.ts).
const STABLE_CONNECTION_MS = 5_000;
const RATE_LIMIT_BACKOFF_MIN_MS = 15_000;
const RATE_LIMIT_BACKOFF_MAX_MS = 120_000;
const RATE_LIMIT_DEFAULT_BACKOFF_MS = 30_000;

function parseRateLimitRetryAfterMs(err: unknown): number | null {
  if (!err || typeof err !== 'object') return null;
  const candidate = err as { statusCode?: unknown; retryAfter?: unknown; response?: { status?: unknown; headers?: Record<string, unknown> } };
  const status = typeof candidate.statusCode === 'number' ? candidate.statusCode : candidate.response?.status;
  if (status !== 429) return null;

  const rawRetry = candidate.retryAfter ?? candidate.response?.headers?.['retry-after'];
  if (typeof rawRetry === 'number' && Number.isFinite(rawRetry)) {
    return Math.min(Math.max(rawRetry * 1000, RATE_LIMIT_BACKOFF_MIN_MS), RATE_LIMIT_BACKOFF_MAX_MS);
  }
  if (typeof rawRetry === 'string') {
    const asNumber = Number(rawRetry.trim());
    if (Number.isFinite(asNumber)) {
      return Math.min(Math.max(asNumber * 1000, RATE_LIMIT_BACKOFF_MIN_MS), RATE_LIMIT_BACKOFF_MAX_MS);
    }
    const asDate = Date.parse(rawRetry);
    if (Number.isFinite(asDate)) {
      return Math.min(Math.max(asDate - Date.now(), RATE_LIMIT_BACKOFF_MIN_MS), RATE_LIMIT_BACKOFF_MAX_MS);
    }
  }
  return RATE_LIMIT_DEFAULT_BACKOFF_MS;
}

// ---------------------------------------------------------------------------
// Event types taxonomy
// ---------------------------------------------------------------------------
export type SseEventType =
  | 'runtime_state_patch'
  | 'runtime_state_full'
  | 'behavioral_message'
  | 'notification_created'
  | 'level_up'
  | 'streak_milestone'
  | 'streak_at_risk'
  | 'achievement_unlocked'
  | 'goal_completed'
  | 'challenge_completed'
  | 'near_milestone'
  | 'mission_progress'
  | 'sync_started'
  | 'sync_completed'
  | 'sync_failed'
  | 'new_submission'
  | 'xp_updated'
  | 'badge_earned'
  | 'resume_progression'
  | 'interview.turn.delta'
  | 'interview.session.completed'
  | 'jobtarget.parsed'
  | 'jobtarget.updated'
  | 'quest.completed'
  | 'quest.claimed'
  | 'heartbeat';

// ---------------------------------------------------------------------------
// Zod schemas for runtime validation
// ---------------------------------------------------------------------------
const SseEventEnvelopeSchema = z.object({
  id: z.string(),
  type: z.string(),
  sequence: z.number().int(),
  timestamp: z.string(),
  userId: z.string(),
  payload: z.record(z.string(), z.any()),
  channel: z.string().optional(),
  correlationId: z.string().optional(),
  schemaVersion: z.number().optional(),
});

export interface SseEvent {
  type: SseEventType;
  timestamp: string;
  userId?: string;
  platform?: string;
  stats?: {
    totalSolved?: number;
    easySolved?: number;
    mediumSolved?: number;
    hardSolved?: number;
    rating?: number;
    totalContests?: number;
    ingested?: number;
    successCount?: number;
    failedCount?: number;
    error?: string;
  };
  payload?: any;
}

export type ConnectionStatus =
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected';

interface UseSseOptions {
  onEvent?: (event: SseEvent) => void;
  /** Query keys to invalidate when an event listed in `invalidateOn` arrives. */
  extraInvalidateKeys?: string[][];
  /**
   * Event types that trigger `extraInvalidateKeys`. Without it the keys are invalidated for every
   * event of every type (token streaming included), so callers should always pass it.
   */
  invalidateOn?: SseEventType[];
  enabled?: boolean;
}

interface UseSseResult {
  isConnected: boolean;
  connectionStatus: ConnectionStatus;
  lastEvent: SseEvent | null;
  reconnectAttempt: number;
  /** Epoch ms of the next scheduled reconnect attempt, or null when none is pending. */
  nextReconnectAt: number | null;
  diagnostics: SseDiagnostics;
  eventHistory: SseEvent[];
}

export interface SseDiagnostics {
  connectedAt: number | null;
  lastEventAt: number | null;
  /** Last named `heartbeat` event on the current stream; null until the server sends one. */
  lastHeartbeatAt: number | null;
  totalEventsReceived: number;
  totalReconnects: number;
  consecutiveFailures: number;
  avgReconnectDelay: number;
}

function invalidateOnSyncEvent(
  queryClient: ReturnType<typeof useQueryClient>,
  event: SseEvent
): void {
  switch (event.type) {
    case 'sync_started':
      queryClient.invalidateQueries({ queryKey: queryKeys.dsa.syncStatus });
      break;
    case 'sync_completed':
      queryClient.invalidateQueries({ queryKey: queryKeys.dsa.dashboard });
      queryClient.invalidateQueries({ queryKey: queryKeys.dsa.submissions() });
      queryClient.invalidateQueries({ queryKey: queryKeys.dsa.contests() });
      queryClient.invalidateQueries({ queryKey: queryKeys.dsa.topics });
      queryClient.invalidateQueries({ queryKey: queryKeys.dsa.platformStats });
      queryClient.invalidateQueries({ queryKey: queryKeys.dsa.syncStatus });
      break;
    case 'new_submission':
      queryClient.invalidateQueries({ queryKey: queryKeys.dsa.submissions() });
      break;
    case 'sync_failed':
      queryClient.invalidateQueries({ queryKey: queryKeys.dsa.syncStatus });
      break;
  }
}

// ---------------------------------------------------------------------------
// Store state
// ---------------------------------------------------------------------------
interface StoreState {
  connectionStatus: ConnectionStatus;
  lastEvent: SseEvent | null;
  reconnectAttempt: number;
  nextReconnectAt: number | null;
  connectedAt: number | null;
  lastEventAt: number | null;
  lastHeartbeatAt: number | null;
  totalEventsReceived: number;
  totalReconnects: number;
  consecutiveFailures: number;
  reconnectDelays: number[];
  eventHistory: SseEvent[];
  lastEventId: string | null;
}

const store: StoreState = {
  connectionStatus: 'disconnected',
  lastEvent: null,
  reconnectAttempt: 0,
  nextReconnectAt: null,
  connectedAt: null,
  lastEventAt: null,
  lastHeartbeatAt: null,
  totalEventsReceived: 0,
  totalReconnects: 0,
  consecutiveFailures: 0,
  reconnectDelays: [],
  eventHistory: [],
  lastEventId: null,
};

const MAX_HISTORY = 50;
const seenEventIds = new Set<string>();
const seenEnvelopeIds = new Set<string>();

function eventKey(event: SseEvent): string {
  return `${event.type}:${event.timestamp}:${JSON.stringify(event.stats || event.payload || '')}`;
}

function rememberEnvelopeId(id: string): void {
  seenEnvelopeIds.add(id);
  if (seenEnvelopeIds.size > MAX_SEEN_ENVELOPE_IDS) {
    const first = seenEnvelopeIds.values().next().value;
    if (first !== undefined) seenEnvelopeIds.delete(first);
  }
}

type Listener = () => void;
const listeners = new Set<Listener>();

// useSyncExternalStore only re-renders when the snapshot identity changes, and `store` is
// mutated in place, so hand React a fresh copy on every change.
let snapshot: StoreState = { ...store };

function emitChange() {
  snapshot = { ...store };
  for (const l of listeners) l();
}

function getSnapshot(): StoreState {
  return snapshot;
}

interface HookCallbackRegistry {
  onEvent?: (event: SseEvent) => void;
  queryClient: ReturnType<typeof useQueryClient>;
  extraInvalidateKeys: string[][];
  invalidateOn?: SseEventType[];
}

const activeCallbacks = new Set<HookCallbackRegistry>();

function dispatchSingleEvent(envelope: SseEventEnvelope, prebuiltEvent?: SseEvent): void {
  const event: SseEvent = prebuiltEvent || {
    type: envelope.type as SseEventType,
    timestamp: envelope.timestamp,
    userId: envelope.userId,
    stats: (envelope.payload as any)?.stats ?? (envelope.payload as any),
    payload: envelope.payload,
  };

  if (envelope.id) {
    store.lastEventId = envelope.id;
    rememberEnvelopeId(envelope.id);
  }

  const key = eventKey(event);
  if (seenEventIds.has(key)) return;
  seenEventIds.add(key);
  if (seenEventIds.size > 200) {
    const first = seenEventIds.values().next().value;
    if (first) seenEventIds.delete(first);
  }

  store.eventHistory = [event, ...store.eventHistory].slice(0, MAX_HISTORY);
  store.lastEvent = event;
  store.lastEventAt = Date.now();
  store.totalEventsReceived++;
  store.consecutiveFailures = 0;
  emitChange();

  for (const cb of activeCallbacks) {
    try {
      cb.onEvent?.(event);
      invalidateOnSyncEvent(cb.queryClient, event);
      if (!cb.invalidateOn || cb.invalidateOn.includes(event.type)) {
        for (const k of cb.extraInvalidateKeys) {
          cb.queryClient.invalidateQueries({ queryKey: k });
        }
      }
    } catch (e) {
      console.error('[SSE] Broadcast dispatch failure: ', e);
    }
  }
}

function handleGapRecovery(
  updateStatus: (status: 'connected' | 'reconnecting' | 'disconnected') => void = (status) =>
    useUIStore.getState().setSseStatus(status),
  updateDegraded: (degraded: boolean) => void = (deg) =>
    useUIStore.getState().setInfrastructureDegraded(deg)
): void {
  if (globalEventSource !== null) {
    globalEventSource.close();
    globalEventSource = null;
  }
  clearStabilityTimer();
  stopHeartbeatWatchdog();
  sseEventBuffer.clearTimers();
  scheduleReconnect(false, updateStatus, updateDegraded);
}

export const sseEventBuffer = new EventSequenceBuffer<any>({
  maxSeenIds: 100,
  maxBufferSize: 100,
  gapTimeoutMs: 200,
  onDispatch: (envelope: SseEventEnvelope, context?: any) => {
    dispatchSingleEvent(envelope, context?.event);
  },
  onGapTimeout: (missingSequences, expectedSequence, channel) => {
    console.warn(
      `[SSE] Sequence gap detected (${missingSequences.join(', ')} missing, expected ${expectedSequence} on ${channel}), triggering gap recovery.`
    );
    handleGapRecovery();
  },
});

let globalEventSource: EventSource | null = null;
// Bumped by every disconnect. A connect attempt remembers the value it started with and gives
// up after each await if it changed, so a disconnect always wins over a ticket request that is
// still in flight.
let connectGeneration = 0;
// The connect attempt that is currently waiting for its token or ticket. Concurrent callers
// share it instead of each opening their own stream.
let connectInFlight: Promise<void> | null = null;
let globalReconnectTimeout: ReturnType<typeof setTimeout> | null = null;
let globalHeartbeatTimer: ReturnType<typeof setInterval> | null = null;
// Last time this stream proved it was alive (open, data event or named heartbeat event).
let globalLastMessage = 0;
let globalConsecutiveFailures = 0;
let globalDisconnectedAt: number | null = null;
let globalStabilityTimer: ReturnType<typeof setTimeout> | null = null;
let userStoreSubscribed = false;
let previousAuth = false;

const STALE_STATE_THRESHOLD_MS = 30_000;

function clearStabilityTimer(): void {
  if (globalStabilityTimer !== null) {
    clearTimeout(globalStabilityTimer);
    globalStabilityTimer = null;
  }
}

function stopHeartbeatWatchdog(): void {
  if (globalHeartbeatTimer !== null) {
    clearInterval(globalHeartbeatTimer);
    globalHeartbeatTimer = null;
  }
  globalLastMessage = 0;
}

async function resolveAuthToken(): Promise<string | null> {
  if (typeof window !== 'undefined' && window.Clerk && window.Clerk.session) {
    try {
      const token = await window.Clerk.session.getToken();
      if (token) return token;
    } catch {
      // ignore
    }
  }
  if (typeof localStorage !== 'undefined') {
    const localToken = localStorage.getItem('devtrack_access_token');
    if (localToken) return localToken;
  }
  return null;
}

function attachUserStoreAuthListener(
  setSseStatus: (status: 'connected' | 'reconnecting' | 'disconnected') => void,
  setInfrastructureDegraded: (degraded: boolean) => void
) {
  if (userStoreSubscribed || typeof window === 'undefined') return;
  userStoreSubscribed = true;
  previousAuth = useUserStore.getState().isAuthenticated;

  useUserStore.subscribe((state) => {
    const wasAuthed = previousAuth;
    const isNowAuthed = state.isAuthenticated;
    previousAuth = isNowAuthed;

    if (isNowAuthed && !wasAuthed) {
      if (activeCallbacks.size > 0 && globalEventSource === null) {
        void connectGlobalSse(setSseStatus, setInfrastructureDegraded);
      }
    } else if (!isNowAuthed && wasAuthed) {
      disconnectGlobalSse(setSseStatus);
    }
  });
}

export function connectGlobalSse(
  setSseStatus?: (status: 'connected' | 'reconnecting' | 'disconnected') => void,
  setInfrastructureDegraded?: (degraded: boolean) => void
): Promise<void> {
  const updateStatus = setSseStatus || ((status) => useUIStore.getState().setSseStatus(status));
  const updateDegraded = setInfrastructureDegraded || ((deg) => useUIStore.getState().setInfrastructureDegraded(deg));

  attachUserStoreAuthListener(updateStatus, updateDegraded);

  if (globalEventSource !== null) return Promise.resolve();
  if (connectInFlight !== null) return connectInFlight;

  const attempt: Promise<void> = openGlobalStream(connectGeneration, updateStatus, updateDegraded).finally(() => {
    if (connectInFlight === attempt) connectInFlight = null;
  });
  connectInFlight = attempt;
  return attempt;
}

async function openGlobalStream(
  generation: number,
  updateStatus: (status: 'connected' | 'reconnecting' | 'disconnected') => void,
  updateDegraded: (degraded: boolean) => void
): Promise<void> {
  const token = await resolveAuthToken();
  if (generation !== connectGeneration) return;
  const isAuthed = useUserStore.getState().isAuthenticated;

  if (!token && !isAuthed) {
    store.connectionStatus = 'disconnected';
    emitChange();
    updateStatus('disconnected');
    return;
  }

  store.connectionStatus = 'connecting';
  emitChange();
  updateStatus('reconnecting');

  // The server only accepts a single-use handshake ticket. A raw JWT in the query string is
  // rejected (and would leak into logs), so if the ticket cannot be obtained we back off and
  // retry instead of falling back to the token.
  let ticket: string;
  try {
    const { default: axiosClient } = await import('../utils/axiosClient');
    const { data } = await axiosClient.post<{ data: { ticket: string } }>('/auth/sse-handshake');
    ticket = data.data.ticket;
  } catch (err) {
    if (generation !== connectGeneration) return;
    const candidate = err as { statusCode?: unknown; response?: { status?: unknown } } | null;
    const status = typeof candidate?.statusCode === 'number' ? candidate.statusCode : candidate?.response?.status;
    if (status === 401 || status === 403) {
      console.warn(`[SSE] Handshake rejected with HTTP ${status}; stopping retries until auth session changes.`);
      store.connectionStatus = 'disconnected';
      emitChange();
      updateStatus('disconnected');
      return;
    }
    const rateLimitBackoffMs = parseRateLimitRetryAfterMs(err);
    if (rateLimitBackoffMs !== null) {
      console.warn('[SSE] Rate limited during handshake; backing off before retry.');
      scheduleReconnect(false, updateStatus, updateDegraded, rateLimitBackoffMs);
      return;
    }
    console.warn('[SSE] Failed to obtain SSE handshake ticket, will retry.');
    globalConsecutiveFailures += 1;
    store.consecutiveFailures = globalConsecutiveFailures;
    if (globalConsecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
      store.connectionStatus = 'disconnected';
      emitChange();
      updateStatus('disconnected');
      updateDegraded(true);
      return;
    }
    scheduleReconnect(false, updateStatus, updateDegraded);
    return;
  }

  // disconnectGlobalSse() ran while the ticket request was in flight: do not open a stream.
  if (generation !== connectGeneration) return;

  const urlParams = new URLSearchParams({ ticket });
  
  const checkpoint = store.lastEventId || sseEventBuffer.getLastDispatchedCheckpoint();
  if (checkpoint) {
    urlParams.set('lastEventId', checkpoint);
  }

  const envUrl = import.meta.env.VITE_API_BASE_URL || '';
  const url = `${envUrl}${SSE_PATH}?${urlParams.toString()}`;
  const es = new EventSource(url);
  globalEventSource = es;
  // The watchdog only judges a stream once it has seen a `heartbeat` event on it. A server that
  // only sends `: heartbeat` comment lines (which browsers never hand to the page) would
  // otherwise look dead after a quiet minute and get reconnected in a loop.
  let serverSendsHeartbeatEvents = false;

  es.onopen = () => {
    const now = Date.now();
    globalLastMessage = now;
    store.connectedAt = now;
    // Heartbeat timing is per stream; a new stream starts unjudged, like the watchdog.
    store.lastHeartbeatAt = null;
    store.totalReconnects = store.reconnectAttempt > 0 ? store.totalReconnects + 1 : store.totalReconnects;
    store.nextReconnectAt = null;
    store.connectionStatus = 'connected';
    emitChange();
    updateStatus('connected');

    if (globalDisconnectedAt !== null) {
      const disconnectDuration = now - globalDisconnectedAt;
      if (disconnectDuration > STALE_STATE_THRESHOLD_MS) {
        console.info('[SSE] Hardened re-establishment, triggering reactive query refresh.');
        updateStatus('reconnecting');
        for (const cb of activeCallbacks) {
          cb.queryClient.refetchQueries();
        }
        setTimeout(() => {
          updateStatus('connected');
        }, 1000);
      }
      globalDisconnectedAt = null;
    }

    // Only forgive earlier failures once the connection has proven stable. Resetting on open would
    // let a flaky link that keeps dropping after the handshake never reach the failure cap, and
    // never resetting made every later isolated drop wait longer than the one before.
    clearStabilityTimer();
    globalStabilityTimer = setTimeout(() => {
      globalStabilityTimer = null;
      if (es !== globalEventSource) return;
      globalConsecutiveFailures = 0;
      store.consecutiveFailures = 0;
      store.reconnectAttempt = 0;
      updateDegraded(false);
      emitChange();
    }, STABLE_CONNECTION_MS);

    if (globalHeartbeatTimer) clearInterval(globalHeartbeatTimer);
    globalHeartbeatTimer = setInterval(() => {
      if (es !== globalEventSource || !serverSendsHeartbeatEvents) return;
      const elapsed = Date.now() - globalLastMessage;
      if (elapsed > HEARTBEAT_INTERVAL_MS * 2) {
        console.warn('[SSE] Heartbeat dead, initiating reconnect.', { elapsed });
        es.close();
        globalEventSource = null;
        stopHeartbeatWatchdog();
        scheduleReconnect(true, updateStatus, updateDegraded);
      }
    }, HEARTBEAT_INTERVAL_MS);
  };

  // The server keepalive is a named `heartbeat` event (a bare `: comment` never reaches the page).
  es.addEventListener('heartbeat', () => {
    serverSendsHeartbeatEvents = true;
    globalLastMessage = Date.now();
    // No emitChange: status readers poll getSseDiagnostics(), so heartbeats don't re-render the app.
    store.lastHeartbeatAt = globalLastMessage;
  });

  es.onmessage = (ev) => {
    globalLastMessage = Date.now();
    if (ev.data?.startsWith(':')) return;

    let event: SseEvent;
    let envelopeId: string | null = null;

    try {
      const parsedRaw = JSON.parse(ev.data);
      envelopeId = ev.lastEventId || parsedRaw?.id || null;

      // Deduplicate by envelope ID before parsing or buffering
      if (envelopeId && (seenEnvelopeIds.has(envelopeId) || sseEventBuffer.hasSeenId(envelopeId))) {
        return;
      }

      // Perform Zod validation on event envelope structure
      const parsedEnvelope = SseEventEnvelopeSchema.safeParse(parsedRaw);
      if (parsedEnvelope.success) {
        const data = parsedEnvelope.data;
        envelopeId = data.id;
        if (seenEnvelopeIds.has(envelopeId) || sseEventBuffer.hasSeenId(envelopeId)) {
          return;
        }
        event = {
          type: data.type as SseEventType,
          timestamp: data.timestamp,
          userId: data.userId,
          stats: data.payload as SseEvent['stats'],
          payload: data.payload,
        };
        const envelope: SseEventEnvelope = {
          id: data.id,
          type: data.type,
          sequence: data.sequence,
          timestamp: data.timestamp,
          userId: data.userId,
          payload: data.payload,
          channel: data.channel,
          correlationId: data.correlationId,
          schemaVersion: data.schemaVersion,
        };
        sseEventBuffer.processEvent(envelope, { event });
      } else {
        event = parsedRaw as SseEvent;
        const envelope: SseEventEnvelope = {
          id: envelopeId || '',
          type: (event.type as string) || 'unknown',
          sequence: 0,
          timestamp: event.timestamp || new Date().toISOString(),
          userId: event.userId,
          payload: event.payload || event.stats,
        };
        sseEventBuffer.processEvent(envelope, { event });
      }
    } catch (err) {
      console.error('[SSE] Structured payload corrupted, discarding parsing event', err);
      return;
    }
  };

  es.onerror = () => {
    clearStabilityTimer();
    stopHeartbeatWatchdog();
    sseEventBuffer.clearTimers();
    globalConsecutiveFailures += 1;
    store.consecutiveFailures = globalConsecutiveFailures;

    if (globalDisconnectedAt === null) {
      globalDisconnectedAt = Date.now();
    }

    if (globalConsecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
      console.error('[SSE] Max consecutive failures hit, degradation protocol activated');
      store.connectionStatus = 'disconnected';
      emitChange();
      updateStatus('disconnected');
      updateDegraded(true);
      es.close();
      globalEventSource = null;
      return;
    }

    es.close();
    globalEventSource = null;
    scheduleReconnect(false, updateStatus, updateDegraded);
  };
}

export function disconnectGlobalSse(
  setSseStatus?: (status: 'connected' | 'reconnecting' | 'disconnected') => void
) {
  const updateStatus = setSseStatus || ((status) => useUIStore.getState().setSseStatus(status));

  // Cancel any connect that is still waiting for its token or ticket.
  connectGeneration += 1;
  connectInFlight = null;

  clearStabilityTimer();
  stopHeartbeatWatchdog();
  sseEventBuffer.clear();
  if (globalReconnectTimeout !== null) {
    clearTimeout(globalReconnectTimeout);
    globalReconnectTimeout = null;
  }
  if (globalEventSource !== null) {
    globalEventSource.close();
    globalEventSource = null;
  }
  store.connectionStatus = 'disconnected';
  store.reconnectAttempt = 0;
  store.nextReconnectAt = null;
  store.lastEvent = null;
  store.eventHistory = [];
  store.lastEventId = null;
  globalDisconnectedAt = null;
  emitChange();
  updateStatus('disconnected');
}

function scheduleReconnect(
  isHeartbeat: boolean,
  setSseStatus: (status: 'connected' | 'reconnecting' | 'disconnected') => void,
  setInfrastructureDegraded: (degraded: boolean) => void,
  overrideDelayMs?: number | null
) {
  if (globalReconnectTimeout !== null) return;

  const attempt = isHeartbeat ? store.reconnectAttempt + 1 : store.reconnectAttempt;
  const delay =
    typeof overrideDelayMs === 'number' && Number.isFinite(overrideDelayMs) && overrideDelayMs > 0
      ? overrideDelayMs
      : Math.min(
          RECONNECT_DELAY_MS * Math.pow(1.5, attempt),
          MAX_RECONNECT_DELAY_MS
        );

  store.reconnectAttempt = attempt + 1;
  store.nextReconnectAt = Date.now() + delay;
  store.connectionStatus = 'reconnecting';
  emitChange();
  setSseStatus('reconnecting');

  globalReconnectTimeout = setTimeout(() => {
    globalReconnectTimeout = null;
    store.nextReconnectAt = null;
    connectGlobalSse(setSseStatus, setInfrastructureDegraded);
  }, delay);
}

/**
 * Skip the backoff wait and try to connect right away. Works while a retry is
 * scheduled and after the hook gave up (`disconnected` once the failure cap is
 * hit); it is a no-op while a connection attempt is already running or open, so
 * a double click cannot open two streams.
 */
export function reconnectNow(): void {
  if (store.connectionStatus === 'connected' || store.connectionStatus === 'connecting') return;
  if (globalEventSource !== null) return;

  if (globalReconnectTimeout !== null) {
    clearTimeout(globalReconnectTimeout);
    globalReconnectTimeout = null;
  }
  // A manual retry gets a fresh failure budget, otherwise one more error would
  // hit the cap again straight away after the hook had already given up.
  if (store.connectionStatus === 'disconnected') {
    globalConsecutiveFailures = 0;
    store.consecutiveFailures = 0;
    useUIStore.getState().setInfrastructureDegraded(false);
  }
  store.nextReconnectAt = null;
  store.connectionStatus = 'connecting';
  emitChange();
  void connectGlobalSse();
}

export function useSse(options: UseSseOptions = {}): UseSseResult {
  const { onEvent, extraInvalidateKeys = [], invalidateOn, enabled = true } = options;

  const queryClient = useQueryClient();
  const isAuthenticated = useUserStore((s) => s.isAuthenticated);
  const setSseStatus = (status: any) => useUIStore.getState().setSseStatus(status);
  const setInfrastructureDegraded = (degraded: boolean) => useUIStore.getState().setInfrastructureDegraded(degraded);

  const { connectionStatus, lastEvent, reconnectAttempt, nextReconnectAt } = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot
  );

  const callbackRef = useRef<HookCallbackRegistry>({
    onEvent,
    queryClient,
    extraInvalidateKeys,
    invalidateOn,
  });

  // Update the object the subscribe effect registered. Replacing it would leave the registry
  // holding the first render's callbacks forever.
  useEffect(() => {
    Object.assign(callbackRef.current, { onEvent, queryClient, extraInvalidateKeys, invalidateOn });
  });

  useEffect(() => {
    if (!enabled) return;

    const cb = callbackRef.current;
    activeCallbacks.add(cb);

    if (
      activeCallbacks.size === 1 ||
      (isAuthenticated &&
        globalEventSource === null &&
        connectInFlight === null &&
        globalReconnectTimeout === null &&
        globalConsecutiveFailures < MAX_CONSECUTIVE_FAILURES)
    ) {
      connectGlobalSse(setSseStatus, setInfrastructureDegraded);
    }

    return () => {
      activeCallbacks.delete(cb);
      if (activeCallbacks.size === 0) {
        disconnectGlobalSse(setSseStatus);
      }
    };
  }, [enabled, isAuthenticated]);

  return {
    isConnected: connectionStatus === 'connected',
    connectionStatus,
    lastEvent,
    reconnectAttempt,
    nextReconnectAt,
    diagnostics: getSseDiagnostics(),
    eventHistory: store.eventHistory,
  };
}

/**
 * Lightweight read-only SSE status selector that does not open or tear down a stream.
 * `isManaged` is true when a live `useSse` subscriber (e.g. AppProviders) owns the connection.
 */
export function useSseConnectionState(): {
  connectionStatus: ConnectionStatus;
  isManaged: boolean;
} {
  const { connectionStatus } = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot
  );

  return {
    connectionStatus,
    isManaged: activeCallbacks.size > 0,
  };
}

/**
 * Current stream timings and counters. Heartbeats update these without notifying
 * subscribers, so UI that shows "last heartbeat" should read this on its own timer.
 */
export function getSseDiagnostics(): SseDiagnostics {
  const avgDelay = store.reconnectDelays.length > 0
    ? store.reconnectDelays.reduce((a, b) => a + b, 0) / store.reconnectDelays.length
    : 0;
  return {
    connectedAt: store.connectedAt,
    lastEventAt: store.lastEventAt,
    lastHeartbeatAt: store.lastHeartbeatAt,
    totalEventsReceived: store.totalEventsReceived,
    totalReconnects: store.totalReconnects,
    consecutiveFailures: store.consecutiveFailures,
    avgReconnectDelay: Math.round(avgDelay),
  };
}

export function __resetSseForTests(): void {
  disconnectGlobalSse();
  sseEventBuffer.clear();
  seenEnvelopeIds.clear();
  seenEventIds.clear();
  userStoreSubscribed = false;
  previousAuth = false;
  globalConsecutiveFailures = 0;
  store.connectionStatus = 'disconnected';
  store.lastEvent = null;
  store.reconnectAttempt = 0;
  store.nextReconnectAt = null;
  store.connectedAt = null;
  store.lastEventAt = null;
  store.lastHeartbeatAt = null;
  store.totalEventsReceived = 0;
  store.totalReconnects = 0;
  store.consecutiveFailures = 0;
  store.eventHistory = [];
  store.lastEventId = null;
  activeCallbacks.clear();
  snapshot = { ...store };
}

export const useXpUpdates = () => {
  const latestEvent = store.eventHistory.find((e) => e.type === 'xp_updated' || e.type === 'runtime_state_patch');
  return {
    latestXp: latestEvent?.stats?.totalSolved as number | undefined,
    delta: latestEvent?.stats?.easySolved as number | undefined,
  };
};

export const useStreakUpdates = () => {
  const latestEvent = store.eventHistory.find(
    (e) => e.type === 'streak_milestone' || e.type === 'streak_at_risk'
  );
  return {
    streak: latestEvent?.stats?.totalSolved as number | undefined,
    atRisk: latestEvent?.type === 'streak_at_risk',
  };
};

export const useAchievementUnlocks = () => {
  const latestEvent = store.eventHistory.find((e) => e.type === 'badge_earned' || e.type === 'achievement_unlocked');
  return {
    achievement: latestEvent?.stats as { name?: string; rarity?: string } | undefined,
  };
};

export const useConnectionState = () => ({
  connected: store.connectionStatus === 'connected',
  reconnecting: store.connectionStatus === 'reconnecting',
  lastEvent: store.lastEvent?.type ?? null,
  error: store.connectionStatus === 'disconnected' ? 'Connection unavailable' : null,
});
