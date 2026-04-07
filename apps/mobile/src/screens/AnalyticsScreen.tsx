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
import { apiFetch } from '../lib/api';
import { useAuthStore } from '../store/auth.store';

interface TrendPoint {
  date: string;
  avg: number;
  sum: number;
  max: number;
  min: number;
}

interface PmcDay {
  date: string;
  dailyTss: number;
  ctl: number;
  atl: number;
  tsb: number;
}

interface PmcData {
  ctl: number;
  atl: number;
  tsb: number;
  dailyTssHistory: PmcDay[];
}

const CATEGORIES = [
  { value: 'step_count', label: 'Steps', color: '#10B981' },
  { value: 'heart_rate', label: 'Heart Rate', color: '#EF4444' },
  { value: 'active_calories', label: 'Calories', color: '#F59E0B' },
  { value: 'sleep_duration', label: 'Sleep', color: '#6366F1' },
] as const;

const PERIODS = ['7d', '30d', '90d'] as const;

function tsbLabel(tsb: number): { label: string; color: string } {
  if (tsb > 10) return { label: 'Overreaching', color: '#EA580C' };
  if (tsb >= 5) return { label: 'Peak Fitness', color: '#16A34A' };
  if (tsb >= -5) return { label: 'Balanced', color: '#2563EB' };
  if (tsb >= -10) return { label: 'Fatigued', color: '#CA8A04' };
  return { label: 'Overtraining Risk', color: '#DC2626' };
}

