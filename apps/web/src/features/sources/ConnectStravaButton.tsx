'use client';

import { useState } from 'react';
import { apiFetch } from '@/lib/api';

interface ConnectStravaButtonProps {
  token: string;
}

export function ConnectStravaButton({ token }: ConnectStravaButtonProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConnect = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<{ auth_url: string }>('/sources/strava/connect', {
        method: 'POST',
        token,
      });
      window.location.href = data.auth_url;
    } catch (err: any) {
      setError(err?.message ?? 'Failed to initiate Strava connection');
      setLoading(false);
    }
  };

  return (
    <div>
      <button
        onClick={handleConnect}
        disabled={loading}
        className="inline-flex items-center gap-2 rounded-lg bg-[#FC4C02] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#e04402] disabled:opacity-60 transition-colors"
      >
        {loading ? (
          <>
            <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8v4l3-3-3-3v4a8 8 0 100 16v-4l-3 3 3 3v-4a8 8 0 01-8-8z"
              />
            </svg>
            Connecting…
          </>
        ) : (
          'Connect Strava'
        )}
      </button>
      {error && <p className="mt-2 text-xs text-red-500">{error}</p>}
    </div>
  );
}
