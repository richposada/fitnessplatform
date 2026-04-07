/**
 * Unit tests for HealthConnectService  
 * Mocks react-native-health-connect to verify permission checks, data reads, and batching
 */

import { HealthConnectService } from './health-connect.service';

// Mock react-native-health-connect
jest.mock('react-native-health-connect', () => ({
  initialize: jest.fn().mockResolvedValue(true),
  getSdkStatus: jest.fn(),
  requestPermission: jest.fn(),
  readRecords: jest.fn(),
  getGrantedPermissions: jest.fn(),
  openHealthConnectSettings: jest.fn(),
  SdkAvailabilityStatus: {
    SDK_AVAILABLE: 3,
    SDK_UNAVAILABLE: 1,
    SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED: 2,
  },
}));

// Mock MMKV for cursor persistence
jest.mock('react-native-mmkv', () => ({
  MMKV: jest.fn().mockImplementation(() => ({
    getString: jest.fn().mockReturnValue(null),
    set: jest.fn(),
  })),
}));

const mockApiPost = jest.fn().mockResolvedValue({ ok: true });
jest.mock('../../lib/api', () => ({
  apiFetch: mockApiPost,
}));

import {
  initialize,
  getSdkStatus,
  requestPermission,
  readRecords,
  getGrantedPermissions,
} from 'react-native-health-connect';

