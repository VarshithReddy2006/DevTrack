// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { shouldRetryQuery } from './queryClient';
import { NetworkErrorPanel } from '../components/shared/NetworkErrorPanel';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('queryClient shouldRetryQuery', () => {
  it('never retries HTTP 429 or deterministic 4xx client errors', () => {
    expect(shouldRetryQuery(0, { statusCode: 429, message: 'Too many requests' }, 3)).toBe(false);
    expect(shouldRetryQuery(0, { statusCode: 401, message: 'Unauthorized' }, 3)).toBe(false);
    expect(shouldRetryQuery(0, { statusCode: 404, message: 'Not found' }, 3)).toBe(false);
    expect(shouldRetryQuery(0, { response: { status: 429 } }, 3)).toBe(false);
  });

  it('retries transient 5xx and network errors up to maxRetries', () => {
    expect(shouldRetryQuery(0, { statusCode: 503 }, 2)).toBe(true);
    expect(shouldRetryQuery(1, new Error('Network Error'), 2)).toBe(true);
    expect(shouldRetryQuery(2, new Error('Network Error'), 2)).toBe(false);
  });
});

describe('NetworkErrorPanel rate-limit resilience', () => {
  it('displays a friendly Rate Limit Reached message and does not auto-retry every 15s on 429', async () => {
    vi.useFakeTimers();
    const onRetry = vi.fn();

    render(
      createElement(NetworkErrorPanel, {
        error: 'Request failed with status code 429',
        onRetry,
        variant: 'centered',
      })
    );

    expect(screen.getByText('Rate Limit Reached')).toBeInTheDocument();
    await vi.advanceTimersByTimeAsync(45_000);
    expect(onRetry).not.toHaveBeenCalled();
  });

  it('still auto-retries transient waking-up network errors', async () => {
    vi.useFakeTimers();
    const onRetry = vi.fn();

    render(
      createElement(NetworkErrorPanel, {
        error: 'Network Error',
        onRetry,
        variant: 'centered',
      })
    );

    expect(screen.getByText('Server is Waking Up')).toBeInTheDocument();
    await vi.advanceTimersByTimeAsync(15_000);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
