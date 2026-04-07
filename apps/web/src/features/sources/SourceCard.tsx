'use client';

import { useState } from 'react';
import { apiFetch } from '@/lib/api';

interface ConnectedSource {
  id: string;
  provider: string;
  status: string;
  last_synced_at: string | null;
  is_primary_activities: boolean;
  is_primary_metrics: boolean;
}

const STATUS_COLORS: Record<string, string> = {
  idle: '#10B981',
  syncing: '#F59E0B',
  error: '#EF4444',
  awaiting_auth: '#9CA3AF',
};

const STATUS_LABELS: Record<string, string> = {
  idle: 'Connected',
  syncing: 'Syncing',
  error: 'Error',
  awaiting_auth: 'Reconnect required',
};

interface SourceCardProps {
  source: ConnectedSource;
  token: string;
  onDeleted: (id: string) => void;
  onSynced: () => void;
}

export function SourceCard({ source, token, onDeleted, onSynced }: SourceCardProps) {
  const [syncing, setSyncing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSync = async () => {
    setSyncing(true);
    setError(null);
    try {
      await apiFetch(`/sources/${source.id}/sync`, { method: 'POST', token });
      onSynced();
    } catch (err: any) {
      setError(err?.message ?? 'Sync failed');
    } finally {
      setSyncing(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm('Remove this source? Your existing data will be kept.')) return;
    setDeleting(true);
    try {
      await apiFetch(`/sources/${source.id}`, { method: 'DELETE', token });
      onDeleted(source.id);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to remove');
      setDeleting(false);
    }
  };

  const lastSync = source.last_synced_at
    ? new Date(source.last_synced_at).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Never';

  const label = source.provider.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <div className="rounded-xl bg-white border border-gray-200 p-5 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <span className="font-semibold text-gray-900 text-base">{label}</span>
        <span
          className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full"
          style={{
            backgroundColor: (STATUS_COLORS[source.status] ?? '#9CA3AF') + '22',
            color: STATUS_COLORS[source.status] ?? '#9CA3AF',
          }}
        >
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{ backgroundColor: STATUS_COLORS[source.status] ?? '#9CA3AF' }}
          />
          {STATUS_LABELS[source.status] ?? source.status}
        </span>
      </div>

      <p className="text-xs text-gray-500 mb-2">Last sync: {lastSync}</p>

      <div className="flex flex-wrap gap-1 mb-4">
        {source.is_primary_activities && (
          <span className="text-xs bg-green-50 text-green-700 px-2 py-0.5 rounded-full border border-green-100">
            Primary activities
          </span>
        )}
        {source.is_primary_metrics && (
          <span className="text-xs bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full border border-blue-100">
            Primary metrics
          </span>
        )}
      </div>

      {error && <p className="text-xs text-red-500 mb-3">{error}</p>}

      <div className="flex gap-2">
        <button
          onClick={handleSync}
          disabled={syncing || source.status === 'syncing'}
          className="flex-1 py-2 px-3 rounded-lg border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 transition-colors"
        >
          {syncing ? 'Syncing…' : 'Sync now'}
        </button>
        <button
          onClick={handleDelete}
          disabled={deleting}
          className="py-2 px-3 rounded-lg border border-red-100 text-sm font-medium text-red-500 hover:bg-red-50 disabled:opacity-50 transition-colors"
        >
          {deleting ? '…' : 'Remove'}
        </button>
      </div>
    </div>
  );
}
