import { Test, TestingModule } from '@nestjs/testing';
import { CalendarProjectionService } from './calendar-projection.service';

describe('CalendarProjectionService', () => {
  let service: CalendarProjectionService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [CalendarProjectionService],
    }).compile();
    service = module.get(CalendarProjectionService);
  });

  describe('projectDate', () => {
    it('should return start_date for day_offset=0', () => {
      const result = service.projectDate('2024-01-01', 0);
      expect(result).toBe('2024-01-01');
    });

    it('should add day_offset to start_date', () => {
      const result = service.projectDate('2024-01-01', 6);
      expect(result).toBe('2024-01-07');
    });

    it('should handle month boundary correctly', () => {
      const result = service.projectDate('2024-01-30', 2);
      expect(result).toBe('2024-02-01');
    });

    it('should handle year boundary correctly', () => {
      const result = service.projectDate('2023-12-31', 1);
      expect(result).toBe('2024-01-01');
    });

    it('should handle 10-week plan (70 days offset)', () => {
      const result = service.projectDate('2024-01-01', 69);
      expect(result).toBe('2024-03-10');
    });

    it('should handle leap year correctly', () => {
      const result = service.projectDate('2024-02-28', 1);
      expect(result).toBe('2024-02-29');
    });
  });

  describe('buildCalendar', () => {
    const workouts = [
      { day_offset: 0, name: 'Easy Run' },
      { day_offset: 2, name: 'Interval' },
      { day_offset: 6, name: 'Long Run' },
    ];

    it('should produce calendar entries with correct dates', () => {
      const calendar = service.buildCalendar('2024-01-01', workouts as any);
      expect(calendar[0].date).toBe('2024-01-01');
      expect(calendar[1].date).toBe('2024-01-03');
      expect(calendar[2].date).toBe('2024-01-07');
    });

    it('should preserve workout fields in entries', () => {
      const calendar = service.buildCalendar('2024-06-01', workouts as any);
      expect(calendar[0].workout.name).toBe('Easy Run');
      expect(calendar[2].workout.name).toBe('Long Run');
    });

    it('should return empty array for empty workout list', () => {
      expect(service.buildCalendar('2024-01-01', [])).toEqual([]);
    });

    it('should sort entries by date ascending', () => {
      const unsorted = [
        { day_offset: 6, name: 'Long' },
        { day_offset: 0, name: 'Rest' },
        { day_offset: 3, name: 'Mid' },
      ];
      const calendar = service.buildCalendar('2024-01-01', unsorted as any);
      const dates = calendar.map((e) => e.date);
      expect(dates).toEqual([...dates].sort());
    });
  });

  describe('getWorkoutsInRange', () => {
    const workouts = [
      { day_offset: 0 },
      { day_offset: 3 },
      { day_offset: 7 },
      { day_offset: 14 },
    ];

    it('should return workouts within date range inclusive', () => {
      const result = service.getWorkoutsInRange('2024-01-01', workouts as any, '2024-01-01', '2024-01-08');
      expect(result).toHaveLength(3);
    });

    it('should exclude workouts outside range', () => {
      const result = service.getWorkoutsInRange('2024-01-01', workouts as any, '2024-01-10', '2024-01-20');
      expect(result).toHaveLength(1);
    });

    it('should return empty if range has no matching workouts', () => {
      const result = service.getWorkoutsInRange('2024-01-01', workouts as any, '2024-02-01', '2024-02-28');
      expect(result).toHaveLength(0);
    });
  });
});
