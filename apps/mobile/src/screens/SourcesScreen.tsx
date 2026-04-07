import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import DocumentPicker from 'react-native-document-picker';
import { apiFetch } from '../lib/api';
import { useAuthStore } from '../store/auth.store';

type SourceStatus = 'idle' | 'syncing' | 'error' | 'awaiting_auth';
type SourceProvider = 'strava' | 'apple_health' | 'health_connect' | 'garmin' | 'wahoo' | 'polar';

interface ConnectedSource {
  id: string;
  provider: SourceProvider;
  status: SourceStatus;
  last_synced_at: string | null;
  is_primary_activities: boolean;
  is_primary_metrics: boolean;
}

interface StravaConnectResponse {
  auth_url: string;
}

const PROVIDER_LABELS: Record<SourceProvider, string> = {
  strava: 'Strava',
  apple_health: 'Apple Health',
  health_connect: 'Health Connect',
  garmin: 'Garmin',
  wahoo: 'Wahoo',
  polar: 'Polar',
};

const STATUS_COLORS: Record<SourceStatus, string> = {
  idle: '#10B981',
  syncing: '#F59E0B',
  error: '#EF4444',
  awaiting_auth: '#6B7280',
};

const STATUS_LABELS: Record<SourceStatus, string> = {
  idle: 'Connected',
  syncing: 'Syncing…',
  error: 'Error',
  awaiting_auth: 'Reconnect required',
};

interface SourceCardProps {
  source: ConnectedSource;
  onSync: (id: string) => void;
  onDelete: (id: string) => void;
  syncing: boolean;
}

