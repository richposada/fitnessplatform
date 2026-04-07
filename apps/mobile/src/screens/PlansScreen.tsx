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

interface CalendarEntry {
  date: string;
  workout: {
    id: string;
    name: string;
    workout_type: string;
    target_duration_minutes: number | null;
  };
  log?: {
    status: string;
    compliance_pct?: number | null;
  } | null;
}

const SPORT_COLORS: Record<string, string> = {
  run: '#10B981',
  ride: '#3B82F6',
  cycle: '#3B82F6',
  swim: '#06B6D4',
  strength: '#8B5CF6',
  yoga: '#F59E0B',
  triathlon: '#EF4444',
  walk: '#84CC16',
  multi: '#6366F1',
  other: '#6B7280',
};

const LEVEL_COLORS: Record<string, string> = {
  beginner: '#10B981',
  intermediate: '#F59E0B',
  advanced: '#EF4444',
};

const LOG_BG: Record<string, string> = {
  completed: '#DCFCE7',
  skipped: '#FEF9C3',
  missed: '#FEE2E2',
  rescheduled: '#DBEAFE',
};

export default function PlansScreen(): React.JSX.Element {
  const [tab, setTab] = useState<'calendar' | 'browse'>('calendar');
  const [plans, setPlans] = useState<Plan[]>([]);
  const [subs, setSubs] = useState<Subscription[]>([]);
  const [calendar, setCalendar] = useState<CalendarEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [subscribing, setSubscribing] = useState<string | null>(null);

  const accessToken = useAuthStore((s) => s.accessToken);

  const load = useCallback(
    async (isRefresh = false) => {
      if (!accessToken) return;
      isRefresh ? setRefreshing(true) : setLoading(true);
      setError(null);
      try {
        const [plansData, subsData] = await Promise.all([
          apiFetch('/plans', {}, accessToken) as Promise<Plan[]>,
          apiFetch('/subscriptions/active', {}, accessToken) as Promise<Subscription[]>,
        ]);
        setPlans(plansData);
        setSubs(subsData);

        if (subsData.length > 0) {
          const cal = (await apiFetch(
            `/subscriptions/${subsData[0].id}/calendar`,
            {},
            accessToken,
          )) as CalendarEntry[];
          setCalendar(cal);
        }
      } catch (err: any) {
        setError(err?.message ?? 'Failed to load plans');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [accessToken],
  );

  useEffect(() => { load(); }, [load]);

  const subscribe = async (planId: string) => {
    if (!accessToken) return;
    setSubscribing(planId);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const sub = (await apiFetch(
        '/subscriptions',
        { method: 'POST', body: JSON.stringify({ plan_id: planId, start_date: today }) },
        accessToken,
      )) as Subscription;
      setSubs((prev) => [...prev, sub]);
    } catch (err: any) {
      setError(err?.message ?? 'Subscribe failed');
    } finally {
      setSubscribing(null);
    }
  };

  const subscribedIds = new Set(subs.map((s) => s.plan_id));

  if (loading) {
    return (
      <SafeAreaView style={styles.centered}>
        <ActivityIndicator size="large" color="#4F46E5" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Tabs */}
      <View style={styles.tabRow}>
        {(['calendar', 'browse'] as const).map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.tab, tab === t && styles.tabActive]}
            onPress={() => setTab(t)}
          >
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {t === 'calendar' ? 'My Calendar' : 'Browse Plans'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor="#4F46E5" />
        }
      >
        {error && <Text style={styles.errorText}>{error}</Text>}

        {/* Calendar Tab */}
        {tab === 'calendar' && (
          <>
            {subs.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyTitle}>No Active Plan</Text>
                <Text style={styles.emptySubtitle}>Browse the plan library to get started.</Text>
                <TouchableOpacity style={styles.ctaButton} onPress={() => setTab('browse')}>
                  <Text style={styles.ctaButtonText}>Browse Plans</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                <Text style={styles.sectionTitle}>
                  This Week
                </Text>
                {calendar.length === 0 ? (
                  <Text style={styles.emptySubtitle}>No workouts this week</Text>
                ) : (
                  calendar.slice(0, 14).map((entry) => {
                    const color = SPORT_COLORS[entry.workout.workout_type] ?? SPORT_COLORS.other;
                    const bg = entry.log ? LOG_BG[entry.log.status] ?? '#FFFFFF' : '#FFFFFF';
                    return (
                      <View key={entry.workout.id} style={[styles.calendarRow, { backgroundColor: bg }]}>
                        <View style={[styles.typeBar, { backgroundColor: color }]} />
                        <View style={styles.calendarContent}>
                          <Text style={styles.calendarDate}>{entry.date}</Text>
                          <Text style={styles.calendarWorkout}>{entry.workout.name}</Text>
                          {entry.workout.target_duration_minutes && (
                            <Text style={styles.calendarMeta}>
                              {entry.workout.target_duration_minutes} min · {entry.workout.workout_type}
                            </Text>
                          )}
                        </View>
                        {entry.log && (
                          <View style={styles.logBadge}>
                            <Text style={[styles.logStatus, { color }]}>
                              {entry.log.status}
                              {entry.log.compliance_pct != null ? ` ${entry.log.compliance_pct}%` : ''}
                            </Text>
                          </View>
                        )}
                      </View>
                    );
                  })
                )}
              </>
            )}
          </>
        )}

        {/* Browse Tab */}
        {tab === 'browse' && (
          <>
            <Text style={styles.sectionTitle}>Plan Library</Text>
            {plans.map((plan) => (
              <View key={plan.id} style={styles.planCard}>
                <View style={styles.planHeader}>
                  <Text style={styles.planName}>{plan.name}</Text>
                  <Text
                    style={[
                      styles.levelBadge,
                      { color: LEVEL_COLORS[plan.fitness_level] ?? '#6B7280' },
                    ]}
                  >
                    {plan.fitness_level}
                  </Text>
                </View>
                <Text style={styles.planDesc} numberOfLines={2}>
                  {plan.description}
                </Text>
                <View style={styles.planMeta}>
                  <Text style={styles.planMetaItem}>{plan.duration_weeks} weeks</Text>
                  <Text style={styles.planMetaItem}>{plan.weekly_hours_avg}h/wk</Text>
                  <Text
                    style={[
                      styles.planMetaItem,
                      { color: SPORT_COLORS[plan.sport_type] ?? SPORT_COLORS.other },
                    ]}
                  >
                    {plan.sport_type}
                  </Text>
                </View>
                <Text style={styles.planGoal}>Goal: {plan.goal}</Text>
                {subscribedIds.has(plan.id) ? (
                  <View style={styles.subscribedBadge}>
                    <Text style={styles.subscribedText}>✓ Active</Text>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={[styles.subscribeButton, subscribing === plan.id && styles.subscribeButtonDisabled]}
                    onPress={() => subscribe(plan.id)}
                    disabled={subscribing === plan.id}
                  >
                    <Text style={styles.subscribeButtonText}>
                      {subscribing === plan.id ? 'Starting…' : 'Start Plan'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  tabRow: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  tab: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  tabActive: { borderBottomWidth: 2, borderBottomColor: '#4F46E5' },
  tabText: { fontSize: 14, color: '#6B7280', fontWeight: '500' },
  tabTextActive: { color: '#4F46E5' },
  scroll: { padding: 16, paddingBottom: 40 },
  errorText: { color: '#EF4444', marginBottom: 12, fontSize: 13 },
  emptyState: { alignItems: 'center', paddingVertical: 40 },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: '#111827', marginBottom: 8 },
  emptySubtitle: { fontSize: 14, color: '#6B7280', textAlign: 'center', marginBottom: 20 },
  ctaButton: { backgroundColor: '#4F46E5', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 10 },
  ctaButtonText: { color: '#FFFFFF', fontWeight: '600', fontSize: 15 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#111827', marginBottom: 12 },
  calendarRow: {
    flexDirection: 'row',
    borderRadius: 12,
    marginBottom: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  typeBar: { width: 4 },
  calendarContent: { flex: 1, padding: 10 },
  calendarDate: { fontSize: 11, color: '#9CA3AF', marginBottom: 2 },
  calendarWorkout: { fontSize: 14, fontWeight: '600', color: '#111827' },
  calendarMeta: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  logBadge: { justifyContent: 'center', paddingRight: 12 },
  logStatus: { fontSize: 11, fontWeight: '600', textTransform: 'capitalize' },
  planCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  planHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 },
  planName: { flex: 1, fontSize: 15, fontWeight: '700', color: '#111827', marginRight: 8 },
  levelBadge: { fontSize: 11, fontWeight: '600', textTransform: 'capitalize' },
  planDesc: { fontSize: 13, color: '#6B7280', marginBottom: 8, lineHeight: 18 },
  planMeta: { flexDirection: 'row', gap: 8, marginBottom: 6 },
  planMetaItem: { fontSize: 12, color: '#374151', backgroundColor: '#F3F4F6', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 },
  planGoal: { fontSize: 12, color: '#4F46E5', fontWeight: '500', marginBottom: 10 },
  subscribeButton: { backgroundColor: '#4F46E5', borderRadius: 8, paddingVertical: 10, alignItems: 'center' },
  subscribeButtonDisabled: { opacity: 0.6 },
  subscribeButtonText: { color: '#FFFFFF', fontWeight: '600', fontSize: 14 },
  subscribedBadge: { backgroundColor: '#ECFDF5', borderRadius: 8, paddingVertical: 8, alignItems: 'center', borderWidth: 1, borderColor: '#A7F3D0' },
  subscribedText: { color: '#065F46', fontWeight: '600', fontSize: 14 },
});
