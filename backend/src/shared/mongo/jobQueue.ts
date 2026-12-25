// src/shared/mongo/jobQueue.ts
// Minimal, durable MongoDB-backed job queue, worker, and repeatable scheduler.
// Replaces BullMQ + Redis with atomic findOneAndUpdate claiming, expiring leases,
// lease renewal, version fencing, exponential backoff with jitter, and dedup.

import { EventEmitter } from 'node:events';
import { randomUUID } from 'node:crypto';
import mongoose, { Schema, type Document, type Model } from 'mongoose';
import { logger } from '../logger.js';

export type JobStatus = 'pending' | 'running' | 'completed' | 'failed' | 'delayed' | 'dead';

export interface BackoffOptions {
  type: 'fixed' | 'exponential' | string;
  delay?: number;
}

export interface RepeatOptions {
  pattern?: string;
  every?: number;
  tz?: string;
  cron?: string;
}

export interface DeduplicationOptions {
  id: string;
  ttl?: number;
}

export interface JobsOptions {
  jobId?: string;
  delay?: number;
  priority?: number;
  attempts?: number;
  backoff?: number | BackoffOptions;
  repeat?: RepeatOptions;
  deduplication?: DeduplicationOptions;
  removeOnComplete?: boolean | number | { count?: number; age?: number };
  removeOnFail?: boolean | number | { count?: number; age?: number };
  [key: string]: unknown;
}

export interface BackgroundJobDoc extends Document {
  queue: string;
  jobId: string;
  name: string;
  data: unknown;
  opts: JobsOptions;
  status: JobStatus;
  priority: number;
  attemptsMade: number;
  maxAttempts: number;
  runAt: Date;
  lockedAt: Date | null;
  leaseExpiresAt: Date | null;
  lockOwner: string | null;
  leaseVersion: number;
  dedupExpiresAt: Date | null;
  stacktrace: string[];
  failedReason: string | null;
  returnvalue: unknown;
  finishedOn: Date | null;
  processedOn: Date | null;
  timestamp: number;
  expiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const backgroundJobSchema = new Schema<BackgroundJobDoc>(
  {
    queue: { type: String, required: true },
    jobId: { type: String, required: true },
    name: { type: String, required: true, default: 'job' },
    data: { type: Schema.Types.Mixed, default: {} },
    opts: { type: Schema.Types.Mixed, default: {} },
    status: {
      type: String,
      enum: ['pending', 'running', 'completed', 'failed', 'delayed', 'dead'],
      default: 'pending',
      required: true,
    },
    priority: { type: Number, default: 0 },
    attemptsMade: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 1 },
    runAt: { type: Date, required: true, default: () => new Date() },
    lockedAt: { type: Date, default: null },
    leaseExpiresAt: { type: Date, default: null },
    lockOwner: { type: String, default: null },
    leaseVersion: { type: Number, default: 0 },
    dedupExpiresAt: { type: Date, default: null },
    stacktrace: { type: [String], default: [] },
    failedReason: { type: String, default: null },
    returnvalue: { type: Schema.Types.Mixed, default: undefined },
    finishedOn: { type: Date, default: null },
    processedOn: { type: Date, default: null },
    timestamp: { type: Number, required: true, default: () => Date.now() },
    expiresAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'background_jobs', minimize: false }
);

backgroundJobSchema.index({ queue: 1, status: 1, runAt: 1, priority: -1 });
backgroundJobSchema.index({ queue: 1, jobId: 1 }, { unique: true });
backgroundJobSchema.index({ status: 1, leaseExpiresAt: 1 });
backgroundJobSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, sparse: true });

export const BackgroundJobModel: Model<BackgroundJobDoc> =
  (mongoose.models.BackgroundJob as Model<BackgroundJobDoc>) ||
  mongoose.model<BackgroundJobDoc>('BackgroundJob', backgroundJobSchema);

