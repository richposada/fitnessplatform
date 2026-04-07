import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useAuthStore } from '../store/auth.store';

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000/api/v1';

interface FeedPost {
  id: string;
  user_id: string;
  content: string | null;
  created_at: string;
}

interface LeaderboardEntry {
  user_id: string;
  value: number;
}

type Tab = 'feed' | 'leaderboard' | 'following';

async function apiFetch<T>(path: string, token: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(options.headers as Record<string, string>),
    },
  });
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}

export default function SocialScreen() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [tab, setTab] = useState<Tab>('feed');
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [newCaption, setNewCaption] = useState('');
  const [searchId, setSearchId] = useState('');
  const initialized = useRef(false);

  const loadFeed = useCallback(
    async (cursor?: string) => {
      if (!accessToken) return;
      setLoading(true);
      try {
        const params = new URLSearchParams({ limit: '20' });
        if (cursor) params.set('cursor', cursor);
        const data = await apiFetch<{ posts: FeedPost[]; nextCursor: string | null }>(
          `/social/feed?${params}`,
          accessToken,
        );
        setPosts((prev) => (cursor ? [...prev, ...data.posts] : data.posts));
        setNextCursor(data.nextCursor);
      } catch {
        // handle error silently
      } finally {
        setLoading(false);
      }
    },
    [accessToken],
  );

  const loadLeaderboard = useCallback(async () => {
    if (!accessToken) return;
    try {
      const data = await apiFetch<LeaderboardEntry[]>(
        '/social/leaderboard?metric=duration&period=week',
        accessToken,
      );
      setLeaderboard(data);
    } catch {
      // ignore
    }
  }, [accessToken]);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    loadFeed();
    loadLeaderboard();
  }, [loadFeed, loadLeaderboard]);

  const handleCreatePost = async () => {
    if (!newCaption.trim() || !accessToken) return;
    await apiFetch('/social/posts', accessToken, {
      method: 'POST',
      body: JSON.stringify({ caption: newCaption.trim() }),
    }).catch(() => null);
    setNewCaption('');
    loadFeed();
  };

  const handleFollow = async () => {
    if (!searchId.trim() || !accessToken) return;
    await apiFetch(`/follow/${searchId.trim()}`, accessToken, { method: 'POST' }).catch(() => null);
    setSearchId('');
  };

  const handleReact = async (postId: string, emoji: string) => {
    if (!accessToken) return;
    await apiFetch(`/social/posts/${postId}/reactions`, accessToken, {
      method: 'POST',
      body: JSON.stringify({ emoji_code: emoji }),
    }).catch(() => null);
  };

  const TABS: Tab[] = ['feed', 'leaderboard', 'following'];

  return (
    <View style={styles.container}>
      {/* Tabs */}
      <View style={styles.tabRow}>
        {TABS.map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.tab, tab === t && styles.tabActive]}
            onPress={() => setTab(t)}
          >
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Feed tab */}
      {tab === 'feed' && (
        <View style={styles.flex1}>
          <View style={styles.row}>
            <TextInput
              style={styles.input}
              placeholder="Share something..."
              value={newCaption}
              onChangeText={setNewCaption}
            />
            <TouchableOpacity style={styles.btnBlue} onPress={handleCreatePost}>
              <Text style={styles.btnText}>Post</Text>
            </TouchableOpacity>
          </View>

          <FlatList
            data={posts}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <View style={styles.card}>
                <Text style={styles.timestamp}>{new Date(item.created_at).toLocaleString()}</Text>
                {item.content ? <Text style={styles.postContent}>{item.content}</Text> : null}
                <View style={styles.row}>
                  {['👍', '🔥', '💪'].map((e) => (
                    <TouchableOpacity key={e} onPress={() => handleReact(item.id, e)}>
                      <Text style={styles.emoji}>{e}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}
            onEndReached={nextCursor ? () => loadFeed(nextCursor) : undefined}
            onEndReachedThreshold={0.3}
            ListFooterComponent={loading ? <ActivityIndicator style={{ marginVertical: 16 }} /> : null}
            ListEmptyComponent={
              !loading ? <Text style={styles.empty}>No posts yet. Be the first!</Text> : null
            }
          />
        </View>
      )}

      {/* Leaderboard tab */}
      {tab === 'leaderboard' && (
        <FlatList
          data={leaderboard}
          keyExtractor={(item) => item.user_id}
          renderItem={({ item, index }) => (
            <View style={styles.card}>
              <Text style={styles.rank}>#{index + 1}</Text>
              <Text style={styles.userId}>{item.user_id.slice(0, 8)}…</Text>
              <Text style={styles.score}>{Math.round(item.value / 60)} min</Text>
            </View>
          )}
          ListEmptyComponent={<Text style={styles.empty}>No activity data this week.</Text>}
        />
      )}

      {/* Following tab */}
      {tab === 'following' && (
        <View style={styles.flex1}>
          <View style={styles.row}>
            <TextInput
              style={styles.input}
              placeholder="User ID to follow..."
              value={searchId}
              onChangeText={setSearchId}
            />
            <TouchableOpacity style={styles.btnGreen} onPress={handleFollow}>
              <Text style={styles.btnText}>Follow</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.hint}>Enter a user UUID to follow them.</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  flex1: { flex: 1 },
  tabRow: { flexDirection: 'row', borderBottomWidth: 1, borderColor: '#e5e7eb' },
  tab: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  tabActive: { borderBottomWidth: 2, borderBottomColor: '#2563eb' },
  tabText: { color: '#6b7280', fontSize: 13, fontWeight: '500' },
  tabTextActive: { color: '#2563eb' },
  card: { marginHorizontal: 16, marginTop: 12, padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#e5e7eb' },
  timestamp: { fontSize: 11, color: '#9ca3af', marginBottom: 4 },
  postContent: { fontSize: 14, color: '#111827', marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, marginTop: 12 },
  input: { flex: 1, borderWidth: 1, borderColor: '#d1d5db', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 8, fontSize: 14 },
  btnBlue: { backgroundColor: '#2563eb', borderRadius: 6, paddingHorizontal: 14, paddingVertical: 8 },
  btnGreen: { backgroundColor: '#16a34a', borderRadius: 6, paddingHorizontal: 14, paddingVertical: 8 },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  emoji: { fontSize: 22, marginRight: 8 },
  empty: { textAlign: 'center', color: '#9ca3af', marginTop: 32, fontSize: 14 },
  rank: { fontSize: 16, fontWeight: '700', width: 36 },
  userId: { flex: 1, fontSize: 13, color: '#374151' },
  score: { fontSize: 13, color: '#6b7280' },
  hint: { marginHorizontal: 16, marginTop: 8, fontSize: 12, color: '#9ca3af' },
});
