import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MarketBenchmarkingPanel } from '../components/MarketBenchmarkingPanel';
import type { ReadinessSnapshot } from '../../../services/readinessService';

const makeSnapshot = (relativeComparisons: any[]): ReadinessSnapshot =>
  ({
    rawMetrics: {
      benchmarks: {
        cohortSegments: [
          {
            cohortName: 'Backend Engineers',
            percentileRanking: 25,
            sampleSize: 120,
            confidenceLevel: 'high',
            relativeComparisons,
          },
        ],
      },
    },
  }) as unknown as ReadinessSnapshot;

describe('MarketBenchmarkingPanel', () => {
  it('positions cohortAverage marker absolutely and independent of userValue for 0-100 scores', () => {
    const data = makeSnapshot([
      {
        metricName: 'System Design',
        userValue: 80,
        cohortAverage: 60,
        status: 'above',
      },
    ]);

    const { container } = render(<MarketBenchmarkingPanel data={data} />);
    expect(screen.getByText('System Design')).toBeTruthy();

    const userBar = container.querySelector('.bg-indigo-500') as HTMLElement;
    const avgMarker = container.querySelector('.bg-slate-300') as HTMLElement;

    expect(userBar).toBeTruthy();
    expect(avgMarker).toBeTruthy();
    expect(userBar.style.width).toBe('80%');
    expect(avgMarker.className).toContain('absolute');
    expect(avgMarker.style.left).toBe('calc(60% - 2px)');
  });

  it('normalizes raw metrics > 100 and clamps negative values', () => {
    const data = makeSnapshot([
      {
        metricName: 'Total DSA Solves',
        userValue: 250,
        cohortAverage: 125,
        status: 'above',
      },
      {
        metricName: 'Invalid Negative',
        userValue: -10,
        cohortAverage: 50,
        status: 'below',
      },
    ]);

    const { container } = render(<MarketBenchmarkingPanel data={data} />);

    const userBars = container.querySelectorAll('.bg-indigo-500');
    const avgMarkers = container.querySelectorAll('.bg-slate-300');

    // First metric: scaleMax = 250 -> userPercent = 100%, avgPercent = 50%
    expect((userBars[0] as HTMLElement).style.width).toBe('100%');
    expect((avgMarkers[0] as HTMLElement).style.left).toBe('calc(50% - 2px)');

    // Second metric: negative userValue clamped to 0%, avg = 50%
    expect((userBars[1] as HTMLElement).style.width).toBe('0%');
    expect((avgMarkers[1] as HTMLElement).style.left).toBe('calc(50% - 2px)');
  });
});