export interface JobSchedulerDoc extends Document {
  queue: string;
  schedulerId: string;
  jobName: string;
  data: unknown;
  opts: JobsOptions;
  repeat: RepeatOptions;
  nextRunAt: Date;
  lastRunAt: Date | null;
  lockedUntil: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const jobSchedulerSchema = new Schema<JobSchedulerDoc>(
  {
    queue: { type: String, required: true },
    schedulerId: { type: String, required: true },
    jobName: { type: String, required: true, default: 'scheduled' },
    data: { type: Schema.Types.Mixed, default: {} },
    opts: { type: Schema.Types.Mixed, default: {} },
    repeat: { type: Schema.Types.Mixed, required: true },
    nextRunAt: { type: Date, required: true },
    lastRunAt: { type: Date, default: null },
    lockedUntil: { type: Date, default: null },
  },
  { timestamps: true, collection: 'job_schedulers', minimize: false }
);

jobSchedulerSchema.index({ queue: 1, schedulerId: 1 }, { unique: true });
jobSchedulerSchema.index({ queue: 1, nextRunAt: 1 });

export const JobSchedulerModel: Model<JobSchedulerDoc> =
  (mongoose.models.JobScheduler as Model<JobSchedulerDoc>) ||
  mongoose.model<JobSchedulerDoc>('JobScheduler', jobSchedulerSchema);

export class UnrecoverableError extends Error {
  constructor(message?: string) {
    super(message || 'Unrecoverable job error');
    this.name = 'UnrecoverableError';
    Object.setPrototypeOf(this, UnrecoverableError.prototype);
  }
}

export class DelayedError extends Error {
  constructor(message?: string) {
    super(message || 'Job delayed');
    this.name = 'DelayedError';
    Object.setPrototypeOf(this, DelayedError.prototype);
  }
}

const COMPLETED_TTL_MS = 24 * 60 * 60 * 1000;
const FAILED_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const DEFAULT_POLL_MS = 1_500;
const DEFAULT_LOCK_DURATION_MS = 30_000;

function isMongoReady(): boolean {
  return mongoose.connection?.readyState === 1;
}

function isDupKey(err: unknown): boolean {
  return Boolean(err && typeof err === 'object' && (err as { code?: number }).code === 11000);
}

/**
 * Computes the next run time for simple `every` intervals or standard 5-field cron expressions.
 * Supports `*`, step (`*\/N`), list (`a,b`), range (`a-b`), and exact integer values in UTC.
 */
export function computeNextRunAt(repeat: RepeatOptions, from: Date = new Date()): Date {
  if (typeof repeat.every === 'number' && Number.isFinite(repeat.every) && repeat.every > 0) {
    return new Date(from.getTime() + repeat.every);
  }
  const expr = (repeat.pattern || repeat.cron || '').trim();
  const parts = expr.split(/\s+/);
  if (parts.length !== 5) {
    // Fallback: run every hour if expression is unrecognized
    return new Date(from.getTime() + 60 * 60 * 1000);
  }
  const [minF, hourF, domF, monF, dowF] = parts;
  const matchField = (field: string, value: number, min: number, max: number): boolean => {
    for (const part of field.split(',')) {
      if (part === '*') return true;
      const stepMatch = /^(.+)\/(\d+)$/.exec(part);
      if (stepMatch) {
        const step = Number(stepMatch[2]);
        if (!step || step <= 0) continue;
        const base = stepMatch[1] === '*' ? min : Number(stepMatch[1]);
        if (Number.isFinite(base) && value >= base && (value - base) % step === 0) return true;
        continue;
      }
      const rangeMatch = /^(\d+)-(\d+)$/.exec(part);
      if (rangeMatch) {
        const lo = Number(rangeMatch[1]);
        const hi = Number(rangeMatch[2]);
        if (value >= lo && value <= hi) return true;
        continue;
      }
      const exact = Number(part);
      if (Number.isFinite(exact) && value === exact && exact >= min && exact <= max) return true;
    }
    return false;
  };

  // Search up to 366 days ahead, stepping by minute
  const candidate = new Date(from.getTime());
  candidate.setUTCSeconds(0, 0);
  candidate.setUTCMinutes(candidate.getUTCMinutes() + 1);
  const limit = 366 * 24 * 60;
  for (let i = 0; i < limit; i++) {
    if (
      matchField(monF, candidate.getUTCMonth() + 1, 1, 12) &&
      matchField(domF, candidate.getUTCDate(), 1, 31) &&
      matchField(dowF, candidate.getUTCDay(), 0, 6) &&
      matchField(hourF, candidate.getUTCHours(), 0, 23) &&
      matchField(minF, candidate.getUTCMinutes(), 0, 59)
    ) {
      return candidate;
    }
    candidate.setUTCMinutes(candidate.getUTCMinutes() + 1);
  }
  return new Date(from.getTime() + 24 * 60 * 60 * 1000);
}

function computeRetryDelayMs(opts: JobsOptions, attemptsMade: number): number {
  const backoff = opts.backoff;
  let baseDelay = 1_000;
  let isExp = true;
  if (typeof backoff === 'number' && Number.isFinite(backoff)) {
    baseDelay = Math.max(0, backoff);
    isExp = false;
  } else if (backoff && typeof backoff === 'object') {
    baseDelay = typeof backoff.delay === 'number' && Number.isFinite(backoff.delay) ? Math.max(0, backoff.delay) : 1_000;
    isExp = backoff.type === 'exponential';
  }
  const raw = isExp ? baseDelay * 2 ** Math.max(0, attemptsMade - 1) : baseDelay;
  const capped = Math.min(raw, 5 * 60 * 1000);
  const jitter = Math.floor(Math.random() * Math.min(250, capped * 0.2));
  return capped + jitter;
}

export interface Job<T = any, R = any> {
  id?: string;
  name: string;
  data: T;
  opts: JobsOptions;
  attemptsMade: number;
  attemptsStarted: number;
  timestamp: number;
  stacktrace: string[];
  failedReason?: string;
  returnvalue?: R;
  finishedOn?: number;
  processedOn?: number;
  isCompleted(): Promise<boolean>;
  isFailed(): Promise<boolean>;
  isActive(): Promise<boolean>;
  isWaiting(): Promise<boolean>;
  isDelayed(): Promise<boolean>;
  getState(): Promise<string>;
  remove(): Promise<void>;
  updateData(data: T): Promise<void>;
  updateProgress(progress: number | object): Promise<void>;
  discard(): void;
  moveToFailed(err: Error, token?: string, fetchNext?: boolean): Promise<void>;
  retry(): Promise<void>;
  log(row: string): Promise<number>;
}

function toJobHandle<T = any, R = any>(doc: BackgroundJobDoc, onDiscard?: () => void): Job<T, R> {
  let current = doc;
  const handle: Job<T, R> = {
    get id() { return current.jobId; },
    get name() { return current.name; },
    get data() { return current.data as T; },
    set data(val: T) { current.data = val; },
    get opts() { return (current.opts || {}) as JobsOptions; },
    get attemptsMade() { return current.attemptsMade; },
    get attemptsStarted() { return current.attemptsMade + (current.status === 'running' ? 1 : 0); },
    get timestamp() { return current.timestamp; },
    get stacktrace() { return current.stacktrace || []; },
    get failedReason() { return current.failedReason ?? undefined; },
    get returnvalue() { return current.returnvalue as R | undefined; },
    get finishedOn() { return current.finishedOn ? current.finishedOn.getTime() : undefined; },
    get processedOn() { return current.processedOn ? current.processedOn.getTime() : undefined; },
    async isCompleted() {
      const fresh = await BackgroundJobModel.findOne({ queue: current.queue, jobId: current.jobId }).select('status').lean();
      return fresh?.status === 'completed';
    },
    async isFailed() {
      const fresh = await BackgroundJobModel.findOne({ queue: current.queue, jobId: current.jobId }).select('status').lean();
      return fresh?.status === 'failed' || fresh?.status === 'dead';
    },
    async isActive() {
      const fresh = await BackgroundJobModel.findOne({ queue: current.queue, jobId: current.jobId }).select('status').lean();
      return fresh?.status === 'running';
    },
    async isWaiting() {
      const fresh = await BackgroundJobModel.findOne({ queue: current.queue, jobId: current.jobId }).select('status').lean();
      return fresh?.status === 'pending';
    },
    async isDelayed() {
      const fresh = await BackgroundJobModel.findOne({ queue: current.queue, jobId: current.jobId }).select('status').lean();
      return fresh?.status === 'delayed';
    },
    async getState() {
      const fresh = await BackgroundJobModel.findOne({ queue: current.queue, jobId: current.jobId }).select('status').lean();
      if (!fresh) return 'unknown';
      if (fresh.status === 'pending') return 'waiting';
      if (fresh.status === 'running') return 'active';
      if (fresh.status === 'dead') return 'failed';
      return fresh.status;
    },
    async remove() {
      await BackgroundJobModel.deleteOne({ queue: current.queue, jobId: current.jobId });
    },
    async updateData(data: T) {
      current.data = data;
      await BackgroundJobModel.updateOne({ queue: current.queue, jobId: current.jobId }, { $set: { data } });
    },
    async updateProgress() {
      // Progress tracking is optional in MongoDB queue mode.
    },
    discard() {
      onDiscard?.();
    },
    async moveToFailed(err: Error) {
      const now = new Date();
      await BackgroundJobModel.updateOne(
        { queue: current.queue, jobId: current.jobId },
        {
          $set: {
            status: 'failed',
            failedReason: err.message,
            finishedOn: now,
            lockedAt: null,
            leaseExpiresAt: null,
            lockOwner: null,
            expiresAt: new Date(now.getTime() + FAILED_TTL_MS),
          },
          ...(err.stack ? { $push: { stacktrace: err.stack } } : {}),
        }
      );
    },
    async retry() {
      await BackgroundJobModel.updateOne(
        { queue: current.queue, jobId: current.jobId },
        {
          $set: {
            status: 'pending',
            runAt: new Date(),
            attemptsMade: 0,
            failedReason: null,
            finishedOn: null,
            lockedAt: null,
            leaseExpiresAt: null,
            lockOwner: null,
            expiresAt: null,
          },
        }
      );
    },
    async log() {
      return 0;
    },
  };
  return handle;
}

const activeWorkersByQueue = new Map<string, Set<MongoWorker<any>>>();

// Single shared adaptive dispatcher across all MongoWorker instances in this process.
// Replaces N independent per-worker findOneAndUpdate polling loops with 1 batched
// read-only distinct() + 1 read-only scheduler exists() check, plus instant wake-up on add().
const DISPATCHER_ACTIVE_MS = 1_500;
const DISPATCHER_MAX_IDLE_MS = 5_000;
let dispatcherTimer: NodeJS.Timeout | null = null;
let dispatcherRunning = false;
let dispatcherTicking = false;
let dispatcherIdleMs = DISPATCHER_ACTIVE_MS;
let dispatcherDirty = false;
let dispatcherMinPollMs = DISPATCHER_ACTIVE_MS;

function recomputeMinPollMs() {
  let min = DISPATCHER_MAX_IDLE_MS;
  for (const set of activeWorkersByQueue.values()) {
    for (const w of set) {
      if (w.isRunning() && w.getPollIntervalMs() < min) min = w.getPollIntervalMs();
    }
  }
  dispatcherMinPollMs = Math.max(250, min);
}

function scheduleDispatcher(delayMs: number) {
  if (!dispatcherRunning) return;
  if (dispatcherTimer) clearTimeout(dispatcherTimer);
  dispatcherTimer = setTimeout(() => {
    void tickDispatcher();
  }, Math.max(20, delayMs));
  dispatcherTimer.unref?.();
}

function wakeDispatcher(immediate = true) {
  if (activeWorkersByQueue.size === 0) return;
  dispatcherIdleMs = Math.min(dispatcherIdleMs, dispatcherMinPollMs);
  if (!dispatcherRunning) {
    dispatcherRunning = true;
    scheduleDispatcher(immediate ? 20 : dispatcherMinPollMs);
    return;
  }
  if (dispatcherTicking) {
    dispatcherDirty = true;
    return;
  }
  if (immediate) scheduleDispatcher(20);
}

function safeEmitWorkerError(worker: MongoWorker<any> | undefined, err: unknown): void {
  if (worker && worker.listenerCount('error') > 0) {
    worker.emit('error', err);
    return;
  }
  const msg = err instanceof Error ? err.message : String(err);
  logger.warn('[MongoJobDispatcher] Transient error', { error: msg });
}

async function tickDispatcher(): Promise<void> {
  if (!dispatcherRunning || dispatcherTicking) return;
  if (activeWorkersByQueue.size === 0) {
    dispatcherRunning = false;
    return;
  }
  if (!isMongoReady()) {
    scheduleDispatcher(dispatcherMinPollMs);
    return;
  }

  dispatcherTicking = true;
  dispatcherDirty = false;
  let hadWork = false;
  try {
    const queueNames = Array.from(activeWorkersByQueue.keys());
    const now = new Date();

    // 1. Single read-only check for due schedulers across all active queues
    const dueSchedulerExists = await JobSchedulerModel.exists({
      queue: { $in: queueNames },
      nextRunAt: { $lte: now },
      $or: [{ lockedUntil: null }, { lockedUntil: { $lt: now } }],
    });
    if (dueSchedulerExists) {
      hadWork = true;
      const due = await JobSchedulerModel.findOneAndUpdate(
        {
          queue: { $in: queueNames },
          nextRunAt: { $lte: now },
          $or: [{ lockedUntil: null }, { lockedUntil: { $lt: now } }],
        },
        { $set: { lockedUntil: new Date(now.getTime() + 15_000) } },
        { new: true }
      );
      if (due) {
        try {
          const q = new MongoQueue(due.queue);
          const slotKey = `${due.schedulerId}:${due.nextRunAt.toISOString()}`;
          await q.add(due.jobName, due.data, {
            ...(due.opts || {}),
            jobId: slotKey,
            repeat: undefined,
          });
          await JobSchedulerModel.updateOne(
            { _id: due._id },
            {
              $set: {
                lastRunAt: now,
                nextRunAt: computeNextRunAt(due.repeat, now),
                lockedUntil: null,
              },
            }
          );
        } catch (err) {
          await JobSchedulerModel.updateOne({ _id: due._id }, { $set: { lockedUntil: null } }).catch(() => {});
          const workers = activeWorkersByQueue.get(due.queue);
          safeEmitWorkerError(workers?.values().next().value, err);
        }
      }
    }

    // 2. Single read-only distinct query to find queues with ready/expired-lease jobs
    const readyQueues = await BackgroundJobModel.distinct('queue', {
      queue: { $in: queueNames },
      $or: [
        { status: { $in: ['pending', 'delayed'] }, runAt: { $lte: now } },
        { status: 'running', leaseExpiresAt: { $lt: now } },
      ],
    });

    if (readyQueues.length > 0) {
      hadWork = true;
      await Promise.allSettled(
        readyQueues.flatMap((qName) => {
          const set = activeWorkersByQueue.get(String(qName));
          if (!set) return [];
          return Array.from(set).map((w) => w.drainReadyJobs());
        })
      );
    }
  } catch (err) {
    // Emit on first available worker if it listens for errors; otherwise log cleanly
    // so transient MongoDB disconnects never crash the process.
    const firstWorker = activeWorkersByQueue.values().next().value?.values().next().value;
    safeEmitWorkerError(firstWorker, err);
  } finally {
    dispatcherTicking = false;
  }

  if (hadWork || dispatcherDirty) {
    dispatcherIdleMs = dispatcherMinPollMs;
    scheduleDispatcher(dispatcherDirty ? 20 : Math.min(200, dispatcherMinPollMs));
  } else {
    dispatcherIdleMs = Math.min(DISPATCHER_MAX_IDLE_MS, Math.round(dispatcherIdleMs * 1.5));
    scheduleDispatcher(Math.max(dispatcherMinPollMs, dispatcherIdleMs));
  }
}

function registerActiveWorker(queueName: string, worker: MongoWorker<any>) {
  let set = activeWorkersByQueue.get(queueName);
  if (!set) {
    set = new Set();
    activeWorkersByQueue.set(queueName, set);
  }
  set.add(worker);
  recomputeMinPollMs();
}

function unregisterActiveWorker(queueName: string, worker: MongoWorker<any>) {
  const set = activeWorkersByQueue.get(queueName);
  if (!set) return;
  set.delete(worker);
  if (set.size === 0) activeWorkersByQueue.delete(queueName);
  if (activeWorkersByQueue.size === 0) {
    dispatcherRunning = false;
    if (dispatcherTimer) {
      clearTimeout(dispatcherTimer);
      dispatcherTimer = null;
    }
  } else {
    recomputeMinPollMs();
  }
}

export interface QueueOptions {
  connection?: unknown;
  telemetry?: unknown;
  defaultJobOptions?: JobsOptions;
  [key: string]: unknown;
}

export class MongoQueue<T = any, R = any, _Name extends string = string> {
  readonly name: string;
  readonly opts: QueueOptions;
  private closed = false;

