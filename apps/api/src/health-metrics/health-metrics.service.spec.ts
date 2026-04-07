import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { HealthMetricsService } from './health-metrics.service';
import { HealthMetricEntity } from './entities/health-metric.entity';
import { HealthMetric } from '@fitnessplatform/types';

const mockRepository = () => ({
  createQueryBuilder: jest.fn(),
  find: jest.fn(),
  findOne: jest.fn(),
  save: jest.fn(),
  upsert: jest.fn(),
  query: jest.fn(),
  manager: { query: jest.fn() },
});

const mockDataSource = () => ({
  createQueryBuilder: jest.fn(),
  query: jest.fn(),
  manager: { query: jest.fn() },
});

const makeMetric = (overrides: Partial<HealthMetric> = {}): HealthMetric => ({
  time: new Date('2024-01-15T08:00:00Z').toISOString(),
  user_id: 'user-1',
  source_id: 'src-1',
  category: 'step_count',
  value: 8500,
  unit: 'steps',
  ...overrides,
});

describe('HealthMetricsService', () => {
  let service: HealthMetricsService;
  let repo: ReturnType<typeof mockRepository>;
  let dataSource: ReturnType<typeof mockDataSource>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HealthMetricsService,
        { provide: getRepositoryToken(HealthMetricEntity), useFactory: mockRepository },
        { provide: DataSource, useFactory: mockDataSource },
      ],
    }).compile();

    service = module.get<HealthMetricsService>(HealthMetricsService);
    repo = module.get(getRepositoryToken(HealthMetricEntity));
    dataSource = module.get(DataSource);
  });

  describe('batchUpsert', () => {
    it('should call manager.query with INSERT ... ON CONFLICT DO UPDATE', async () => {
      const metrics = [makeMetric(), makeMetric({ category: 'resting_heart_rate', value: 55, unit: 'bpm' })];
      dataSource.manager.query.mockResolvedValue([]);

      await service.batchUpsert(metrics);

      expect(dataSource.manager.query).toHaveBeenCalledTimes(1);
      const [sql, params] = dataSource.manager.query.mock.calls[0] as [string, unknown[]];
      expect(sql).toContain('INSERT INTO health_metrics');
      expect(sql).toContain('ON CONFLICT');
      expect(params).toBeDefined();
    });

    it('should handle empty batch without error', async () => {
      await expect(service.batchUpsert([])).resolves.not.toThrow();
      expect(dataSource.manager.query).not.toHaveBeenCalled();
    });

    it('should split large batches into chunks of max 500', async () => {
      const metrics = Array.from({ length: 1100 }, (_, i) =>
        makeMetric({ time: new Date(Date.now() + i * 1000).toISOString() }),
      );
      dataSource.manager.query.mockResolvedValue([]);

      await service.batchUpsert(metrics);

      // 1100 items = 3 chunks (500 + 500 + 100)
      expect(dataSource.manager.query).toHaveBeenCalledTimes(3);
    });

    it('should preserve all fields in the upsert query', async () => {
      const metric = makeMetric({ category: 'hrv_sdnn', value: 42, unit: 'ms' });
      dataSource.manager.query.mockResolvedValue([]);

      await service.batchUpsert([metric]);

      const [, params] = dataSource.manager.query.mock.calls[0] as [string, unknown[]];
      const flatParams = params as unknown[];
      expect(flatParams).toContain('user-1');
      expect(flatParams).toContain('hrv_sdnn');
      expect(flatParams).toContain(42);
    });
  });

  describe('getSummaryToday', () => {
    it('should return today summary with all 5 metric categories', async () => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      dataSource.manager.query
        .mockResolvedValueOnce([{ total: '8500' }])        // steps
        .mockResolvedValueOnce([{ total: '650' }])          // active_calories
        .mockResolvedValueOnce([{ avg: '58' }])             // resting_hr
        .mockResolvedValueOnce([{ duration: '420', deep: '90', light: '200', rem: '130' }])  // sleep
        .mockResolvedValueOnce([{ total_minutes: '45' }]);  // weekly_active_minutes

      const result = await service.getSummaryToday('user-1');

      expect(result).toMatchObject({
        steps: 8500,
        active_calories: 650,
        resting_hr: 58,
        sleep_duration_minutes: 420,
        weekly_active_minutes: 45,
      });
    });

    it('should return null values when no data exists for today', async () => {
      dataSource.manager.query.mockResolvedValue([{}]);

      const result = await service.getSummaryToday('user-1');

      expect(result.steps).toBeNull();
      expect(result.active_calories).toBeNull();
      expect(result.resting_hr).toBeNull();
    });
  });

  describe('getRange', () => {
    it('should query metrics between start and end dates for user', async () => {
      const metrics = [makeMetric(), makeMetric({ value: 7800 })];
      repo.find.mockResolvedValue(metrics);

      const start = new Date('2024-01-01');
      const end = new Date('2024-01-31');
      const result = await service.getRange('user-1', 'step_count', start, end);

      expect(repo.find).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ user_id: 'user-1', category: 'step_count' }),
        }),
      );
      expect(result).toHaveLength(2);
    });
  });
});
