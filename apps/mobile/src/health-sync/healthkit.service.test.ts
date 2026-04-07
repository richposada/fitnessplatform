/**
 * Unit tests for HealthKitService
 * Mocks react-native-health to verify metric batching and anchored queries
 */

import { HealthKitService } from './healthkit.service';

// Mock react-native-health
jest.mock('react-native-health', () => ({
  default: {
    initStepCountObserver: jest.fn(),
    getStepCount: jest.fn(),
    getHeartRateSamples: jest.fn(),
    getSleepSamples: jest.fn(),
    getWorkoutSamples: jest.fn(),
    getRestingHeartRate: jest.fn(),
    getActiveEnergyBurned: jest.fn(),
    getHrvSdnnSamples: jest.fn(),
    getSpo2Samples: jest.fn(),
    getBodyMassSamples: jest.fn(),
    isAvailable: jest.fn(),
    initHealthKit: jest.fn(),
    Constants: {
      Permissions: {
        HeartRate: 'HKQuantityTypeIdentifierHeartRate',
        StepCount: 'HKQuantityTypeIdentifierStepCount',
        ActiveEnergyBurned: 'HKQuantityTypeIdentifierActiveEnergyBurned',
        SleepAnalysis: 'HKCategoryTypeIdentifierSleepAnalysis',
        RestingHeartRate: 'HKQuantityTypeIdentifierRestingHeartRate',
        HRVariabilitySDNN: 'HKQuantityTypeIdentifierHeartRateVariabilitySDNN',
        OxygenSaturation: 'HKQuantityTypeIdentifierOxygenSaturation',
        BodyMass: 'HKQuantityTypeIdentifierBodyMass',
        Workout: 'HKWorkoutTypeIdentifier',
      },
    },
  },
  HKWorkout: {},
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

import AppleHealthKit from 'react-native-health';

describe('HealthKitService', () => {
  let service: HealthKitService;

  const mockStepSamples = [
    { value: 3200, startDate: '2024-01-15T07:00:00.000Z', endDate: '2024-01-15T12:00:00.000Z' },
    { value: 2800, startDate: '2024-01-15T12:00:00.000Z', endDate: '2024-01-15T17:00:00.000Z' },
    { value: 2500, startDate: '2024-01-15T17:00:00.000Z', endDate: '2024-01-15T22:00:00.000Z' },
  ];

  const mockHrSamples = [
    { value: 68, startDate: '2024-01-15T07:00:00.000Z', endDate: '2024-01-15T07:01:00.000Z' },
    { value: 145, startDate: '2024-01-15T08:00:00.000Z', endDate: '2024-01-15T08:01:00.000Z' },
  ];

  const mockSleepSamples = [
    {
      value: 'ASLEEP',
      startDate: '2024-01-15T23:00:00.000Z',
      endDate: '2024-01-16T07:00:00.000Z',
    },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    service = new HealthKitService();
    (AppleHealthKit.getStepCount as jest.Mock).mockImplementation((opts, cb) => cb(null, mockStepSamples));
    (AppleHealthKit.getHeartRateSamples as jest.Mock).mockImplementation((opts, cb) => cb(null, mockHrSamples));
    (AppleHealthKit.getSleepSamples as jest.Mock).mockImplementation((opts, cb) => cb(null, mockSleepSamples));
    (AppleHealthKit.getRestingHeartRate as jest.Mock).mockImplementation((opts, cb) => cb(null, []));
    (AppleHealthKit.getActiveEnergyBurned as jest.Mock).mockImplementation((opts, cb) => cb(null, []));
    (AppleHealthKit.getHrvSdnnSamples as jest.Mock).mockImplementation((opts, cb) => cb(null, []));
  });

  describe('syncMetrics', () => {
    it('should batch step count metrics for API upload', async () => {
      await service.syncMetrics('user-1', 'src-1', 'access-token');

      expect(mockApiPost).toHaveBeenCalledWith(
        '/health-metrics',
        expect.objectContaining({
          method: 'POST',
          body: expect.any(String),
        }),
        'access-token',
      );

      const body = JSON.parse(
        (mockApiPost.mock.calls.find(([url]: [string]) => url === '/health-metrics')?.[1] as { body: string })?.body ?? '{}',
      );
      const stepMetrics = (body.metrics as Array<{ category: string }>).filter(m => m.category === 'step_count');
      expect(stepMetrics.length).toBe(3);
    });

    it('should include heart rate metrics in batch', async () => {
      await service.syncMetrics('user-1', 'src-1', 'access-token');

      const call = mockApiPost.mock.calls.find(([url]: [string]) => url === '/health-metrics');
      const body = JSON.parse((call?.[1] as { body: string })?.body ?? '{}');
      const hrMetrics = (body.metrics as Array<{ category: string }>).filter(m => m.category === 'heart_rate');
      expect(hrMetrics.length).toBe(2);
    });

    it('should persist cursor anchor after successful sync', async () => {
      const { MMKV } = require('react-native-mmkv');
      const mockMMKV = new MMKV();

      await service.syncMetrics('user-1', 'src-1', 'access-token');

      expect(mockMMKV.set).toHaveBeenCalled();
    });

    it('should use stored cursor for incremental sync', async () => {
      const { MMKV } = require('react-native-mmkv');
      const mockMMKV = new MMKV();
      mockMMKV.getString.mockReturnValue('2024-01-14T00:00:00.000Z');

      await service.syncMetrics('user-1', 'src-1', 'access-token');

      // Should call HealthKit with startDate after the cursor
      const stepCallOpts = (AppleHealthKit.getStepCount as jest.Mock).mock.calls[0]?.[0] as { startDate: string };
      expect(new Date(stepCallOpts?.startDate).toISOString()).toBe('2024-01-14T00:00:00.000Z');
    });

    it('should not call API when no new metrics are available', async () => {
      (AppleHealthKit.getStepCount as jest.Mock).mockImplementation((opts, cb) => cb(null, []));
      (AppleHealthKit.getHeartRateSamples as jest.Mock).mockImplementation((opts, cb) => cb(null, []));
      (AppleHealthKit.getSleepSamples as jest.Mock).mockImplementation((opts, cb) => cb(null, []));

      await service.syncMetrics('user-1', 'src-1', 'access-token');

      expect(mockApiPost).not.toHaveBeenCalled();
    });

    it('should handle HealthKit errors gracefully without crashing', async () => {
      (AppleHealthKit.getStepCount as jest.Mock).mockImplementation((opts, cb) => cb(new Error('Permission denied'), null));

      await expect(service.syncMetrics('user-1', 'src-1', 'access-token')).resolves.not.toThrow();
    });
  });

  describe('isAvailable', () => {
    it('should resolve true when HealthKit is available', async () => {
      (AppleHealthKit.isAvailable as jest.Mock).mockImplementation((cb) => cb(null, true));

      const result = await service.isAvailable();
      expect(result).toBe(true);
    });

    it('should resolve false when HealthKit is not available', async () => {
      (AppleHealthKit.isAvailable as jest.Mock).mockImplementation((cb) => cb(null, false));

      const result = await service.isAvailable();
      expect(result).toBe(false);
    });
  });
});