  constructor(name: string, opts: QueueOptions = {}) {
    this.name = name;
    this.opts = opts;
  }

  async add(name: string, data: T, opts: JobsOptions = {}): Promise<Job<T, R>> {
    const merged: JobsOptions = { ...(this.opts.defaultJobOptions || {}), ...opts };
    if (merged.repeat) {
      const schedulerId = merged.jobId || name;
      await this.upsertJobScheduler(schedulerId, merged.repeat, { name, data, opts: { ...merged, repeat: undefined } });
      const now = new Date();
      return toJobHandle<T, R>({
        queue: this.name,
        jobId: schedulerId,
        name,
        data,
        opts: merged,
        status: 'delayed',
        priority: merged.priority ?? 0,
        attemptsMade: 0,
        maxAttempts: merged.attempts ?? 1,
        runAt: computeNextRunAt(merged.repeat, now),
        lockedAt: null,
        leaseExpiresAt: null,
        lockOwner: null,
        leaseVersion: 0,
        dedupExpiresAt: null,
        stacktrace: [],
        failedReason: null,
        finishedOn: null,
        processedOn: null,
        timestamp: now.getTime(),
        expiresAt: null,
      } as unknown as BackgroundJobDoc);
    }

    const now = new Date();
    const dedupId = merged.deduplication?.id;
    const jobId = String(merged.jobId || dedupId || randomUUID());
    const delayMs = typeof merged.delay === 'number' && merged.delay > 0 ? merged.delay : 0;
    const runAt = new Date(now.getTime() + delayMs);
    const status: JobStatus = delayMs > 0 ? 'delayed' : 'pending';
    const maxAttempts = Math.max(1, typeof merged.attempts === 'number' ? Math.floor(merged.attempts) : 1);
    const dedupExpiresAt =
      dedupId && typeof merged.deduplication?.ttl === 'number' && merged.deduplication.ttl > 0
        ? new Date(now.getTime() + merged.deduplication.ttl)
        : null;

    if (!isMongoReady()) {
      throw new Error(`MongoDB is not connected; cannot enqueue job on queue "${this.name}"`);
    }

    const existing = await BackgroundJobModel.findOne({ queue: this.name, jobId });
    if (existing) {
      // Allow re-use if dedup TTL window has explicitly expired
      if (existing.dedupExpiresAt && existing.dedupExpiresAt.getTime() <= now.getTime()) {
        existing.name = name;
        existing.data = data;
        existing.opts = merged;
        existing.status = status;
        existing.priority = merged.priority ?? 0;
        existing.attemptsMade = 0;
        existing.maxAttempts = maxAttempts;
        existing.runAt = runAt;
        existing.lockedAt = null;
        existing.leaseExpiresAt = null;
        existing.lockOwner = null;
        existing.dedupExpiresAt = dedupExpiresAt;
        existing.failedReason = null;
        existing.finishedOn = null;
        existing.timestamp = now.getTime();
        existing.expiresAt = null;
        await existing.save();
        if (delayMs === 0) wakeDispatcher(true);
        return toJobHandle<T, R>(existing);
      }
      return toJobHandle<T, R>(existing);
    }

    try {
      const created = await BackgroundJobModel.create({
        queue: this.name,
        jobId,
        name,
        data,
        opts: merged,
        status,
        priority: merged.priority ?? 0,
        attemptsMade: 0,
        maxAttempts,
        runAt,
        dedupExpiresAt,
        timestamp: now.getTime(),
      });
      if (delayMs === 0) wakeDispatcher(true);
      return toJobHandle<T, R>(created);
    } catch (err) {
      if (isDupKey(err)) {
        const winner = await BackgroundJobModel.findOne({ queue: this.name, jobId });
        if (winner) return toJobHandle<T, R>(winner);
      }
      throw err;
    }
  }

