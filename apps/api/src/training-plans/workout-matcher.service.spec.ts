import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { WorkoutMatcherService } from './workout-matcher.service';
import { CompletedWorkoutLogEntity } from './entities/completed-workout-log.entity';
import { TrainingPlanSubscriptionEntity } from './entities/training-plan-subscription.entity';

const mockLogRepo = {
  findOne: jest.fn(),
  save: jest.fn(),
  find: jest.fn(),
};
const mockSubRepo = {
  find: jest.fn(),
  save: jest.fn(),
};

describe('WorkoutMatcherService', () => {
  let service: WorkoutMatcherService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WorkoutMatcherService,
        { provide: getRepositoryToken(CompletedWorkoutLogEntity), useValue: mockLogRepo },
        { provide: getRepositoryToken(TrainingPlanSubscriptionEntity), useValue: mockSubRepo },
      ],
    }).compile();
    service = module.get(WorkoutMatcherService);
  });

  describe('matchActivity', () => {
    const baseActivity = {
      id: 'act-1',
      user_id: 'user-1',
      type: 'run',
      started_at: new Date('2024-01-08T08:00:00Z'),
      duration_seconds: 1800,
    };

    const activeSubs = [
      {
        id: 'sub-1',
        user_id: 'user-1',
        start_date: '2024-01-01',
        status: 'active',
        plan: {
          workouts: [
            {
              id: 'pw-1',
              day_offset: 7,
              workout_type: 'run',
              target_duration_minutes: 30,
            },
          ],
        },
      },
    ];

    it('should create a completed log when activity matches a planned workout', async () => {
      mockSubRepo.find.mockResolvedValue(activeSubs);
      mockLogRepo.findOne.mockResolvedValue(null);
      mockLogRepo.save.mockResolvedValue({ id: 'log-1' });
      mockSubRepo.save.mockResolvedValue({});

      const result = await service.matchActivity(baseActivity as any);
      expect(result).not.toBeNull();
      expect(mockLogRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'completed', activity_id: 'act-1' }),
      );
    });

    it('should not match if activity type differs', async () => {
      const swimActivity = { ...baseActivity, type: 'swim' };
      mockSubRepo.find.mockResolvedValue(activeSubs);
      const result = await service.matchActivity(swimActivity as any);
      expect(result).toBeNull();
      expect(mockLogRepo.save).not.toHaveBeenCalled();
    });

    it('should not match if date is outside plan range', async () => {
      const laterActivity = { ...baseActivity, started_at: new Date('2024-09-01T08:00:00Z') };
      mockSubRepo.find.mockResolvedValue(activeSubs);
      const result = await service.matchActivity(laterActivity as any);
      expect(result).toBeNull();
    });

    it('should not duplicate a log if one already exists for the planned workout', async () => {
      mockSubRepo.find.mockResolvedValue(activeSubs);
      mockLogRepo.findOne.mockResolvedValue({ id: 'log-existing', status: 'completed' });
      const result = await service.matchActivity(baseActivity as any);
      expect(result).toBeNull();
      expect(mockLogRepo.save).not.toHaveBeenCalled();
    });

    it('should return null when no active subscriptions exist', async () => {
      mockSubRepo.find.mockResolvedValue([]);
      const result = await service.matchActivity(baseActivity as any);
      expect(result).toBeNull();
    });
  });

  describe('computeCompliancePct', () => {
    it('should return 100 when actual >= target duration', () => {
      const pct = service.computeCompliancePct({ target_duration_minutes: 30 } as any, 1800);
      expect(pct).toBe(100);
    });

    it('should return 100 when actual exactly matches target', () => {
      const pct = service.computeCompliancePct({ target_duration_minutes: 30 } as any, 1800);
      expect(pct).toBe(100);
    });

    it('should return proportional pct when actual < target', () => {
      const pct = service.computeCompliancePct({ target_duration_minutes: 60 } as any, 1800);
      expect(pct).toBeCloseTo(50, 0);
    });

    it('should return 100 when target_duration_minutes is null', () => {
      const pct = service.computeCompliancePct({ target_duration_minutes: null } as any, 0);
      expect(pct).toBe(100);
    });

    it('should cap at 100 when over-duration', () => {
      const pct = service.computeCompliancePct({ target_duration_minutes: 30 } as any, 9000);
      expect(pct).toBe(100);
    });
  });

  describe('computeSubscriptionCompletion', () => {
    it('should return 0 when no logs exist', async () => {
      mockLogRepo.find.mockResolvedValue([]);
      const pct = await service.computeSubscriptionCompletion('sub-1', 10);
      expect(pct).toBe(0);
    });

    it('should return 50 when half workouts completed', async () => {
      mockLogRepo.find.mockResolvedValue([
        { status: 'completed' },
        { status: 'completed' },
        { status: 'missed' },
        { status: 'missed' },
      ]);
      const pct = await service.computeSubscriptionCompletion('sub-1', 4);
      expect(pct).toBe(50);
    });

    it('should count skipped as non-completed', async () => {
      mockLogRepo.find.mockResolvedValue([
        { status: 'completed' },
        { status: 'skipped' },
      ]);
      const pct = await service.computeSubscriptionCompletion('sub-1', 2);
      expect(pct).toBe(50);
    });
  });
});