function SourceCard({ source, onSync, onDelete, syncing }: SourceCardProps) {
  const lastSync = source.last_synced_at
    ? new Date(source.last_synced_at).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Never';

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle}>{PROVIDER_LABELS[source.provider]}</Text>
        <View style={[styles.statusBadge, { backgroundColor: STATUS_COLORS[source.status] + '22' }]}>
          <View style={[styles.statusDot, { backgroundColor: STATUS_COLORS[source.status] }]} />
          <Text style={[styles.statusText, { color: STATUS_COLORS[source.status] }]}>
            {STATUS_LABELS[source.status]}
          </Text>
        </View>
      </View>

      <Text style={styles.lastSync}>Last sync: {lastSync}</Text>

      {source.is_primary_activities && (
        <Text style={styles.badge}>Primary activities source</Text>
      )}
      {source.is_primary_metrics && (
        <Text style={[styles.badge, { backgroundColor: '#EFF6FF', color: '#2563EB' }]}>
          Primary metrics source
        </Text>
      )}

      <View style={styles.cardActions}>
        <TouchableOpacity
          style={[styles.actionButton, syncing && styles.actionButtonDisabled]}
          disabled={syncing || source.status === 'syncing'}
          onPress={() => onSync(source.id)}
        >
          <Text style={styles.actionButtonText}>{syncing ? 'Syncing…' : 'Sync now'}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionButton, styles.deleteButton]}
          onPress={() => onDelete(source.id)}
        >
          <Text style={[styles.actionButtonText, { color: '#EF4444' }]}>Remove</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function SourcesScreen(): React.JSX.Element {
  const [sources, setSources] = useState<ConnectedSource[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [uploadingFit, setUploadingFit] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const accessToken = useAuthStore((s) => s.accessToken);

  const loadSources = useCallback(
    async (isRefresh = false) => {
      if (!accessToken) return;
      isRefresh ? setRefreshing(true) : setLoading(true);
      setError(null);
      try {
        const data = await apiFetch('/sources', {}, accessToken);
        setSources(data as ConnectedSource[]);
      } catch (err: any) {
        setError(err?.message ?? 'Failed to load sources');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [accessToken],
  );

  useEffect(() => {
    loadSources();
  }, [loadSources]);

  const connectStrava = async () => {
    if (!accessToken) return;
    try {
      const data = (await apiFetch(
        '/sources/strava/connect',
        { method: 'POST' },
        accessToken,
      )) as StravaConnectResponse;
      await Linking.openURL(data.auth_url);
    } catch (err: any) {
      Alert.alert('Error', err?.message ?? 'Failed to initiate Strava connection');
    }
  };

  const handleSync = async (sourceId: string) => {
    if (!accessToken) return;
    setSyncingId(sourceId);
    try {
      await apiFetch(`/sources/${sourceId}/sync`, { method: 'POST' }, accessToken);
      await loadSources(false);
    } catch (err: any) {
      Alert.alert('Sync failed', err?.message ?? 'Could not start sync');
    } finally {
      setSyncingId(null);
    }
  };

  const handleDelete = (sourceId: string) => {
    Alert.alert('Remove source', 'Are you sure you want to disconnect this source?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          if (!accessToken) return;
          try {
            await apiFetch(`/sources/${sourceId}`, { method: 'DELETE' }, accessToken);
            setSources((prev) => prev.filter((s) => s.id !== sourceId));
          } catch (err: any) {
            Alert.alert('Error', err?.message ?? 'Failed to remove source');
          }
        },
      },
    ]);
  };

  const handleImportFit = async () => {
    if (!accessToken) return;
    try {
      const result = await DocumentPicker.pickSingle({
        type: [DocumentPicker.types.allFiles],
        copyTo: 'cachesDirectory',
      });

      if (!result.fileCopyUri) {
        Alert.alert('Error', 'Could not access selected file');
        return;
      }

      setUploadingFit(true);
      const formData = new FormData();
      formData.append('file', {
        uri: result.fileCopyUri,
        type: result.type ?? 'application/octet-stream',
        name: result.name ?? 'activity.fit',
      } as any);

      await apiFetch('/sources/fit-file', { method: 'POST', body: formData }, accessToken, true);
      Alert.alert('Success', 'FIT file imported successfully');
      await loadSources(false);
    } catch (err: any) {
      if (!DocumentPicker.isCancel(err)) {
        Alert.alert('Import failed', err?.message ?? 'Could not import FIT file');
      }
    } finally {
      setUploadingFit(false);
    }
  };

  const hasStrava = sources.some((s) => s.provider === 'strava');

  if (loading) {
    return (
      <SafeAreaView style={styles.centered}>
        <ActivityIndicator size="large" color="#4F46E5" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => loadSources(true)} tintColor="#4F46E5" />
        }
      >
        <Text style={styles.title}>Connected Sources</Text>

        {error && <Text style={styles.errorText}>{error}</Text>}

        {sources.length === 0 && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>No sources connected</Text>
            <Text style={styles.emptyText}>
              Connect Strava or import a FIT file to start tracking your fitness data.
            </Text>
          </View>
        )}

        {sources.map((source) => (
          <SourceCard
            key={source.id}
            source={source}
            onSync={handleSync}
            onDelete={handleDelete}
            syncing={syncingId === source.id}
          />
        ))}

        <View style={styles.actionsSection}>
          <Text style={styles.sectionTitle}>Add a source</Text>

          {!hasStrava && (
            <TouchableOpacity style={styles.connectButton} onPress={connectStrava}>
              <Text style={styles.connectButtonText}>Connect Strava</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[styles.connectButton, styles.fitButton, uploadingFit && styles.actionButtonDisabled]}
            disabled={uploadingFit}
            onPress={handleImportFit}
          >
            <Text style={styles.connectButtonText}>
              {uploadingFit ? 'Uploading…' : 'Import FIT file'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scroll: { padding: 16, paddingBottom: 40 },
  title: { fontSize: 28, fontWeight: '700', color: '#111827', marginBottom: 20 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 2,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  cardTitle: { fontSize: 16, fontWeight: '600', color: '#111827' },
  statusBadge: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 4, gap: 4 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 12, fontWeight: '500' },
  lastSync: { fontSize: 12, color: '#6B7280', marginBottom: 8 },
  badge: {
    alignSelf: 'flex-start',
    fontSize: 11,
    backgroundColor: '#F0FDF4',
    color: '#15803D',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginBottom: 4,
    overflow: 'hidden',
  },
  cardActions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  actionButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
  },
  actionButtonDisabled: { opacity: 0.5 },
  deleteButton: { borderColor: '#FCA5A5' },
  actionButtonText: { fontSize: 13, fontWeight: '500', color: '#374151' },
  emptyState: { alignItems: 'center', paddingVertical: 40 },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: '#374151', marginBottom: 8 },
  emptyText: { fontSize: 14, color: '#6B7280', textAlign: 'center', lineHeight: 20 },
  actionsSection: { marginTop: 24 },
  sectionTitle: { fontSize: 16, fontWeight: '600', color: '#374151', marginBottom: 12 },
  connectButton: {
    backgroundColor: '#4F46E5',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 10,
  },
  fitButton: { backgroundColor: '#0EA5E9' },
  connectButtonText: { color: '#FFFFFF', fontWeight: '600', fontSize: 15 },
  errorText: { color: '#EF4444', marginBottom: 12 },
});
