/**
 * Health Connect Sync Service for Android
 * Uses react-native-health-connect 3.5.x
 */
import {
  initialize,
  getSdkStatus,
  requestPermission,
  readRecords,
  getGrantedPermissions,
  SdkAvailabilityStatus,
} from 'react-native-health-connect';
import { MMKV } from 'react-native-mmkv';
import { apiFetch } from '../lib/api';
import { HealthMetric } from '@fitnessplatform/types';

const storage = new MMKV({ id: 'health-connect-cursors' });
const CURSOR_KEY = (userId: string) => `hc:cursor:${userId}`;
const DEFAULT_LOOKBACK_DAYS = 30;

const REQUIRED_PERMISSIONS = [
  { recordType: 'Steps', accessType: 'read' },
  { recordType: 'HeartRate', accessType: 'read' },
  { recordType: 'SleepSession', accessType: 'read' },
  { recordType: 'ActiveCaloriesBurned', accessType: 'read' },
  { recordType: 'RestingHeartRate', accessType: 'read' },
  { recordType: 'OxygenSaturation', accessType: 'read' },
  { recordType: 'Weight', accessType: 'read' },
] as const;

export class HealthConnectService {
  async isAvailable(): Promise<boolean> {
    const status = await getSdkStatus();
    return status === SdkAvailabilityStatus.SDK_AVAILABLE;
  }

  async hasPermissions(): Promise<boolean> {
    const granted = await getGrantedPermissions();
    const grantedTypes = new Set(granted.map((p: { recordType: string }) => p.recordType));
    return REQUIRED_PERMISSIONS.every((p) => grantedTypes.has(p.recordType));
  }

  async requestPermissions(): Promise<void> {
    await requestPermission(REQUIRED_PERMISSIONS as never);
  }

  async syncMetrics(userId: string, sourceId: string, accessToken: string): Promise<void> {
    const available = await this.isAvailable();
    if (!available) return;

    await initialize();

    const cursor = storage.getString(CURSOR_KEY(userId));
    const startTime = cursor
      ? new Date(cursor).toISOString()
      : (() => {
          const d = new Date();
          d.setDate(d.getDate() - DEFAULT_LOOKBACK_DAYS);
          return d.toISOString();
        })();
    const endTime = new Date().toISOString();

    const timeRangeFilter = { operator: 'between' as const, startTime, endTime };

    const metrics: Omit<HealthMetric, 'source_id'>[] = [];

    // Steps
    try {
      const { records } = await readRecords('Steps', { timeRangeFilter });
      for (const r of records as Array<{ count: number; startTime: string; endTime: string }>) {
        metrics.push({
          time: r.startTime,
          user_id: userId,
          category: 'step_count',
          value: r.count,
          unit: 'steps',
        });
      }
    } catch (err) {
      console.warn('[HealthConnect] Failed to read Steps:', err);
    }

    // Heart rate (each record has multiple samples)
    try {
      const { records } = await readRecords('HeartRate', { timeRangeFilter });
      for (const r of records as Array<{ samples: Array<{ beatsPerMinute: number; time: string }> }>) {
        for (const sample of r.samples) {
          metrics.push({
            time: sample.time,
            user_id: userId,
            category: 'heart_rate',
            value: sample.beatsPerMinute,
            unit: 'bpm',
          });
        }
      }
    } catch (err) {
      console.warn('[HealthConnect] Failed to read HeartRate:', err);
    }

    // Resting heart rate
    try {
      const { records } = await readRecords('RestingHeartRate', { timeRangeFilter });
      for (const r of records as Array<{ beatsPerMinute: number; time: string }>) {
        metrics.push({
          time: r.time,
          user_id: userId,
          category: 'resting_heart_rate',
          value: r.beatsPerMinute,
          unit: 'bpm',
        });
      }
    } catch (err) {
      console.warn('[HealthConnect] Failed to read RestingHeartRate:', err);
    }

    // Sleep sessions
    try {
      const { records } = await readRecords('SleepSession', { timeRangeFilter });
      for (const r of records as Array<{
        startTime: string;
        endTime: string;
        stages?: Array<{ stage: number; startTime: string; endTime: string }>;
      }>) {
        const totalMin =
          (new Date(r.endTime).getTime() - new Date(r.startTime).getTime()) / 60000;
        metrics.push({
          time: r.startTime,
          user_id: userId,
          category: 'sleep_duration',
          value: totalMin,
          unit: 'minutes',
        });

        if (r.stages) {
          // stage 4 = deep, stage 2 = light, stage 5 = REM (Health Connect stage codes)
          const deepMin = r.stages
            .filter((s) => s.stage === 4)
            .reduce(
              (acc, s) =>
                acc + (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 60000,
              0,
            );
          const lightMin = r.stages
            .filter((s) => s.stage === 2)
            .reduce(
              (acc, s) =>
                acc + (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 60000,
              0,
            );
          const remMin = r.stages
            .filter((s) => s.stage === 5)
            .reduce(
              (acc, s) =>
                acc + (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / 60000,
              0,
            );

          if (deepMin > 0) metrics.push({ time: r.startTime, user_id: userId, category: 'sleep_deep_minutes', value: deepMin, unit: 'minutes' });
          if (lightMin > 0) metrics.push({ time: r.startTime, user_id: userId, category: 'sleep_light_minutes', value: lightMin, unit: 'minutes' });
          if (remMin > 0) metrics.push({ time: r.startTime, user_id: userId, category: 'sleep_rem_minutes', value: remMin, unit: 'minutes' });
        }
      }
    } catch (err) {
      console.warn('[HealthConnect] Failed to read SleepSession:', err);
    }

    // Active calories
    try {
      const { records } = await readRecords('ActiveCaloriesBurned', { timeRangeFilter });
      for (const r of records as Array<{
        energy: { inKilocalories: number };
        startTime: string;
        endTime: string;
      }>) {
        metrics.push({
          time: r.startTime,
          user_id: userId,
          category: 'active_calories',
          value: r.energy.inKilocalories,
          unit: 'kcal',
        });
      }
    } catch (err) {
      console.warn('[HealthConnect] Failed to read ActiveCaloriesBurned:', err);
    }

    if (metrics.length === 0) return;

    const fullMetrics = metrics.map((m) => ({ ...m, source_id: sourceId }));
    await apiFetch(
      '/health-metrics',
      { method: 'POST', body: JSON.stringify({ metrics: fullMetrics }) },
      accessToken,
    );

    storage.set(CURSOR_KEY(userId), endTime);
  }
}
