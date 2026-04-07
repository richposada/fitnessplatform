'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { useAuthContext } from '@/lib/auth-context';

interface TrendPoint {
  date: string;
  avg: number;
  sum: number;
  max: number;
  min: number;
  count: number;
}

interface TrendsResponse {
  category: string;
  period: string;
  data: TrendPoint[];
}

interface PmcDay {
  date: string;
  dailyTss: number;
  ctl: number;
  atl: number;
  tsb: number;
}

interface PmcResponse {
  ctl: number;
  atl: number;
  tsb: number;
  dailyTssHistory: PmcDay[];
}

const CATEGORIES = [
  { value: 'step_count', label: 'Steps' },
  { value: 'heart_rate', label: 'Heart Rate' },
  { value: 'resting_heart_rate', label: 'Resting HR' },
  { value: 'active_calories', label: 'Active Calories' },
  { value: 'sleep_duration', label: 'Sleep' },
];

const PERIODS = [
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
];

function MiniLineChart({ data, color }: { data: { x: number; y: number }[]; color: string }) {
  if (data.length < 2) return <div className="h-16 text-xs text-gray-400 flex items-center">Not enough data</div>;
  const maxY = Math.max(...data.map((d) => d.y));
  const minY = Math.min(...data.map((d) => d.y));
  const range = maxY - minY || 1;
  const W = 200;
  const H = 60;
  const path = data
    .map((d, i) => {
      const x = (i / (data.length - 1)) * W;
      const y = H - ((d.y - minY) / range) * H;
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-16">
      <path d={path} fill="none" stroke={color} strokeWidth="2" />
    </svg>
  );
}

function tsbColor(tsb: number): string {
  if (tsb > 10) return 'text-orange-600';
  if (tsb >= 5) return 'text-green-600';
  if (tsb >= -5) return 'text-blue-600';
  if (tsb >= -10) return 'text-yellow-600';
  return 'text-red-600';
}

function tsbLabel(tsb: number): string {
  if (tsb > 10) return 'Overreaching';
  if (tsb >= 5) return 'Peak Fitness';
  if (tsb >= -5) return 'Balanced';
  if (tsb >= -10) return 'Fatigued';
  return 'Overtraining Risk';
}

export default function AnalyticsPage() {
  const { accessToken } = useAuthContext();
  const [advancedMode, setAdvancedMode] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('step_count');
  const [selectedPeriod, setSelectedPeriod] = useState<string>('30d');
  const [trends, setTrends] = useState<TrendsResponse | null>(null);
  const [pmc, setPmc] = useState<PmcResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const [trendsData, pmcData] = await Promise.all([
        apiFetch<TrendsResponse>(
          `/analytics/trends?category=${selectedCategory}&period=${selectedPeriod}`,
          { token: accessToken },
        ),
        apiFetch<PmcResponse>('/analytics/pmc?days=90', { token: accessToken }),
      ]);
      setTrends(trendsData);
      setPmc(pmcData);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  }, [accessToken, selectedCategory, selectedPeriod]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 sm:px-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Analytics</h1>
        <button
          onClick={() => setAdvancedMode((v) => !v)}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
            advancedMode
              ? 'bg-indigo-600 text-white'
              : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
          }`}
        >
          {advancedMode ? 'Advanced Mode' : 'Beginner Mode'}
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 border border-red-100 p-4 text-sm text-red-600">
          {error}
        </div>
      )}

      {/* Metric trend selector */}
      <section className="mb-8">
        <div className="flex flex-wrap gap-2 mb-4">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.value}
              onClick={() => setSelectedCategory(cat.value)}
              className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                selectedCategory === cat.value
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="flex gap-2 mb-4">
          {PERIODS.map((p) => (
            <button
              key={p.value}
              onClick={() => setSelectedPeriod(p.value)}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                selectedPeriod === p.value
                  ? 'bg-gray-800 text-white'
                  : 'bg-white border border-gray-200 text-gray-500 hover:bg-gray-50'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="rounded-xl bg-white border border-gray-200 p-5 shadow-sm">
          <h2 className="text-base font-semibold text-gray-800 mb-4">
            {CATEGORIES.find((c) => c.value === selectedCategory)?.label} — {selectedPeriod}
          </h2>
          {loading ? (
            <div className="h-40 flex items-center justify-center text-gray-400">Loading…</div>
          ) : trends && trends.data.length > 0 ? (
            <MiniLineChart
              data={trends.data.map((d, i) => ({ x: i, y: d.sum > 0 && selectedCategory === 'step_count' ? d.sum : d.avg }))}
              color="#4F46E5"
            />
          ) : (
            <div className="h-40 flex items-center justify-center text-sm text-gray-400">
              No data for this period
            </div>
          )}
        </div>
      </section>

      {/* Advanced: CTL / ATL / TSB PMC */}
      {advancedMode && (
        <section>
          <h2 className="text-lg font-semibold text-gray-800 mb-4">
            Performance Management Chart
          </h2>

          {/* Summary cards */}
          <div className="grid grid-cols-3 gap-4 mb-6">
            {[
              { label: 'CTL (Fitness)', value: pmc?.ctl.toFixed(1) ?? '--', color: '#4F46E5', desc: '42-day load' },
              { label: 'ATL (Fatigue)', value: pmc?.atl.toFixed(1) ?? '--', color: '#EF4444', desc: '7-day load' },
              { label: 'TSB (Form)', value: pmc?.tsb.toFixed(1) ?? '--', color: '#10B981', desc: 'Yesterday CTL−ATL' },
            ].map((item) => (
              <div key={item.label} className="rounded-xl bg-white border border-gray-200 p-4 shadow-sm text-center">
                <p className="text-xs text-gray-500 mb-1">{item.label}</p>
                <p className="text-2xl font-bold" style={{ color: item.color }}>
                  {item.value}
                </p>
                <p className="text-xs text-gray-400 mt-1">{item.desc}</p>
              </div>
            ))}
          </div>

          {/* TSB status */}
          {pmc && (
            <div className="rounded-xl bg-white border border-gray-200 p-4 shadow-sm mb-6">
              <p className="text-sm text-gray-500">
                Current Form:{' '}
                <span className={`font-semibold ${tsbColor(pmc.tsb)}`}>{tsbLabel(pmc.tsb)}</span>
                {' '}(TSB = {pmc.tsb.toFixed(1)})
              </p>
            </div>
          )}

          {/* CTL/ATL/TSB chart */}
          {pmc && pmc.dailyTssHistory.length > 0 && (
            <div className="rounded-xl bg-white border border-gray-200 p-5 shadow-sm">
              <h3 className="text-sm font-medium text-gray-700 mb-3">CTL / ATL — Last 90 days</h3>
              <MiniLineChart
                data={pmc.dailyTssHistory.map((d, i) => ({ x: i, y: d.ctl }))}
                color="#4F46E5"
              />
            </div>
          )}
        </section>
      )}
    </main>
  );
}
