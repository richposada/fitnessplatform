/**
 * HealthKit Sync Service for iOS
 * Uses react-native-health 1.19.x with anchored queries for incremental sync.
 */
import AppleHealthKit, { HealthInputOptions, HealthValue } from 'react-native-health';
import { MMKV } from 'react-native-mmkv';
import { apiFetch } from '../lib/api';
import { HealthMetric } from '@fitnessplatform/types';

const storage = new MMKV({ id: 'healthkit-cursors' });
const CURSOR_KEY = (userId: string) => `hk:cursor:${userId}`;
const DEFAULT_LOOKBACK_DAYS = 30;

const REQUIRED_PERMISSIONS = {
  permissions: {
    read: [
      AppleHealthKit.Constants.Permissions.HeartRate,
      AppleHealthKit.Constants.Permissions.StepCount,
      AppleHealthKit.Constants.Permissions.ActiveEnergyBurned,
      AppleHealthKit.Constants.Permissions.SleepAnalysis,
      AppleHealthKit.Constants.Permissions.RestingHeartRate,
      AppleHealthKit.Constants.Permissions.HRVariabilitySDNN,
      AppleHealthKit.Constants.Permissions.OxygenSaturation,
      AppleHealthKit.Constants.Permissions.BodyMass,
    ],
    write: [] as string[],
  },
};

const promisify = <T>(
  fn: (opts: HealthInputOptions, cb: (err: string | null, result: T) => void) => void,
  opts: HealthInputOptions,
): Promise<T> =>
  new Promise((resolve, reject) =>
    fn(opts, (err, result) => {
      if (err) reject(new Error(String(err)));
      else resolve(result);
    }),
  );

export class HealthKitService {
  isAvailable(): Promise<boolean> {
    return new Promise((resolve) => {
      AppleHealthKit.isAvailable((err, available) => {
        resolve(!err && available === true);
      });
    });
  }

  requestPermissions(): Promise<void> {
    return new Promise((resolve, reject) => {
      AppleHealthKit.initHealthKit(REQUIRED_PERMISSIONS, (err) => {
        if (err) reject(new Error(err));
        else resolve();
      });
    });
  }

  async syncMetrics(userId: string, sourceId: string, accessToken: string): Promise<void> {
    const available = await this.isAvailable();
    if (!available) return;

    const cursor = storage.getString(CURSOR_KEY(userId));
    const startDate = cursor
      ? new Date(cursor)
      : (() => {
          const d = new Date();
          d.setDate(d.getDate() - DEFAULT_LOOKBACK_DAYS);
          return d;
        })();

    const endDate = new Date();
    const opts: HealthInputOptions = {
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      includeManuallyAdded: false,
    };

    const metrics: Omit<HealthMetric, 'source_id'>[] = [];

    // Steps
    try {
      const steps = await promisify<HealthValue[]>(
        (o, cb) => AppleHealthKit.getStepCount(o, cb),
        opts,
      );
      for (const s of steps) {
        metrics.push({
          time: s.startDate,
          user_id: userId,
          category: 'step_count',
          value: s.value,
          unit: 'steps',
        });
      }
    } catch (err) {
      console.warn('[HealthKit] Failed to read step count:', err);
    }

    // Heart rate
    try {
      const hrSamples = await promisify<HealthValue[]>(
        (o, cb) => AppleHealthKit.getHeartRateSamples(o, cb),
        opts,
      );
      for (const s of hrSamples) {
        metrics.push({
          time: s.startDate,
          user_id: userId,
          category: 'heart_rate',
          value: s.value,
          unit: 'bpm',
        });
      }
    } catch (err) {
      console.warn('[HealthKit] Failed to read heart rate:', err);
    }

    // Resting heart rate
    try {
      const rhrSamples = await promisify<HealthValue[]>(
        (o, cb) => AppleHealthKit.getRestingHeartRate(o, cb),
        opts,
      );
      for (const s of rhrSamples) {
        metrics.push({
          time: s.startDate,
          user_id: userId,
          category: 'resting_heart_rate',
          value: s.value,
          unit: 'bpm',
        });
      }
    } catch (err) {
      console.warn('[HealthKit] Failed to read resting HR:', err);
    }

    // Sleep
    try {
      const sleepSamples = await promisify<HealthValue[]>(
        (o, cb) => AppleHealthKit.getSleepSamples(o, cb),
        opts,
      );
      for (const s of sleepSamples) {
        if (s.value === 'ASLEEP') {
          const durationMin =
            (new Date(s.endDate ?? s.startDate).getTime() - new Date(s.startDate).getTime()) /
            60000;
          metrics.push({
            time: s.startDate,
            user_id: userId,
            category: 'sleep_duration',
            value: durationMin,
            unit: 'minutes',
          });
        }
      }
    } catch (err) {
      console.warn('[HealthKit] Failed to read sleep:', err);
    }

    // Active calories
    try {
      const calSamples = await promisify<HealthValue[]>(
        (o, cb) => AppleHealthKit.getActiveEnergyBurned(o, cb),
        opts,
      );
      for (const s of calSamples) {
        metrics.push({
          time: s.startDate,
          user_id: userId,
          category: 'active_calories',
          value: s.value,
          unit: 'kcal',
        });
      }
    } catch (err) {
      console.warn('[HealthKit] Failed to read active energy:', err);
    }

    // HRV SDNN
    try {
      const hrvSamples = await promisify<HealthValue[]>(
        (o, cb) => AppleHealthKit.getHrvSdnnSamples(o, cb),
        opts,
      );
      for (const s of hrvSamples) {
        metrics.push({
          time: s.startDate,
          user_id: userId,
          category: 'hrv_sdnn',
          value: s.value,
          unit: 'ms',
        });
      }
    } catch (err) {
      console.warn('[HealthKit] Failed to read HRV:', err);
    }

    if (metrics.length === 0) return;

    // Batch POST to API
    const fullMetrics = metrics.map((m) => ({ ...m, source_id: sourceId }));
    await apiFetch(
      '/health-metrics',
      {
        method: 'POST',
        body: JSON.stringify({ metrics: fullMetrics }),
      },
      accessToken,
    );

    // Persist cursor to prevent re-reading old data
    storage.set(CURSOR_KEY(userId), endDate.toISOString());
  }
}