export default function AnalyticsScreen(): React.JSX.Element {
  const [advancedMode, setAdvancedMode] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('step_count');
  const [selectedPeriod, setSelectedPeriod] = useState<string>('30d');
  const [trends, setTrends] = useState<TrendPoint[]>([]);
  const [pmc, setPmc] = useState<PmcData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const accessToken = useAuthStore((s) => s.accessToken);

  const load = useCallback(
    async (isRefresh = false) => {
      if (!accessToken) return;
      isRefresh ? setRefreshing(true) : setLoading(true);
      setError(null);
      try {
        const [trendsData, pmcData] = await Promise.all([
          apiFetch(
            `/analytics/trends?category=${selectedCategory}&period=${selectedPeriod}`,
            {},
            accessToken,
          ) as Promise<{ data: TrendPoint[] }>,
          apiFetch('/analytics/pmc?days=90', {}, accessToken) as Promise<PmcData>,
        ]);
        setTrends(trendsData.data);
        setPmc(pmcData);
      } catch (err: any) {
        setError(err?.message ?? 'Failed to load analytics');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [accessToken, selectedCategory, selectedPeriod],
  );

  useEffect(() => {
    load();
  }, [load]);

  const selectedCategoryMeta = CATEGORIES.find((c) => c.value === selectedCategory);
  const tsbMeta = pmc ? tsbLabel(pmc.tsb) : null;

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
          <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor="#4F46E5" />
        }
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <Text style={styles.title}>Analytics</Text>
          <TouchableOpacity
            style={[styles.modeButton, advancedMode && styles.modeButtonActive]}
            onPress={() => setAdvancedMode((v) => !v)}
          >
            <Text style={[styles.modeButtonText, advancedMode && styles.modeButtonTextActive]}>
              {advancedMode ? 'Advanced' : 'Beginner'}
            </Text>
          </TouchableOpacity>
        </View>

        {error && <Text style={styles.errorText}>{error}</Text>}

        {/* Category selector */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
          {CATEGORIES.map((cat) => (
            <TouchableOpacity
              key={cat.value}
              style={[styles.chip, selectedCategory === cat.value && { backgroundColor: cat.color }]}
              onPress={() => setSelectedCategory(cat.value)}
            >
              <Text
                style={[
                  styles.chipText,
                  selectedCategory === cat.value && styles.chipTextActive,
                ]}
              >
                {cat.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Period selector */}
        <View style={styles.periodRow}>
          {PERIODS.map((p) => (
            <TouchableOpacity
              key={p}
              style={[styles.periodButton, selectedPeriod === p && styles.periodButtonActive]}
              onPress={() => setSelectedPeriod(p)}
            >
              <Text
                style={[
                  styles.periodButtonText,
                  selectedPeriod === p && styles.periodButtonTextActive,
                ]}
              >
                {p}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Trend summary */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            {selectedCategoryMeta?.label} — {selectedPeriod}
          </Text>
          {trends.length === 0 ? (
            <Text style={styles.emptyText}>No data for this period</Text>
          ) : (
            <>
              <Text style={styles.metricLarge}>
                {trends
                  .reduce((acc, d) => acc + (selectedCategory === 'step_count' ? d.sum : d.avg), 0)
                  .toFixed(0)}
              </Text>
              <Text style={styles.metricSub}>
                {selectedCategory === 'step_count' ? 'total steps' : 'avg per day'} over {selectedPeriod}
              </Text>
            </>
          )}
        </View>

        {/* Advanced: PMC */}
        {advancedMode && pmc && (
          <>
            <Text style={styles.sectionTitle}>Performance Management</Text>

            <View style={styles.pmcGrid}>
              {[
                { label: 'CTL (Fitness)', value: pmc.ctl.toFixed(1), color: '#4F46E5', sub: '42-day' },
                { label: 'ATL (Fatigue)', value: pmc.atl.toFixed(1), color: '#EF4444', sub: '7-day' },
                { label: 'TSB (Form)', value: pmc.tsb.toFixed(1), color: tsbMeta?.color ?? '#10B981', sub: 'CTL−ATL' },
              ].map((item) => (
                <View key={item.label} style={styles.pmcCard}>
                  <Text style={styles.pmcLabel}>{item.label}</Text>
                  <Text style={[styles.pmcValue, { color: item.color }]}>{item.value}</Text>
                  <Text style={styles.pmcSub}>{item.sub}</Text>
                </View>
              ))}
            </View>

            {tsbMeta && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Current Form</Text>
                <Text style={[styles.formLabel, { color: tsbMeta.color }]}>{tsbMeta.label}</Text>
                <Text style={styles.formSub}>TSB = {pmc.tsb.toFixed(1)}</Text>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scroll: { padding: 16, paddingBottom: 40 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  title: { fontSize: 28, fontWeight: '700', color: '#111827' },
  modeButton: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: '#FFFFFF',
  },
  modeButtonActive: { backgroundColor: '#4F46E5', borderColor: '#4F46E5' },
  modeButtonText: { fontSize: 13, fontWeight: '500', color: '#374151' },
  modeButtonTextActive: { color: '#FFFFFF' },
  errorText: { color: '#EF4444', marginBottom: 12, fontSize: 13 },
  chipScroll: { marginBottom: 12 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    marginRight: 8,
  },
  chipText: { fontSize: 13, color: '#374151', fontWeight: '500' },
  chipTextActive: { color: '#FFFFFF' },
  periodRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  periodButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  periodButtonActive: { backgroundColor: '#1F2937', borderColor: '#1F2937' },
  periodButtonText: { fontSize: 12, color: '#6B7280', fontWeight: '500' },
  periodButtonTextActive: { color: '#FFFFFF' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 2,
  },
  cardTitle: { fontSize: 13, color: '#6B7280', fontWeight: '500', marginBottom: 8 },
  metricLarge: { fontSize: 40, fontWeight: '700', color: '#111827' },
  metricSub: { fontSize: 12, color: '#6B7280', marginTop: 4 },
  emptyText: { fontSize: 13, color: '#9CA3AF', textAlign: 'center', paddingVertical: 20 },
  sectionTitle: { fontSize: 16, fontWeight: '600', color: '#374151', marginBottom: 12, marginTop: 8 },
  pmcGrid: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  pmcCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 2,
    elevation: 1,
  },
  pmcLabel: { fontSize: 10, color: '#6B7280', textAlign: 'center', marginBottom: 6 },
  pmcValue: { fontSize: 24, fontWeight: '700' },
  pmcSub: { fontSize: 10, color: '#9CA3AF', marginTop: 4 },
  formLabel: { fontSize: 18, fontWeight: '600', marginBottom: 4 },
  formSub: { fontSize: 12, color: '#6B7280' },
});
