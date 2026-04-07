/**
 * Unified Health Sync Service
 * Orchestrates platform-specific sync (HealthKit on iOS, Health Connect on Android)
 * with exponential backoff retry and MMKV-persisted cursor state.
 */
import { Platform } from 'react-native';
import { HealthKitService } from './healthkit.service';
import { HealthConnectService } from './health-connect.service';

const MAX_RETRIES = 3;
const BASE_BACKOFF_MS = 1000;

async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const delay = BASE_BACKOFF_MS * 2 ** attempt;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  throw lastError;
}

const healthKitService = new HealthKitService();
const healthConnectService = new HealthConnectService();

export class HealthSyncService {
  /**
   * Returns true if the platform-specific health data provider is available.
   */
  async isAvailable(): Promise<boolean> {
    if (Platform.OS === 'ios') {
      return healthKitService.isAvailable();
    }
    if (Platform.OS === 'android') {
      return healthConnectService.isAvailable();
    }
    return false;
  }

  /**
   * Requests the necessary health data permissions from the OS.
   * Resolves when the permission dialog is dismissed (user may grant or deny).
   */
  async requestPermissions(): Promise<void> {
    if (Platform.OS === 'ios') {
      return healthKitService.requestPermissions();
    }
    if (Platform.OS === 'android') {
      return healthConnectService.requestPermissions();
    }
  }

  /**
   * Syncs all supported health metrics from the on-device store to the backend.
   * Uses MMKV-persisted cursors per platform to avoid re-uploading data.
   *
   * @param userId       UUID of the authenticated user
   * @param sourceId     UUID of the ConnectedSource record for this health platform
   * @param accessToken  Valid JWT access token for the API
   */
  async syncAll(userId: string, sourceId: string, accessToken: string): Promise<void> {
    if (Platform.OS === 'ios') {
      await withRetry(() => healthKitService.syncMetrics(userId, sourceId, accessToken));
    } else if (Platform.OS === 'android') {
      await withRetry(() => healthConnectService.syncMetrics(userId, sourceId, accessToken));
    }
  }

  /**
   * Registers a background AppState listener so that sync is triggered each time
   * the app becomes active (foreground). Calls syncAll on every activation.
   *
   * Returns an unsubscribe function to clean up the listener.
   */
  scheduleBackgroundSync(
    userId: string,
    sourceId: string,
    getAccessToken: () => string | null,
  ): () => void {
    const { AppState } = require('react-native');

    const handleChange = (nextState: string) => {
      if (nextState === 'active') {
        const token = getAccessToken();
        if (token) {
          this.syncAll(userId, sourceId, token).catch((err) => {
            console.warn('[HealthSync] Background sync failed:', err);
          });
        }
      }
    };

    const subscription = AppState.addEventListener('change', handleChange);
    return () => subscription.remove();
  }
}

/** Singleton export for use across the app */
export const healthSyncService = new HealthSyncService();
