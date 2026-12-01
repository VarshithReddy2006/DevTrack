import React, { useState } from 'react';
import { CompetencyScoreCard, type CompetencyDimension } from './CompetencyScoreCard';

export type { CompetencyDimension } from './CompetencyScoreCard';

export const DEFAULT_DIMENSIONS: Array<Pick<CompetencyDimension, 'key' | 'label'>> = [
  { key: 'dsa', label: 'Algorithms & Data Structures' },
  { key: 'systemDesign', label: 'System Design & Scalability' },
  { key: 'codeQuality', label: 'Production Code Quality' },
  { key: 'mockInterview', label: 'Mock Interview Performance' },
  { key: 'communication', label: 'Communication & Leadership' },
];

interface Props {
  dimensions: CompetencyDimension[];
  targetLabel?: string;
  selectedAxisKey?: string | null;
  onSelectAxis?: (key: string | null) => void;
  size?: number;
  className?: string;
}

const RINGS = [20, 40, 60, 80, 100];
const clamp = (n: number) => (Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0);

/** Point for axis `index` of `count`, at `value` (0-100). Axis 0 points straight up. */
export function polarPoint(
  index: number,
  count: number,
  value: number,
  radius: number,
  center: number,
): { x: number; y: number } {
  const angle = -Math.PI / 2 + (2 * Math.PI * index) / count;
  const r = (clamp(value) / 100) * radius;
  return {
    x: Math.round((center + r * Math.cos(angle)) * 100) / 100,
    y: Math.round((center + r * Math.sin(angle)) * 100) / 100,
  };
}

export function polygonPoints(values: number[], radius: number, center: number): string {
  return values
    .map((v, i) => {
      const p = polarPoint(i, values.length, v, radius, center);
      return `${p.x},${p.y}`;
    })
    .join(' ');
}

