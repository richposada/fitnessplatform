'use client';

import React from 'react';

export interface TrendDataPoint {
  date: string;
  value: number;
  /** Optional secondary value (e.g. ATL when charting CTL) */
  value2?: number;
  /** Optional third value (e.g. TSB) */
  value3?: number;
}

export interface TrendChartProps {
  data: TrendDataPoint[];
  /** Primary line label */
  label?: string;
  label2?: string;
  label3?: string;
  color?: string;
  color2?: string;
  color3?: string;
  /** Chart height in pixels (default 240) */
  height?: number;
  /** Unit string appended to tooltip values */
  unit?: string;
  /** Whether to show a zero-line reference */
  showZeroLine?: boolean;
}

/**
 * Shared TrendChart component (web + SSR safe).
 * Uses a lightweight inline SVG line chart to avoid recharts/victory bundling
 * in the shared package. The consuming app may overlay its own charting library.
 *
 * For the web app this renders a accessible SVG with ARIA labels.
 * React Native consumers should import the mobile-specific TrendChartNative instead.
 */
export function TrendChart({
  data,
  label = 'Value',
  label2,
  label3,
  color = '#4F46E5',
  color2 = '#10B981',
  color3 = '#F59E0B',
  height = 240,
  unit = '',
  showZeroLine = false,
}: TrendChartProps) {
  if (data.length === 0) {
    return (
      <div
        style={{ height }}
        className="flex items-center justify-center text-sm text-gray-400 border border-dashed border-gray-200 rounded-xl"
        role="img"
        aria-label="No data available"
      >
        No data available
      </div>
    );
  }

  const PADDING = { top: 16, right: 16, bottom: 32, left: 48 };
  const WIDTH = 600;
  const innerW = WIDTH - PADDING.left - PADDING.right;
  const innerH = height - PADDING.top - PADDING.bottom;

  const allValues = data.flatMap((d) => [
    d.value,
    d.value2 ?? d.value,
    d.value3 ?? d.value,
  ]);
  const minV = Math.min(...allValues);
  const maxV = Math.max(...allValues);
  const range = maxV - minV || 1;

  const xScale = (i: number) => PADDING.left + (i / (data.length - 1)) * innerW;
  const yScale = (v: number) => PADDING.top + innerH - ((v - minV) / range) * innerH;

  const toPath = (key: 'value' | 'value2' | 'value3') =>
    data
      .map((d, i) => {
        const v = d[key] ?? d.value;
        return `${i === 0 ? 'M' : 'L'} ${xScale(i).toFixed(1)} ${yScale(v).toFixed(1)}`;
      })
      .join(' ');

  // X-axis labels: show first, middle, last
  const xLabels = [0, Math.floor(data.length / 2), data.length - 1].filter(
    (v, i, a) => a.indexOf(v) === i,
  );

  return (
    <div className="w-full overflow-x-auto" style={{ height }}>
      <svg
        viewBox={`0 0 ${WIDTH} ${height}`}
        preserveAspectRatio="none"
        width="100%"
        height={height}
        role="img"
        aria-label={`${label} trend chart`}
      >
        {/* Grid lines */}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = PADDING.top + innerH * (1 - t);
          const v = minV + range * t;
          return (
            <g key={t}>
              <line
                x1={PADDING.left}
                x2={PADDING.left + innerW}
                y1={y}
                y2={y}
                stroke="#E5E7EB"
                strokeWidth="1"
              />
              <text x={PADDING.left - 4} y={y + 4} fontSize="10" textAnchor="end" fill="#9CA3AF">
                {v.toFixed(0)}
                {unit}
              </text>
            </g>
          );
        })}

        {/* Zero reference line */}
        {showZeroLine && minV < 0 && maxV > 0 && (
          <line
            x1={PADDING.left}
            x2={PADDING.left + innerW}
            y1={yScale(0)}
            y2={yScale(0)}
            stroke="#9CA3AF"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />
        )}

        {/* Data lines */}
        <path d={toPath('value')} fill="none" stroke={color} strokeWidth="2" />
        {label2 && (
          <path d={toPath('value2')} fill="none" stroke={color2} strokeWidth="2" strokeDasharray="6 3" />
        )}
        {label3 && (
          <path d={toPath('value3')} fill="none" stroke={color3} strokeWidth="2" strokeDasharray="2 4" />
        )}

        {/* X-axis labels */}
        {xLabels.map((i) => (
          <text
            key={i}
            x={xScale(i)}
            y={height - 6}
            fontSize="10"
            textAnchor="middle"
            fill="#6B7280"
          >
            {new Date(data[i]!.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
          </text>
        ))}
      </svg>

      {/* Legend */}
      {(label || label2 || label3) && (
        <div className="flex flex-wrap gap-4 justify-center mt-1">
          {[
            { l: label, c: color },
            ...(label2 ? [{ l: label2, c: color2 }] : []),
            ...(label3 ? [{ l: label3, c: color3 }] : []),
          ].map(({ l, c }) => (
            <div key={l} className="flex items-center gap-1.5 text-xs text-gray-500">
              <span className="w-4 h-0.5 rounded" style={{ backgroundColor: c, display: 'inline-block' }} />
              {l}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
