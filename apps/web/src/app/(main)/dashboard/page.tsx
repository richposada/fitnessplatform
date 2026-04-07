import { cookies } from 'next/headers';
import { apiFetch } from '@/lib/api';

interface MetricSummary {
  steps: number | null;
  calories: number | null;
  resting_hr: number | null;
  sleep_minutes: number | null;
  weekly_active_minutes: number | null;
}

interface ConnectedSource {
  id: string;
  provider: string;
  status: string;
  last_synced_at: string | null;
  is_primary_activities: boolean;
  is_primary_metrics: boolean;
}

function MetricCard({
  label,
  value,
  unit,
  accent,
}: {
  label: string;
  value: string;
  unit: string;
  accent: string;
}) {
  return (
    <div
      className="rounded-xl bg-white p-5 shadow-sm border-l-4"
      style={{ borderLeftColor: accent }}
    >
      <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">{label}</p>
      <div className="flex items-baseline gap-1">
        <span className="text-3xl font-bold text-gray-900">{value}</span>
        {unit && <span className="text-sm text-gray-500">{unit}</span>}
      </div>
    </div>
  );
}

function formatSleep(minutes: number | null): string {
  if (minutes === null) return '--';
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return `${h}h ${m}m`;
}

export default async function DashboardPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get('access_token')?.value;

  let summary: MetricSummary | null = null;
  let sources: ConnectedSource[] = [];

  if (token) {
    try {
      [summary, sources] = await Promise.all([
        apiFetch<MetricSummary>('/metrics/summary/today', { token }),
        apiFetch<ConnectedSource[]>('/sources', { token }),
      ]);
    } catch {
      // render with empty state on error
    }
  }

  const hasSources = sources.length > 0;

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 sm:px-8">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">Today</h1>

      {!hasSources && (
        <div className="mb-6 rounded-xl bg-indigo-50 border border-indigo-100 p-5">
          <p className="text-sm text-indigo-700 mb-3">
            Connect a data source to start seeing your health metrics.
          </p>
          <a
            href="/dashboard/sources"
            className="inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
          >
            Connect sources
          </a>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
        <MetricCard
          label="Steps"
          value={summary?.steps != null ? summary.steps.toLocaleString() : '--'}
          unit="steps"
          accent="#10B981"
        />
        <MetricCard
          label="Active Calories"
          value={summary?.calories != null ? Math.round(summary.calories).toLocaleString() : '--'}
          unit="kcal"
          accent="#F59E0B"
        />
        <MetricCard
          label="Resting Heart Rate"
          value={summary?.resting_hr != null ? Math.round(summary.resting_hr).toString() : '--'}
          unit="bpm"
          accent="#EF4444"
        />
        <MetricCard
          label="Sleep"
          value={formatSleep(summary?.sleep_minutes ?? null)}
          unit=""
          accent="#6366F1"
        />
        <MetricCard
          label="Weekly Active Minutes"
          value={
            summary?.weekly_active_minutes != null
              ? Math.round(summary.weekly_active_minutes).toString()
              : '--'
          }
          unit="min"
          accent="#0EA5E9"
        />
      </div>

      {hasSources && (
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold text-gray-800">Connected Sources</h2>
            <a
              href="/dashboard/sources"
              className="text-sm text-indigo-600 hover:underline font-medium"
            >
              Manage sources →
            </a>
          </div>
          <div className="flex flex-wrap gap-2">
            {sources.map((s) => (
              <span
                key={s.id}
                className="inline-flex items-center gap-1.5 rounded-full bg-white border border-gray-200 px-3 py-1 text-sm text-gray-700 shadow-sm"
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{
                    backgroundColor:
                      s.status === 'idle'
                        ? '#10B981'
                        : s.status === 'syncing'
                          ? '#F59E0B'
                          : s.status === 'error'
                            ? '#EF4444'
                            : '#9CA3AF',
                  }}
                />
                {s.provider.replace('_', ' ')}
              </span>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