export const ReadinessSpiderChart: React.FC<Props> = ({
  dimensions,
  targetLabel = 'Target benchmark',
  selectedAxisKey = null,
  onSelectAxis,
  size = 360,
  className = '',
}) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const count = dimensions.length;
  const center = size / 2;
  const radius = size / 2 - 80;

  if (count < 3) {
    return (
      <p className={`text-sm text-slate-400 ${className}`}>
        At least three competency dimensions are needed to draw the chart.
      </p>
    );
  }

  const toggleAxis = (key: string) => {
    if (!onSelectAxis) return;
    onSelectAxis(selectedAxisKey === key ? null : key);
  };

  const scores = dimensions.map((d) => clamp(d.score));
  const targets = dimensions.map((d) => clamp(d.target));
  const summary = dimensions
    .map((d) => `${d.label} ${d.unavailable ? 'Unknown' : Math.round(clamp(d.score)) + ' of 100'}, target ${Math.round(clamp(d.target))}`)
    .join('; ');

  return (
    <figure className={`relative ${className}`}>
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="h-auto w-full max-w-md text-slate-600 dark:text-slate-300"
        role="img"
        aria-labelledby="spider-title spider-desc"
      >
        <title id="spider-title">Readiness competency radar chart</title>
        <desc id="spider-desc">{summary}</desc>

        {RINGS.map((ring) => (
          <polygon
            key={ring}
            data-testid="spider-ring"
            points={polygonPoints(Array(count).fill(ring), radius, center)}
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.15}
          />
        ))}

        {dimensions.map((d, i) => {
          const end = polarPoint(i, count, 100, radius, center);
          const label = polarPoint(i, count, 100, radius + 22, center);
          const isHighlighted = selectedAxisKey === d.key || hoveredIndex === i;
          return (
            <g
              key={d.key}
              className={isHighlighted ? 'text-indigo-600 dark:text-indigo-300' : 'text-slate-600 dark:text-slate-300'}
            >
              <line
                x1={center}
                y1={center}
                x2={end.x}
                y2={end.y}
                stroke="currentColor"
                strokeOpacity={isHighlighted ? 0.55 : 0.18}
                strokeWidth={isHighlighted ? 1.5 : 1}
              />
              <text
                data-testid={`spider-label-${d.key}`}
                x={label.x}
                y={label.y}
                fontSize={10}
                fontWeight={isHighlighted ? 700 : 500}
                textAnchor={label.x < center - 4 ? 'end' : label.x > center + 4 ? 'start' : 'middle'}
                dominantBaseline="middle"
                fill="currentColor"
                className={onSelectAxis ? 'cursor-pointer select-none' : undefined}
                onMouseEnter={() => setHoveredIndex(i)}
                onMouseLeave={() => setHoveredIndex(null)}
                onClick={() => toggleAxis(d.key)}
                aria-hidden="true"
              >
                {d.label}
              </text>
            </g>
          );
        })}

        <polygon
          data-testid="spider-target"
          points={polygonPoints(targets, radius, center)}
          fill="none"
          stroke="#94a3b8"
          strokeWidth={1.5}
          strokeDasharray="5 4"
        />
        <polygon
          data-testid="spider-candidate"
          points={polygonPoints(scores, radius, center)}
          fill="rgb(99 102 241 / 0.2)"
          stroke="rgb(99 102 241)"
          strokeWidth={2}
        />

        {dimensions.map((d, i) => {
          const p = polarPoint(i, count, d.score, radius, center);
          const isSelected = selectedAxisKey === d.key;
          const isActive = hoveredIndex === i || isSelected;
          return (
            <g key={d.key}>
              {isSelected && (
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={10}
                  fill="rgb(99 102 241 / 0.15)"
                  stroke="rgb(79 70 229)"
                  strokeWidth={1.5}
                />
              )}
              <circle
                data-testid="spider-point"
                cx={p.x}
                cy={p.y}
                r={isActive ? 6 : 4}
                className={`cursor-pointer focus:outline-none ${isSelected ? 'fill-indigo-700 dark:fill-indigo-300' : 'fill-indigo-500 dark:fill-indigo-400'}`}
                tabIndex={0}
                aria-label={`${d.label}: ${d.unavailable ? 'Unknown' : Math.round(clamp(d.score)) + ' of 100'}`}
                onMouseEnter={() => setHoveredIndex(i)}
                onMouseLeave={() => setHoveredIndex(null)}
                onFocus={() => setHoveredIndex(i)}
                onBlur={() => setHoveredIndex(null)}
                onClick={() => toggleAxis(d.key)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    toggleAxis(d.key);
                  }
                }}
              />
            </g>
          );
        })}
      </svg>

      {hoveredIndex !== null && (
        <CompetencyScoreCard dimension={dimensions[hoveredIndex]} className="absolute left-2 top-2" />
      )}

      <figcaption className="mt-2 flex flex-wrap gap-4 text-xs text-slate-600 dark:text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-indigo-500 dark:bg-indigo-400" aria-hidden="true" />
          <span>Candidate</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 border-t-2 border-dashed border-slate-400" aria-hidden="true" />
          <span>{targetLabel} (dashed)</span>
        </span>
      </figcaption>

      <table className="sr-only">
        <caption>Readiness competency scores against {targetLabel}</caption>
        <thead>
          <tr>
            <th scope="col">Dimension</th>
            <th scope="col">Score</th>
            <th scope="col">Target</th>
            <th scope="col">Percentile</th>
            <th scope="col">Key gap</th>
          </tr>
        </thead>
        <tbody>
          {dimensions.map((d) => (
            <tr key={d.key}>
              <th scope="row">{d.label}</th>
              <td>{d.unavailable ? 'Unknown' : Math.round(clamp(d.score))}</td>
              <td>{Math.round(clamp(d.target))}</td>
              <td>{d.percentile !== undefined ? Math.round(d.percentile) : 'n/a'}</td>
              <td>{d.gap ?? 'n/a'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
};

export default ReadinessSpiderChart;
