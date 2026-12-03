import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { CircuitBreaker, CircuitOpenError } from '../../shared/circuit-breaker/circuitBreaker.js';

describe('CircuitBreaker (#854)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T00:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('transitions closed -> open -> half_open -> closed and clears openUntil on close', async () => {
    const cb = new CircuitBreaker({
      name: 'test-cb',
      failureThreshold: 2,
      resetTimeoutMs: 5000,
      successThreshold: 1,
    });

    await expect(cb.execute(async () => { throw new Error('err1'); })).rejects.toThrow('err1');
    await expect(cb.execute(async () => { throw new Error('err2'); })).rejects.toThrow('err2');
    expect(cb.getState()).toBe('open');

    await expect(cb.execute(async () => 'blocked')).rejects.toBeInstanceOf(CircuitOpenError);

    vi.advanceTimersByTime(5000);
    expect(await cb.execute(async () => 'ok')).toBe('ok');
    expect(cb.getState()).toBe('closed');

    // Subsequent reset and immediate calls work with openUntil cleared
    cb.reset();
    expect(await cb.execute(async () => 'after-reset')).toBe('after-reset');
  });

  it('reset() clears openUntil and probeInFlight even when called while half_open or closed', async () => {
    const cb = new CircuitBreaker({
      name: 'reset-cb',
      failureThreshold: 1,
      resetTimeoutMs: 10000,
      successThreshold: 2,
    });

    await expect(cb.execute(async () => { throw new Error('boom'); })).rejects.toThrow('boom');
    expect(cb.getState()).toBe('open');

    cb.reset();
    expect(cb.getState()).toBe('closed');
    expect(await cb.execute(async () => 'healthy')).toBe('healthy');
  });

  it('isolates throwing onStateChange listeners so execute() errors and probe state are never corrupted', async () => {
    const cb = new CircuitBreaker({
      name: 'listener-cb',
      failureThreshold: 1,
      resetTimeoutMs: 5000,
      successThreshold: 1,
      onStateChange: () => {
        throw new Error('metrics sink crashed');
      },
    });

    // Must propagate the underlying fn error ('upstream down'), NOT 'metrics sink crashed'
    await expect(cb.execute(async () => { throw new Error('upstream down'); })).rejects.toThrow('upstream down');
    expect(cb.getState()).toBe('open');

    vi.advanceTimersByTime(5000);
    // Transition to half_open also triggers onStateChange; must not abort execute() or leave probeInFlight stuck
    expect(await cb.execute(async () => 'recovered')).toBe('recovered');
    expect(cb.getState()).toBe('closed');
  });
});
