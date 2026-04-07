import { cookies } from 'next/headers';
import { apiFetch } from '@/lib/api';
import { SourceCard } from '@/features/sources/SourceCard';
import { ConnectStravaButton } from '@/features/sources/ConnectStravaButton';

interface ConnectedSource {
  id: string;
  provider: string;
  status: string;
  last_synced_at: string | null;
  is_primary_activities: boolean;
  is_primary_metrics: boolean;
}

export default async function SourcesPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get('access_token')?.value ?? '';

  let sources: ConnectedSource[] = [];

  if (token) {
    try {
      sources = await apiFetch<ConnectedSource[]>('/sources', { token });
    } catch {
      // render empty state
    }
  }

  const hasStrava = sources.some((s) => s.provider === 'strava');

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 sm:px-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Connected Sources</h1>
        <a href="/dashboard" className="text-sm text-indigo-600 hover:underline font-medium">
          ← Back to dashboard
        </a>
      </div>

      {sources.length === 0 && (
        <div className="rounded-xl bg-white border border-gray-200 p-8 text-center mb-6 shadow-sm">
          <p className="text-gray-500 mb-2 font-medium">No sources connected yet</p>
          <p className="text-sm text-gray-400">
            Connect Strava or import a FIT file to start syncing your fitness data.
          </p>
        </div>
      )}

      {sources.length > 0 && (
        <section className="mb-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {sources.map((source) => (
              <SourceCard
                key={source.id}
                source={source}
                token={token}
                onDeleted={() => {
                  // Revalidation handled client-side via router.refresh() inside SourceCard
                  // For server component: full page reload is acceptable
                }}
                onSynced={() => {}}
              />
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="text-lg font-semibold text-gray-800 mb-4">Add a source</h2>
        <div className="flex flex-wrap gap-3">
          {!hasStrava && <ConnectStravaButton token={token} />}

          <a
            href="/dashboard/sources/fit-import"
            className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-600 transition-colors"
          >
            Import FIT file
          </a>
        </div>
      </section>
    </main>
  );
}
