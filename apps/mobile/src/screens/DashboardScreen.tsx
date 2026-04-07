import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { apiFetch } from '../lib/api';
import { useAuthStore } from '../store/auth.store';

interface MetricSummary {
  steps: number | null;
  calories: number | null;
  resting_hr: number | null;
  sleep_minutes: number | null;
  weekly_active_minutes: number | null;
}

interface MetricCardProps {
  label: string;
  value: string;
  unit: string;
  color: string;
}

function MetricCard({ label, value, unit, color }: MetricCardProps) {
  return (
    <View style={[styles.card, { borderLeftColor: color }]}>
      <Text style={styles.cardLabel}>{label}</Text>
      <View style={styles.cardValueRow}>
        <Text style={styles.cardValue}>{value}</Text>
        <Text style={styles.cardUnit}>{unit}</Text>
      </View>
    </View>
  );
}

function formatSleep(minutes: number | null): string {
  if (minutes === null) return '--';
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return `${h}h ${m}m`;
}

export default function DashboardScreen(): React.JSX.Element {
  const [summary, setSummary] = useState<MetricSummary | null>(null);
  const [hasSources, setHasSources] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const accessToken = useAuthStore((s) => s.accessToken);
  const navigation = useNavigation<any>();

  const load = useCallback(
    async (isRefresh = false) => {
      if (!accessToken) return;
      isRefresh ? setRefreshing(true) : setLoading(true);
      setError(null);
      try {
        const [summaryData, sourcesData] = await Promise.all([
          apiFetch('/metrics/summary/today', {}, accessToken),
          apiFetch('/sources', {}, accessToken),
        ]);
        setSummary(summaryData as MetricSummary);
        setHasSources(Array.isArray(sourcesData) && sourcesData.length > 0);
      } catch (err: any) {
        setError(err?.message ?? 'Failed to load data');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [accessToken],
  );

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <SafeAreaView style={styles.centered}>
        <ActivityIndicator size="large" color="#4F46E5" />
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.centered}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={() => load()}>
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor="#4F46E5" />
        }
      >
        <Text style={styles.title}>Today</Text>

        {!hasSources && (
          <View style={styles.onboarding}>
            <Text style={styles.onboardingText}>
              Connect a data source to start seeing your health metrics.
            </Text>
            <TouchableOpacity
              style={styles.connectButton}
              onPress={() => navigation.navigate('Sources')}
            >
              <Text style={styles.connectButtonText}>Connect Strava or Health Data</Text>
            </TouchableOpacity>
          </View>
        )}

        <MetricCard
          label="Steps"
          value={summary?.steps !== null && summary?.steps !== undefined ? summary.steps.toLocaleString() : '--'}
          unit="steps"
          color="#10B981"
        />
        <MetricCard
          label="Active Calories"
          value={summary?.calories !== null && summary?.calories !== undefined ? Math.round(summary.calories).toLocaleString() : '--'}
          unit="kcal"
          color="#F59E0B"
        />
        <MetricCard
          label="Resting Heart Rate"
          value={summary?.resting_hr !== null && summary?.resting_hr !== undefined ? Math.round(summary.resting_hr).toString() : '--'}
          unit="bpm"
          color="#EF4444"
        />
        <MetricCard
          label="Sleep"
          value={formatSleep(summary?.sleep_minutes ?? null)}
          unit=""
          color="#6366F1"
        />
        <MetricCard
          label="Weekly Active Minutes"
          value={summary?.weekly_active_minutes !== null && summary?.weekly_active_minutes !== undefined ? Math.round(summary.weekly_active_minutes).toString() : '--'}
          unit="min"
          color="#0EA5E9"
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 16 },
  scroll: { padding: 16, paddingBottom: 40 },
  title: { fontSize: 28, fontWeight: '700', color: '#111827', marginBottom: 20 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderLeftWidth: 4,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 2,
  },
  cardLabel: { fontSize: 13, color: '#6B7280', fontWeight: '500', marginBottom: 4 },
  cardValueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  cardValue: { fontSize: 28, fontWeight: '700', color: '#111827' },
  cardUnit: { fontSize: 14, color: '#6B7280', fontWeight: '400' },
  onboarding: {
    backgroundColor: '#EEF2FF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  onboardingText: { fontSize: 14, color: '#4338CA', marginBottom: 12, lineHeight: 20 },
  connectButton: {
    backgroundColor: '#4F46E5',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignSelf: 'flex-start',
  },
  connectButtonText: { color: '#FFFFFF', fontWeight: '600', fontSize: 14 },
  errorText: { color: '#EF4444', marginBottom: 12, fontSize: 15 },
  retryButton: {
    backgroundColor: '#4F46E5',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  retryText: { color: '#FFFFFF', fontWeight: '600' },
});