  async addBulk(jobs: Array<{ name: string; data: T; opts?: JobsOptions }>): Promise<Array<Job<T, R>>> {
    const out: Array<Job<T, R>> = [];
    for (const j of jobs) out.push(await this.add(j.name, j.data, j.opts));
    return out;
  }

  async getJob(jobId: string): Promise<Job<T, R> | undefined> {
    if (!isMongoReady()) return undefined;
    const doc = await BackgroundJobModel.findOne({ queue: this.name, jobId });
    return doc ? toJobHandle<T, R>(doc) : undefined;
  }

  async getJobs(types: string[] = ['wait', 'delayed', 'active', 'failed', 'completed'], start = 0, end = 49): Promise<Array<Job<T, R>>> {
    if (!isMongoReady()) return [];
    const statusMap: Record<string, JobStatus[]> = {
      wait: ['pending'],
      waiting: ['pending'],
      paused: ['pending'],
      active: ['running'],
      delayed: ['delayed'],
      failed: ['failed', 'dead'],
      completed: ['completed'],
    };
    const statuses = [...new Set(types.flatMap((t) => statusMap[t] || []))];
    const limit = Math.max(1, end - start + 1);
    const docs = await BackgroundJobModel.find({ queue: this.name, status: { $in: statuses } })
      .sort({ createdAt: 1 })
      .skip(Math.max(0, start))
      .limit(limit);
    return docs.map((d) => toJobHandle<T, R>(d));
  }

