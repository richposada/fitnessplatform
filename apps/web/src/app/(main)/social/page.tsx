'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuthContext } from '../../../contexts/auth-context';
import { apiFetch } from '../../../lib/api';
import { useFeedSocket } from '../../../lib/use-feed-socket';

interface FeedPost {
  id: string;
  user_id: string;
  activity_id: string | null;
  content: string | null;
  is_public: boolean;
  created_at: string;
}

interface LeaderboardEntry {
  user_id: string;
  value: number;
}

interface FollowRel {
  id: string;
  follower_id: string;
  followee_id: string;
  status: string;
}

type Tab = 'feed' | 'leaderboard' | 'following';

export default function SocialPage() {
  const { token } = useAuthContext();
  const [tab, setTab] = useState<Tab>('feed');
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [following, setFollowing] = useState<FollowRel[]>([]);
  const [searchId, setSearchId] = useState('');
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [newCaption, setNewCaption] = useState('');
  const isFirstMount = useRef(true);

  const loadFeed = useCallback(
    async (cursor?: string) => {
      if (!token) return;
      setLoading(true);
      try {
        const params = new URLSearchParams({ limit: '20' });
        if (cursor) params.set('cursor', cursor);
        const data = await apiFetch<{ posts: FeedPost[]; nextCursor: string | null }>(
          `/social/feed?${params}`,
          { token },
        );
        setPosts((prev) => (cursor ? [...prev, ...data.posts] : data.posts));
        setNextCursor(data.nextCursor);
      } finally {
        setLoading(false);
      }
    },
    [token],
  );

  const loadLeaderboard = useCallback(async () => {
    if (!token) return;
    const data = await apiFetch<LeaderboardEntry[]>('/social/leaderboard?metric=duration&period=week', { token });
    setLeaderboard(data);
  }, [token]);

  const loadFollowing = useCallback(async () => {
    if (!token) return;
    // Use a placeholder UUID — in prod, get the current user's ID from context
    const data = await apiFetch<FollowRel[]>('/follow/me/following', { token }).catch(() => []);
    setFollowing(data);
  }, [token]);

  useEffect(() => {
    if (!isFirstMount.current) return;
    isFirstMount.current = false;
    loadFeed();
    loadLeaderboard();
  }, [loadFeed, loadLeaderboard]);

  // Real-time feed updates via WebSocket
  useFeedSocket(token ?? null, () => {
    loadFeed();
  });

  const handleFollow = async () => {
    if (!searchId.trim() || !token) return;
    await apiFetch(`/follow/${searchId.trim()}`, { method: 'POST', token });
    setSearchId('');
    loadFollowing();
  };

  const handleCreatePost = async () => {
    if (!newCaption.trim() || !token) return;
    await apiFetch('/social/posts', {
      method: 'POST',
      token,
      body: JSON.stringify({ caption: newCaption.trim() }),
    });
    setNewCaption('');
    loadFeed();
  };

  const handleReact = async (postId: string, emoji: string) => {
    if (!token) return;
    await apiFetch(`/social/posts/${postId}/reactions`, {
      method: 'POST',
      token,
      body: JSON.stringify({ emoji_code: emoji }),
    });
  };

  return (
    <main className="max-w-2xl mx-auto py-8 px-4">
      <h1 className="text-2xl font-bold mb-6">Social</h1>

      {/* Tabs */}
      <div className="flex gap-4 mb-6">
        {(['feed', 'leaderboard', 'following'] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded capitalize ${tab === t ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700'}`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'feed' && (
        <section>
          {/* New post */}
          <div className="flex gap-2 mb-6">
            <input
              className="flex-1 border rounded px-3 py-2 text-sm"
              placeholder="Share something..."
              value={newCaption}
              onChange={(e) => setNewCaption(e.target.value)}
            />
            <button
              onClick={handleCreatePost}
              className="bg-blue-600 text-white px-4 py-2 rounded text-sm"
            >
              Post
            </button>
          </div>

          {/* Feed posts */}
          {posts.map((post) => (
            <div key={post.id} className="border rounded p-4 mb-3">
              <p className="text-xs text-gray-400 mb-1">{new Date(post.created_at).toLocaleString()}</p>
              {post.content && <p className="text-sm mb-2">{post.content}</p>}
              <div className="flex gap-2 mt-2">
                {['👍', '🔥', '💪'].map((emoji) => (
                  <button
                    key={emoji}
                    className="text-lg hover:scale-110 transition-transform"
                    onClick={() => handleReact(post.id, emoji)}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          ))}

          {nextCursor && (
            <button
              className="w-full py-2 text-sm text-blue-600 border border-blue-300 rounded"
              onClick={() => loadFeed(nextCursor)}
              disabled={loading}
            >
              {loading ? 'Loading...' : 'Load more'}
            </button>
          )}
        </section>
      )}

      {tab === 'leaderboard' && (
        <section>
          <h2 className="font-semibold mb-4">Weekly Activity Leaderboard</h2>
          <ol className="space-y-2">
            {leaderboard.map((entry, idx) => (
              <li key={entry.user_id} className="flex justify-between border rounded px-4 py-2">
                <span className="font-medium">#{idx + 1} {entry.user_id.slice(0, 8)}…</span>
                <span className="text-gray-600">{Math.round(entry.value / 60)} min</span>
              </li>
            ))}
            {leaderboard.length === 0 && (
              <p className="text-gray-400 text-sm">No activity data yet this week.</p>
            )}
          </ol>
        </section>
      )}

      {tab === 'following' && (
        <section>
          <div className="flex gap-2 mb-4">
            <input
              className="flex-1 border rounded px-3 py-2 text-sm"
              placeholder="User ID to follow..."
              value={searchId}
              onChange={(e) => setSearchId(e.target.value)}
            />
            <button
              onClick={handleFollow}
              className="bg-green-600 text-white px-4 py-2 rounded text-sm"
            >
              Follow
            </button>
          </div>
          <ul className="space-y-2">
            {following.map((rel) => (
              <li key={rel.id} className="border rounded px-4 py-2 text-sm">
                {rel.followee_id} — <span className="text-gray-400">{rel.status}</span>
              </li>
            ))}
            {following.length === 0 && (
              <p className="text-gray-400 text-sm">Not following anyone yet.</p>
            )}
          </ul>
        </section>
      )}
    </main>
  );
}
