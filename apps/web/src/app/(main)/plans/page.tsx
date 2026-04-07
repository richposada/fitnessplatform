'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CalendarGrid, CalendarDayEntry } from '@fitnessplatform/ui';
import { apiFetch } from '@/lib/api';
import { useAuthContext } from '@/lib/auth-context';

interface Plan {
  id: string;
  name: string;
  description: string;
  sport_type: string;
  fitness_level: string;
  goal: string;
  duration_weeks: number;
  weekly_hours_avg: number;
}

interface Subscription {
  id: string;
  plan_id: string;
  start_date: string;
  status: string;
  completion_pct: number;
}

const SPORT_LABELS: Record<string, string> = {
  run: 'Running',
  cycle: 'Cycling',
  swim: 'Swimming',
  triathlon: 'Triathlon',
  strength: 'Strength',
  multi: 'Multi-Sport',
};
const LEVEL_COLORS: Record<string, string> = {
  beginner: 'bg-green-100 text-green-800',
  intermediate: 'bg-yellow-100 text-yellow-800',
  advanced: 'bg-red-100 text-red-800',
};

export default function PlansPage() {
  const { accessToken } = useAuthContext();

  const [plans, setPlans] = useState<Plan[]>([]);
  const [subs, setSubs] = useState<Subscription[]>([]);
  const [calendar, setCalendar] = useState<CalendarDayEntry[]>([]);
  const [selectedSub, setSelectedSub] = useState<Subscription | null>(null);
  const [sportFilter, setSportFilter] = useState<string>('');
  const [levelFilter, setLevelFilter] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [subscribing, setSubscribing] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (sportFilter) params.set('sport_type', sportFilter);
      if (levelFilter) params.set('fitness_level', levelFilter);

      const [plansData, subsData] = await Promise.all([
        apiFetch<Plan[]>(`/plans?${params}`, { token: accessToken }),
        apiFetch<Subscription[]>('/subscriptions/active', { token: accessToken }),
      ]);
      setPlans(plansData);
      setSubs(subsData);

      // Load calendar for first active subscription
      if (subsData.length > 0 && !selectedSub) {
        setSelectedSub(subsData[0]);
        const cal = await apiFetch<CalendarDayEntry[]>(`/subscriptions/${subsData[0].id}/calendar`, { token: accessToken });
        setCalendar(cal);
      }
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load plans');
    } finally {
      setLoading(false);
    }
  }, [accessToken, sportFilter, levelFilter, selectedSub]);

  useEffect(() => { load(); }, [sportFilter, levelFilter, accessToken]);

  const subscribe = async (planId: string) => {
    if (!accessToken) return;
    setSubscribing(planId);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const sub = await apiFetch<Subscription>('/subscriptions', {
        method: 'POST',
        token: accessToken,
        body: JSON.stringify({ plan_id: planId, start_date: today }),
      });
      setSubs((prev) => [...prev, sub]);
    } catch (e: any) {
      setError(e?.message ?? 'Subscribe failed');
    } finally {
      setSubscribing(null);
    }
  };

  const loadCalendar = async (sub: Subscription) => {
    if (!accessToken) return;
    setSelectedSub(sub);
    const cal = await apiFetch<CalendarDayEntry[]>(`/subscriptions/${sub.id}/calendar`, { token: accessToken });
    setCalendar(cal);
  };

  const today = new Date().toISOString().slice(0, 10);
  const weekEnd = (() => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + 6);
    return d.toISOString().slice(0, 10);
  })();

  const subscribedPlanIds = new Set(subs.map((s) => s.plan_id));

  if (loading && plans.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-indigo-500" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">Training Plans</h1>

      {error && <div className="mb-4 text-sm text-red-600">{error}</div>}

      {/* Active Subscription Calendar */}
      {subs.length > 0 && (
        <section className="mb-10">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xl font-semibold text-gray-800">Your Training Calendar</h2>
            {subs.length > 1 && (
              <select
                className="text-sm border border-gray-300 rounded px-2 py-1"
                value={selectedSub?.id ?? ''}
                onChange={(e) => {
                  const sub = subs.find((s) => s.id === e.target.value);
                  if (sub) loadCalendar(sub);
                }}
              >
                {subs.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.plan_id} ({s.completion_pct}% done)
                  </option>
                ))}
              </select>
            )}
          </div>
          {selectedSub && (
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <CalendarGrid
                entries={calendar}
                highlightFrom={today}
                highlightTo={weekEnd}
              />
            </div>
          )}
        </section>
      )}

      {/* Plan Library */}
      <section>
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <h2 className="text-xl font-semibold text-gray-800 mr-auto">Plan Library</h2>
          <select
            className="text-sm border border-gray-300 rounded px-2 py-1"
            value={sportFilter}
            onChange={(e) => setSportFilter(e.target.value)}
          >
            <option value="">All Sports</option>
            {Object.entries(SPORT_LABELS).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
          <select
            className="text-sm border border-gray-300 rounded px-2 py-1"
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
          >
            <option value="">All Levels</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </div>

        {plans.length === 0 ? (
          <p className="text-gray-500 text-sm">No plans match your filters.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {plans.map((plan) => (
              <div key={plan.id} className="bg-white rounded-xl border border-gray-200 p-5 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-gray-900 text-base leading-tight">{plan.name}</h3>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium whitespace-nowrap ${LEVEL_COLORS[plan.fitness_level] ?? 'bg-gray-100 text-gray-600'}`}>
                    {plan.fitness_level}
                  </span>
                </div>
                <p className="text-sm text-gray-500 line-clamp-2">{plan.description}</p>
                <div className="flex flex-wrap gap-2 text-xs text-gray-500">
                  <span className="bg-gray-100 rounded px-2 py-0.5">{SPORT_LABELS[plan.sport_type] ?? plan.sport_type}</span>
                  <span className="bg-gray-100 rounded px-2 py-0.5">{plan.duration_weeks} weeks</span>
                  <span className="bg-gray-100 rounded px-2 py-0.5">{plan.weekly_hours_avg}h/wk avg</span>
                </div>
                <p className="text-xs text-indigo-600 font-medium">Goal: {plan.goal}</p>
                {subscribedPlanIds.has(plan.id) ? (
                  <button
                    disabled
                    className="mt-auto py-2 rounded-lg text-sm font-medium bg-green-50 text-green-700 border border-green-200 cursor-default"
                  >
                    ✓ Subscribed
                  </button>
                ) : (
                  <button
                    onClick={() => subscribe(plan.id)}
                    disabled={subscribing === plan.id}
                    className="mt-auto py-2 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                  >
                    {subscribing === plan.id ? 'Starting…' : 'Start Plan'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
