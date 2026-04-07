import { Test, TestingModule } from '@nestjs/testing';
import { ActivityDedupService } from './activity-dedup.service';
import { Activity } from '@fitnessplatform/types';

describe('ActivityDedupService', () => {
  let service: ActivityDedupService;

  const baseActivity = (overrides: Partial<Activity> = {}): Activity => ({
    id: 'act-1',
    user_id: 'user-1',
    source_id: 'src-1',
    external_id: 'ext-1',
    type: 'run',
    name: 'Morning Run',
    started_at: new Date('2024-01-15T07:00:00Z').toISOString(),
    ended_at: new Date('2024-01-15T08:00:00Z').toISOString(),
    duration_seconds: 3600,
    moving_time_seconds: 3500,
    distance_meters: 10000,
    elevation_gain_meters: 50,
    calories_active: 600,
    avg_heart_rate_bpm: 155,
    max_heart_rate_bpm: 175,
    avg_power_watts: null,
    normalized_power_watts: null,
    avg_cadence_rpm: 90,
    avg_pace_sec_per_km: 360,
    tss: null,
    has_gps_route: true,
    has_power_data: false,
    notes: null,
    is_manual: false,
    created_at: new Date().toISOString(),
    ...overrides,
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ActivityDedupService],
    }).compile();

    service = module.get<ActivityDedupService>(ActivityDedupService);
  });

  describe('isDuplicate', () => {
    it('should return true for activities within ±2 min and ±5% duration', () => {
      const a = baseActivity({ started_at: new Date('2024-01-15T07:00:00Z').toISOString(), duration_seconds: 3600 });
      const b = baseActivity({
        id: 'act-2',
        source_id: 'src-2',
        external_id: 'ext-2',
        started_at: new Date('2024-01-15T07:01:30Z').toISOString(), // 90s difference
        duration_seconds: 3650, // within 5% of 3600
      });

      expect(service.isDuplicate(a, b)).toBe(true);
    });

    it('should return false if start time differs by more than 2 minutes', () => {
      const a = baseActivity({ started_at: new Date('2024-01-15T07:00:00Z').toISOString(), duration_seconds: 3600 });
      const b = baseActivity({
        id: 'act-2',
        source_id: 'src-2',
        started_at: new Date('2024-01-15T07:03:00Z').toISOString(), // 3 min difference
        duration_seconds: 3600,
      });

      expect(service.isDuplicate(a, b)).toBe(false);
    });

    it('should return false if duration differs by more than 5%', () => {
      const a = baseActivity({ started_at: new Date('2024-01-15T07:00:00Z').toISOString(), duration_seconds: 3600 });
      const b = baseActivity({
        id: 'act-2',
        source_id: 'src-2',
        started_at: new Date('2024-01-15T07:00:30Z').toISOString(),
        duration_seconds: 3800, // >5% of 3600 (3600 * 1.055 = 3798)
      });

      expect(service.isDuplicate(a, b)).toBe(false);
    });

    it('should return false if user IDs differ', () => {
      const a = baseActivity({ user_id: 'user-1' });
      const b = baseActivity({ id: 'act-2', source_id: 'src-2', user_id: 'user-2' });

      expect(service.isDuplicate(a, b)).toBe(false);
    });

    it('should return false if activity types differ', () => {
      const a = baseActivity({ type: 'run' });
      const b = baseActivity({ id: 'act-2', source_id: 'src-2', type: 'ride' });

      expect(service.isDuplicate(a, b)).toBe(false);
    });

    it('should return true for activities with exactly ±2 min boundary (inclusive)', () => {
      const a = baseActivity({ started_at: new Date('2024-01-15T07:00:00Z').toISOString(), duration_seconds: 3600 });
      const b = baseActivity({
        id: 'act-2',
        source_id: 'src-2',
        started_at: new Date('2024-01-15T07:02:00Z').toISOString(), // exactly 120s
        duration_seconds: 3600,
      });

      expect(service.isDuplicate(a, b)).toBe(true);
    });

    it('should return true for activities with exactly 5% duration boundary (inclusive)', () => {
      const a = baseActivity({ duration_seconds: 3600 });
      const b = baseActivity({
        id: 'act-2',
        source_id: 'src-2',
        duration_seconds: 3780, // exactly 5% of 3600
      });

      expect(service.isDuplicate(a, b)).toBe(true);
    });
  });

  describe('selectRicher', () => {
    it('should select activity with more non-null fields', () => {
      const poor = baseActivity({
        id: 'act-poor',
        avg_power_watts: null,
        normalized_power_watts: null,
        tss: null,
        elevation_gain_meters: null,
        calories_active: null,
      });
      const rich = baseActivity({
        id: 'act-rich',
        avg_power_watts: 220,
        normalized_power_watts: 225,
        tss: 85.5,
        elevation_gain_meters: 150,
        calories_active: 700,
      });

      expect(service.selectRicher(poor, rich)).toBe(rich);
    });

    it('should return the first activity when both have equal non-null fields', () => {
      const a = baseActivity({ id: 'act-a' });
      const b = baseActivity({ id: 'act-b' });

      expect(service.selectRicher(a, b)).toBe(a);
    });

    it('should count non-null metric fields only, not identity fields', () => {
      // id, user_id, source_id, external_id, type, name should not count
      const withId = baseActivity({
        id: 'act-a',
        source_id: 'src-a',
        external_id: 'ext-a',
        avg_power_watts: null,
        tss: null,
      });
      const withMetrics = baseActivity({
        id: 'act-b',
        source_id: 'src-b',
        external_id: 'ext-b',
        avg_power_watts: 200,
        tss: 75,
      });

      expect(service.selectRicher(withId, withMetrics)).toBe(withMetrics);
    });
  });

  describe('deduplicateList', () => {
    it('should collapse duplicate activities into one canonical record', () => {
      const act1 = baseActivity({ id: 'act-1', source_id: 'src-strava' });
      const act2 = baseActivity({
        id: 'act-2',
        source_id: 'src-healthkit',
        started_at: new Date('2024-01-15T07:00:45Z').toISOString(),
        duration_seconds: 3610,
      });

      const result = service.deduplicateList([act1, act2]);
      expect(result).toHaveLength(1);
    });

    it('should preserve all non-duplicate activities', () => {
      const act1 = baseActivity({ id: 'act-1', started_at: new Date('2024-01-15T07:00:00Z').toISOString() });
      const act2 = baseActivity({
        id: 'act-2',
        started_at: new Date('2024-01-16T07:00:00Z').toISOString(), // different day
        duration_seconds: 3600,
      });

      const result = service.deduplicateList([act1, act2]);
      expect(result).toHaveLength(2);
    });

    it('should select the richer activity when deduplicating', () => {
      const stravaAct = baseActivity({
        id: 'strava-1',
        source_id: 'src-strava',
        avg_power_watts: 220,
        normalized_power_watts: 225,
        tss: 88,
      });
      const healthkitAct = baseActivity({
        id: 'hk-1',
        source_id: 'src-healthkit',
        started_at: new Date('2024-01-15T07:00:30Z').toISOString(),
        avg_power_watts: null,
        normalized_power_watts: null,
        tss: null,
      });

      const result = service.deduplicateList([healthkitAct, stravaAct]);
      expect(result).toHaveLength(1);
      expect(result[0]!.id).toBe('strava-1');
    });

    it('should handle empty list', () => {
      expect(service.deduplicateList([])).toEqual([]);
    });

    it('should handle single activity', () => {
      const act = baseActivity();
      expect(service.deduplicateList([act])).toEqual([act]);
    });

    it('should handle 3-way duplicates by selecting richest', () => {
      const base = { started_at: new Date('2024-01-15T07:00:00Z').toISOString(), duration_seconds: 3600 };
      const sparse = baseActivity({ id: 'a', ...base, avg_power_watts: null, tss: null, distance_meters: null });
      const medium = baseActivity({ id: 'b', ...base, avg_power_watts: 180, tss: 60, distance_meters: null });
      const richest = baseActivity({ id: 'c', ...base, avg_power_watts: 180, tss: 60, distance_meters: 9500 });

      const result = service.deduplicateList([sparse, medium, richest]);
      expect(result).toHaveLength(1);
      expect(result[0]!.id).toBe('c');
    });
  });
});
