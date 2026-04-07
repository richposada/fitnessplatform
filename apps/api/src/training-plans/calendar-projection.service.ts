import { Injectable } from '@nestjs/common';
import { PlannedWorkoutEntity } from './entities/planned-workout.entity';

export interface CalendarEntry {
  date: string;
  workout: PlannedWorkoutEntity;
}

@Injectable()
export class CalendarProjectionService {
  /**
   * Resolves a single day_offset from a subscription start_date to a calendar date string (YYYY-MM-DD).
   */
  projectDate(startDate: string, dayOffset: number): string {
    const d = new Date(startDate + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + dayOffset);
    return d.toISOString().slice(0, 10);
  }

  /**
   * Converts all PlannedWorkout entities to CalendarEntry objects sorted by date.
   */
  buildCalendar(startDate: string, workouts: PlannedWorkoutEntity[]): CalendarEntry[] {
    return workouts
      .map((w) => ({ date: this.projectDate(startDate, w.day_offset), workout: w }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  /**
   * Returns only calendar entries whose date falls within [from, to] inclusive (YYYY-MM-DD).
   */
  getWorkoutsInRange(
    startDate: string,
    workouts: PlannedWorkoutEntity[],
    from: string,
    to: string,
  ): CalendarEntry[] {
    return this.buildCalendar(startDate, workouts).filter(
      (e) => e.date >= from && e.date <= to,
    );
  }
}