  async getJobCounts(..._types: string[]): Promise<{
    waiting: number;
    active: number;
    completed: number;
    failed: number;
    delayed: number;
    paused: number;
  }> {
    if (!isMongoReady()) {
      return { waiting: 0, active: 0, completed: 0, failed: 0, delayed: 0, paused: 0 };
    }
    const rows = await BackgroundJobModel.aggregate<{ _id: JobStatus; count: number }>([
      { $match: { queue: this.name } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);
    const counts = new Map(rows.map((r) => [r._id, r.count]));
    return {
      waiting: counts.get('pending') ?? 0,
      active: counts.get('running') ?? 0,
      completed: counts.get('completed') ?? 0,
      failed: (counts.get('failed') ?? 0) + (counts.get('dead') ?? 0),
      delayed: counts.get('delayed') ?? 0,
      paused: 0,
    };
  }

  async getJobCountByTypes(...types: string[]): Promise<number> {
    const c = await this.getJobCounts(...types);
    if (!types.length) return c.waiting + c.active + c.delayed + c.failed + c.completed;
    let total = 0;
    for (const t of types) {
      if (t === 'wait' || t === 'waiting') total += c.waiting;
      else if (t === 'active') total += c.active;
      else if (t === 'delayed') total += c.delayed;
      else if (t === 'failed') total += c.failed;
      else if (t === 'completed') total += c.completed;
    }
    return total;
  }

  async getActiveCount(): Promise<number> { return (await this.getJobCounts()).active; }
  async getWaitingCount(): Promise<number> { return (await this.getJobCounts()).waiting; }
  async getCompletedCount(): Promise<number> { return (await this.getJobCounts()).completed; }
  async getFailedCount(): Promise<number> { return (await this.getJobCounts()).failed; }
  async getDelayedCount(): Promise<number> { return (await this.getJobCounts()).delayed; }
  async getWaiting(start = 0, end = 49): Promise<Array<Job<T, R>>> { return this.getJobs(['wait'], start, end); }
  async getActive(start = 0, end = 49): Promise<Array<Job<T, R>>> { return this.getJobs(['active'], start, end); }
  async getCompleted(start = 0, end = 49): Promise<Array<Job<T, R>>> { return this.getJobs(['completed'], start, end); }
  async getFailed(start = 0, end = 49): Promise<Array<Job<T, R>>> { return this.getJobs(['failed'], start, end); }
  async getDelayed(start = 0, end = 49): Promise<Array<Job<T, R>>> { return this.getJobs(['delayed'], start, end); }

  async getWorkers(): Promise<Array<{ id: string; name: string; running: boolean }>> {
    const set = activeWorkersByQueue.get(this.name);
    if (!set) return [];
    return Array.from(set).map((w) => ({ id: w.workerId, name: this.name, running: w.isRunning() }));
  }

  async upsertJobScheduler(
    schedulerId: string,
    repeat: RepeatOptions,
    jobTemplate: { name?: string; data?: T; opts?: JobsOptions } = {}
  ): Promise<void> {
    if (!isMongoReady()) return;
    const now = new Date();
    const nextRunAt = computeNextRunAt(repeat, now);
    await JobSchedulerModel.updateOne(
      { queue: this.name, schedulerId },
      {
        $set: {
          jobName: jobTemplate.name || schedulerId,
          data: jobTemplate.data ?? {},
          opts: jobTemplate.opts ?? {},
          repeat,
          nextRunAt,
        },
        $setOnInsert: { lastRunAt: null, lockedUntil: null },
      },
      { upsert: true }
    );
  }

  async removeJobScheduler(schedulerId: string): Promise<boolean> {
    if (!isMongoReady()) return false;
    const res = await JobSchedulerModel.deleteOne({ queue: this.name, schedulerId });
    return res.deletedCount > 0;
  }

  async getJobSchedulers(): Promise<Array<{ id: string; name: string; pattern?: string; every?: number; next: number }>> {
    if (!isMongoReady()) return [];
    const docs = await JobSchedulerModel.find({ queue: this.name }).lean();
    return docs.map((d) => ({
      id: d.schedulerId,
      name: d.jobName,
      pattern: d.repeat?.pattern,
      every: d.repeat?.every,
      next: d.nextRunAt.getTime(),
    }));
  }

  async getRepeatableJobs(): Promise<Array<{ id: string; key: string; name: string; pattern?: string; every?: number; next: number }>> {
    const list = await this.getJobSchedulers();
    return list.map((s) => ({ ...s, key: s.id }));
  }

  async removeRepeatableByKey(key: string): Promise<boolean> {
    return this.removeJobScheduler(key);
  }

  async removeRepeatable(name: string, _repeat?: RepeatOptions, jobId?: string): Promise<boolean> {
    return this.removeJobScheduler(jobId || name);
  }

  async clean(grace: number, limit: number, type: 'completed' | 'failed' | 'delayed' | 'wait' = 'completed'): Promise<string[]> {
    if (!isMongoReady()) return [];
    const cutoff = new Date(Date.now() - Math.max(0, grace));
    const statusList: JobStatus[] = type === 'failed' ? ['failed', 'dead'] : type === 'wait' ? ['pending'] : [type];
    const docs = await BackgroundJobModel.find({ queue: this.name, status: { $in: statusList }, updatedAt: { $lt: cutoff } })
      .select('jobId')
      .limit(Math.max(1, limit || 1000))
      .lean();
    const ids = docs.map((d) => d.jobId);
    if (ids.length) {
      await BackgroundJobModel.deleteMany({ queue: this.name, jobId: { $in: ids } });
    }
    return ids;
  }

  async drain(): Promise<void> {
    if (!isMongoReady()) return;
    await BackgroundJobModel.deleteMany({ queue: this.name, status: { $in: ['pending', 'delayed'] } });
  }

  async obliterate(): Promise<void> {
    if (!isMongoReady()) return;
    await BackgroundJobModel.deleteMany({ queue: this.name });
    await JobSchedulerModel.deleteMany({ queue: this.name });
  }

  async pause(): Promise<void> {}
  async resume(): Promise<void> {}
  async waitUntilReady(): Promise<void> {}

  async close(): Promise<void> {
    this.closed = true;
  }

  isClosed(): boolean {
    return this.closed;
  }
}

export interface WorkerOptions {
  connection?: unknown;
  telemetry?: unknown;
  concurrency?: number;
  lockDuration?: number;
  stalledInterval?: number;
  pollIntervalMs?: number;
  autorun?: boolean;
  limiter?: { max: number; duration: number };
  settings?: Record<string, unknown>;
  [key: string]: unknown;
}

export class RateLimitExceededError extends Error {
  constructor(message = 'mongoqueue:rateLimitExceeded') {
    super(message);
    this.name = 'RateLimitExceededError';
    Object.setPrototypeOf(this, RateLimitExceededError.prototype);
  }
}

export class MongoWorker<T = any, R = any, _Name extends string = string> extends EventEmitter {
  static RateLimitError(): Error {
    return new RateLimitExceededError();
  }

  readonly name: string;
  readonly workerId: string;
  private readonly processor: (job: Job<T, R>, token?: string) => Promise<R>;
  private readonly concurrency: number;
  private readonly lockDurationMs: number;
  private readonly pollIntervalMs: number;
  private readonly queueHelper: MongoQueue<T, R>;
  private running = false;
  private paused = false;
  private rateLimitedUntil = 0;
  private activeCount = 0;
  private inFlight = new Set<Promise<void>>();

  constructor(
    name: string,
    processor: (job: Job<T, R>, token?: string) => Promise<R>,
    opts: WorkerOptions = {}
  ) {
    super();
    this.name = name;
    this.workerId = `${process.pid}-${randomUUID().slice(0, 8)}`;
    this.processor = processor;
    this.concurrency = Math.max(1, opts.concurrency ?? 1);
    this.lockDurationMs = Math.max(5_000, opts.lockDuration ?? DEFAULT_LOCK_DURATION_MS);
    this.pollIntervalMs = Math.max(250, opts.pollIntervalMs ?? DEFAULT_POLL_MS);
    this.queueHelper = new MongoQueue<T, R>(name);

    registerActiveWorker(name, this);
    if (opts.autorun !== false) {
      this.start();
    }
  }

  getPollIntervalMs(): number {
    return this.pollIntervalMs;
  }

  private start(): void {
    if (this.running) return;
    this.running = true;
    queueMicrotask(() => this.emit('ready'));
    recomputeMinPollMs();
    wakeDispatcher(true);
  }

  private async claimNext(now: Date): Promise<BackgroundJobDoc | null> {
    if (!isMongoReady()) return null;
    const leaseExpiresAt = new Date(now.getTime() + this.lockDurationMs);
    return BackgroundJobModel.findOneAndUpdate(
      {
        queue: this.name,
        $or: [
          { status: { $in: ['pending', 'delayed'] }, runAt: { $lte: now } },
          { status: 'running', leaseExpiresAt: { $lt: now } },
        ],
      },
      {
        $set: {
          status: 'running',
          lockedAt: now,
          leaseExpiresAt,
          lockOwner: this.workerId,
          processedOn: now,
        },
        $inc: { leaseVersion: 1 },
      },
      { sort: { priority: -1, runAt: 1 }, new: true }
    );
  }

  async drainReadyJobs(): Promise<void> {
    if (!this.running || this.paused) return;
    if (Date.now() < this.rateLimitedUntil) {
      return;
    }
    if (!isMongoReady()) {
      return;
    }

    try {
      while (this.running && !this.paused && this.activeCount < this.concurrency) {
        const doc = await this.claimNext(new Date());
        if (!doc) break;
        this.activeCount++;
        const task = this.executeJob(doc).finally(() => {
          this.activeCount--;
          this.inFlight.delete(task);
          if (this.running && !this.paused) wakeDispatcher(false);
        });
        this.inFlight.add(task);
      }
    } catch (err) {
      this.emit('error', err);
    }
  }

  private async executeJob(doc: BackgroundJobDoc): Promise<void> {
    let discarded = false;
    const job = toJobHandle<T, R>(doc, () => { discarded = true; });
    const leaseVersion = doc.leaseVersion;

    const renewTimer = setInterval(() => {
      void BackgroundJobModel.updateOne(
        { _id: doc._id, lockOwner: this.workerId, leaseVersion, status: 'running' },
        { $set: { leaseExpiresAt: new Date(Date.now() + this.lockDurationMs) } }
      ).catch(() => {});
    }, Math.max(2_000, Math.floor(this.lockDurationMs / 3)));
    renewTimer.unref?.();

    this.emit('active', job);
    try {
      const result = await this.processor(job, this.workerId);
      const now = new Date();
      const updated = await BackgroundJobModel.updateOne(
        { _id: doc._id, lockOwner: this.workerId, leaseVersion, status: 'running' },
        {
          $set: {
            status: 'completed',
            returnvalue: result,
            finishedOn: now,
            lockedAt: null,
            leaseExpiresAt: null,
            lockOwner: null,
            expiresAt: new Date(now.getTime() + COMPLETED_TTL_MS),
          },
        }
      );
      if (updated.matchedCount > 0) {
        this.emit('completed', job, result);
      } else {
        logger.warn(`[MongoWorker:${this.name}] Stale completion suppressed for job ${doc.jobId}`);
      }
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      const now = new Date();
      if (error instanceof RateLimitExceededError) {
        const retryDelayMs = Math.max(1_000, this.rateLimitedUntil - now.getTime());
        await BackgroundJobModel.updateOne(
          { _id: doc._id, lockOwner: this.workerId, leaseVersion, status: 'running' },
          {
            $set: {
              status: 'delayed',
              runAt: new Date(now.getTime() + retryDelayMs),
              lockedAt: null,
              leaseExpiresAt: null,
              lockOwner: null,
            },
          }
        );
        return;
      }
      const nextAttempts = doc.attemptsMade + 1;
      const isPermanent = discarded || error instanceof UnrecoverableError || nextAttempts >= doc.maxAttempts;

      const updated = await BackgroundJobModel.updateOne(
        { _id: doc._id, lockOwner: this.workerId, leaseVersion, status: 'running' },
        {
          $set: isPermanent
            ? {
                status: 'failed',
                attemptsMade: nextAttempts,
                failedReason: error.message,
                finishedOn: now,
                lockedAt: null,
                leaseExpiresAt: null,
                lockOwner: null,
                expiresAt: new Date(now.getTime() + FAILED_TTL_MS),
              }
            : {
                status: 'delayed',
                attemptsMade: nextAttempts,
                failedReason: error.message,
                runAt: new Date(now.getTime() + computeRetryDelayMs(doc.opts || {}, nextAttempts)),
                lockedAt: null,
                leaseExpiresAt: null,
                lockOwner: null,
              },
          ...(error.stack ? { $push: { stacktrace: error.stack } } : {}),
        }
      );
      if (updated.matchedCount > 0) {
        doc.attemptsMade = nextAttempts;
        doc.failedReason = error.message;
        this.emit('failed', job, error);
      } else {
        logger.warn(`[MongoWorker:${this.name}] Stale failure suppressed for job ${doc.jobId}`);
      }
    } finally {
      clearInterval(renewTimer);
    }
  }

  async rateLimit(durationMs: number): Promise<number> {
    const safeDuration = Math.max(0, Number.isFinite(durationMs) ? durationMs : 1_000);
    const target = Date.now() + safeDuration;
    if (target > this.rateLimitedUntil) {
      this.rateLimitedUntil = target;
    }
    return this.rateLimitedUntil;
  }

  async waitUntilReady(): Promise<void> {}
  isRunning(): boolean { return this.running; }
  async pause(): Promise<void> { this.paused = true; }
  resume(): void {
    this.paused = false;
    if (this.running) wakeDispatcher(true);
  }

  async close(): Promise<void> {
    this.running = false;
    this.emit('closing');
    if (this.inFlight.size > 0) {
      await Promise.allSettled(Array.from(this.inFlight));
    }
    unregisterActiveWorker(this.name, this);
    this.emit('closed');
  }
}

export interface JobCounts {
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
  paused: number;
}

/**
 * Lightweight single-document readiness probe for the shared background_jobs collection.
 * Throws when MongoDB is disconnected so readiness probes fail closed, and bounds the
 * server-side operation with maxTimeMS so stalled queries do not linger past probe timeout.
 */
export async function pingBackgroundJobsCollection(maxTimeMs = 2000): Promise<void> {
  if (!isMongoReady()) {
    throw new Error('MongoDB not connected for background jobs');
  }
  await BackgroundJobModel.findOne().select('_id').limit(1).maxTimeMS(maxTimeMs).lean().exec();
}

/**
 * Computes job counts across all queues (or the specified subset) with a single
 * MongoDB aggregation instead of N parallel or sequential per-queue aggregations.
 */
export async function getAllQueueJobCounts(queueNames?: readonly string[]): Promise<Record<string, JobCounts>> {
  const emptyCounts = (): JobCounts => ({ waiting: 0, active: 0, completed: 0, failed: 0, delayed: 0, paused: 0 });
  const result: Record<string, JobCounts> = {};
  if (queueNames) {
    for (const name of queueNames) result[name] = emptyCounts();
  }
  if (!isMongoReady()) {
    return result;
  }
  const pipeline: mongoose.PipelineStage[] = [];
  if (queueNames?.length) {
    pipeline.push({ $match: { queue: { $in: [...queueNames] } } });
  }
  pipeline.push({
    $group: {
      _id: { queue: '$queue', status: '$status' },
      count: { $sum: 1 },
    },
  });
  const rows = await BackgroundJobModel.aggregate<{
    _id: { queue: string; status: JobStatus };
    count: number;
  }>(pipeline);
  for (const row of rows) {
    const queueName = row._id?.queue;
    const status = row._id?.status;
    if (!queueName) continue;
    const bucket = result[queueName] ?? (result[queueName] = emptyCounts());
    if (status === 'pending') bucket.waiting += row.count;
    else if (status === 'running') bucket.active += row.count;
    else if (status === 'completed') bucket.completed += row.count;
    else if (status === 'failed' || status === 'dead') bucket.failed += row.count;
    else if (status === 'delayed') bucket.delayed += row.count;
  }
  return result;
}

// Re-export under BullMQ-compatible names so migrated modules remain concise and familiar.
export { MongoQueue as Queue, MongoWorker as Worker };
export type { RepeatOptions as JobRepeatOptions };