describe('HealthConnectService', () => {
  let service: HealthConnectService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new HealthConnectService();

    (getSdkStatus as jest.Mock).mockResolvedValue(3); // SDK_AVAILABLE
    (getGrantedPermissions as jest.Mock).mockResolvedValue([
      { recordType: 'Steps' },
      { recordType: 'HeartRate' },
      { recordType: 'SleepSession' },
      { recordType: 'ActiveCaloriesBurned' },
      { recordType: 'RestingHeartRate' },
    ]);
  });

  describe('isAvailable', () => {
    it('should return true when SDK status is SDK_AVAILABLE (3)', async () => {
      (getSdkStatus as jest.Mock).mockResolvedValue(3);
      const result = await service.isAvailable();
      expect(result).toBe(true);
    });

    it('should return false when SDK status is SDK_UNAVAILABLE (1)', async () => {
      (getSdkStatus as jest.Mock).mockResolvedValue(1);
      const result = await service.isAvailable();
      expect(result).toBe(false);
    });

    it('should return false when SDK needs provider update (2)', async () => {
      (getSdkStatus as jest.Mock).mockResolvedValue(2);
      const result = await service.isAvailable();
      expect(result).toBe(false);
    });
  });

  describe('hasPermissions', () => {
    it('should return true when all required permissions are granted', async () => {
      const result = await service.hasPermissions();
      expect(result).toBe(true);
    });

    it('should return false when permissions are missing', async () => {
      (getGrantedPermissions as jest.Mock).mockResolvedValue([
        { recordType: 'Steps' },
        // Missing HeartRate, SleepSession etc.
      ]);

      const result = await service.hasPermissions();
      expect(result).toBe(false);
    });
  });

  describe('syncMetrics', () => {
    beforeEach(() => {
      (readRecords as jest.Mock).mockImplementation((recordType: string) => {
        const data: Record<string, unknown[]> = {
          Steps: [
            {
              count: 8500,
              startTime: '2024-01-15T00:00:00Z',
              endTime: '2024-01-15T23:59:59Z',
              metadata: { id: 'steps-1' },
            },
          ],
          HeartRate: [
            {
              samples: [
                { beatsPerMinute: 68, time: '2024-01-15T07:30:00Z' },
                { beatsPerMinute: 155, time: '2024-01-15T08:30:00Z' },
              ],
              startTime: '2024-01-15T07:00:00Z',
              endTime: '2024-01-15T09:00:00Z',
              metadata: { id: 'hr-1' },
            },
          ],
          SleepSession: [
            {
              startTime: '2024-01-15T22:00:00Z',
              endTime: '2024-01-16T06:30:00Z',
              stages: [
                { stage: 4, startTime: '2024-01-15T22:00:00Z', endTime: '2024-01-16T00:00:00Z' },
                { stage: 2, startTime: '2024-01-16T00:00:00Z', endTime: '2024-01-16T06:30:00Z' },
              ],
              metadata: { id: 'sleep-1' },
            },
          ],
          ActiveCaloriesBurned: [
            {
              energy: { inKilocalories: 450 },
              startTime: '2024-01-15T00:00:00Z',
              endTime: '2024-01-15T23:59:59Z',
              metadata: { id: 'cal-1' },
            },
          ],
          RestingHeartRate: [
            {
              beatsPerMinute: 55,
              time: '2024-01-15T06:00:00Z',
              metadata: { id: 'rhr-1' },
            },
          ],
        };
        return Promise.resolve({ records: data[recordType] ?? [] });
      });
    });

    it('should read all required record types from Health Connect', async () => {
      await service.syncMetrics('user-1', 'src-1', 'access-token');

      expect(readRecords).toHaveBeenCalledWith('Steps', expect.any(Object));
      expect(readRecords).toHaveBeenCalledWith('HeartRate', expect.any(Object));
      expect(readRecords).toHaveBeenCalledWith('SleepSession', expect.any(Object));
      expect(readRecords).toHaveBeenCalledWith('ActiveCaloriesBurned', expect.any(Object));
      expect(readRecords).toHaveBeenCalledWith('RestingHeartRate', expect.any(Object));
    });

    it('should batch all metrics into a single API call', async () => {
      await service.syncMetrics('user-1', 'src-1', 'access-token');

      expect(mockApiPost).toHaveBeenCalledTimes(1);
      expect(mockApiPost).toHaveBeenCalledWith(
        '/health-metrics',
        expect.objectContaining({ method: 'POST' }),
        'access-token',
      );
    });

    it('should transform Steps records to step_count metrics', async () => {
      await service.syncMetrics('user-1', 'src-1', 'access-token');

      const body = JSON.parse((mockApiPost.mock.calls[0]?.[1] as { body: string })?.body ?? '{}');
      const stepMetric = (body.metrics as Array<{ category: string; value: number }>).find(m => m.category === 'step_count');
      expect(stepMetric).toBeDefined();
      expect(stepMetric!.value).toBe(8500);
    });

    it('should transform HeartRate samples to individual heart_rate metrics', async () => {
      await service.syncMetrics('user-1', 'src-1', 'access-token');

      const body = JSON.parse((mockApiPost.mock.calls[0]?.[1] as { body: string })?.body ?? '{}');
      const hrMetrics = (body.metrics as Array<{ category: string }>).filter(m => m.category === 'heart_rate');
      expect(hrMetrics.length).toBe(2); // 2 samples from mock
    });

    it('should persist sync cursor after successful sync', async () => {
      const { MMKV } = require('react-native-mmkv');
      const mmkv = new MMKV();

      await service.syncMetrics('user-1', 'src-1', 'access-token');

      expect(mmkv.set).toHaveBeenCalled();
    });

    it('should use stored cursor for incremental sync', async () => {
      const { MMKV } = require('react-native-mmkv');
      const mmkv = new MMKV();
      mmkv.getString.mockReturnValue('2024-01-14T00:00:00.000Z');

      await service.syncMetrics('user-1', 'src-1', 'access-token');

      const readCallArgs = (readRecords as jest.Mock).mock.calls[0]?.[1] as { timeRangeFilter: { startTime: string } };
      expect(readCallArgs?.timeRangeFilter?.startTime).toBe('2024-01-14T00:00:00.000Z');
    });

    it('should skip API call when no new data is available', async () => {
      (readRecords as jest.Mock).mockResolvedValue({ records: [] });

      await service.syncMetrics('user-1', 'src-1', 'access-token');

      expect(mockApiPost).not.toHaveBeenCalled();
    });

    it('should handle SDK unavailable gracefully', async () => {
      (getSdkStatus as jest.Mock).mockResolvedValue(1);

      await expect(service.syncMetrics('user-1', 'src-1', 'access-token')).resolves.not.toThrow();
      expect(mockApiPost).not.toHaveBeenCalled();
    });
  });

  describe('requestPermissions', () => {
    it('should call requestPermission with all required types', async () => {
      (requestPermission as jest.Mock).mockResolvedValue([]);
      await service.requestPermissions();

      expect(requestPermission).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ recordType: 'Steps' }),
          expect.objectContaining({ recordType: 'HeartRate' }),
          expect.objectContaining({ recordType: 'SleepSession' }),
        ]),
      );
    });
  });
});
