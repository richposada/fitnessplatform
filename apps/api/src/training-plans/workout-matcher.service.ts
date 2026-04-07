import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CompletedWorkoutLogEntity } from './entities/completed-workout-log.entity';
import { TrainingPlanSubscriptionEntity } from './entities/training-plan-subscription.entity';
import { ActivityEntity } from '../activities/entities/activity.entity';
import { CalendarProjectionService } from './calendar-projection.service';
import { PlannedWorkoutEntity } from './entities/planned-workout.entity';
import { InjectRepository as IR } from '@nestjs/typeorm';

/** Duration tolerance: ±25% of target considered a match */
const DURATION_TOLERANCE = 0.25;

@Injectable()
export class WorkoutMatcherService {
  constructor(
    @InjectRepository(CompletedWorkoutLogEntity)
    private readonly logRepo: Repository<CompletedWorkoutLogEntity>,
    @InjectRepository(TrainingPlanSubscriptionEntity)
    private readonly subRepo: Repository<TrainingPlanSubscriptionEntity>,
  ) {}

  /**
   * Finds a matching planned workout for the given activity and creates/updates a CompletedWorkoutLog.
   * Returns the log entity or null if no match found.
   */
  async matchActivity(activity: ActivityEntity): Promise<CompletedWorkoutLogEntity | null> {
    const subs = await this.subRepo.find({
      where: { user_id: activity.user_id, status: 'active' },
      relations: ['plan'],
    });

    if (subs.length === 0) return null;

    const activityDate = activity.started_at.toISOString().slice(0, 10);
    const activityType = this._normalizeType(activity.type);

    for (const sub of subs) {
      if (!sub.plan) continue;

      // Load workouts via plan relation (accessed via sub.plan.id)
      const workouts: PlannedWorkoutEntity[] = (sub.plan as any).workouts ?? [];

      for (const workout of workouts) {
        const workoutType = this._normalizeType(workout.workout_type);
        if (workoutType !== activityType) continue;

        const scheduledDate = this._projectDate(sub.start_date, workout.day_offset);
        if (scheduledDate !== activityDate) continue;

        // Check for existing log
        const existing = await this.logRepo.findOne({
          where: { subscription_id: sub.id, planned_workout_id: workout.id },
        });
        if (existing) return null;

        const compliance_pct = this.computeCompliancePct(workout, activity.duration_seconds);

        const log = this.logRepo.create({
          subscription_id: sub.id,
          planned_workout_id: workout.id,
          activity_id: activity.id,
          scheduled_date: scheduledDate,
          status: 'completed',
          compliance_pct,
        });
        return this.logRepo.save(log);
      }
    }

    return null;
  }

  /**
   * Computes how closely the actual duration matches the planned target (0–100).
   */
  computeCompliancePct(workout: PlannedWorkoutEntity, actualDurationSeconds: number): number {
    if (!workout.target_duration_minutes) return 100;
    const targetSeconds = workout.target_duration_minutes * 60;
    const ratio = actualDurationSeconds / targetSeconds;
    return Math.min(100, Math.round(ratio * 100));
  }

  /**
   * Computes the overall completion percentage for a subscription.
   */
  async computeSubscriptionCompletion(subscriptionId: string, totalWorkouts: number): Promise<number> {
    if (totalWorkouts === 0) return 0;
    const logs = await this.logRepo.find({ where: { subscription_id: subscriptionId } });
    const completed = logs.filter((l) => l.status === 'completed').length;
    return Math.round((completed / totalWorkouts) * 100);
  }

  private _normalizeType(type: string): string {
    const map: Record<string, string> = {
      ride: 'cycle',
      cycle: 'cycle',
      run: 'run',
      swim: 'swim',
      walk: 'walk',
      hike: 'walk',
      strength: 'strength',
      yoga: 'yoga',
      other: 'other',
    };
    return map[type.toLowerCase()] ?? type.toLowerCase();
  }

  private _projectDate(startDate: string, dayOffset: number): string {
    const d = new Date(startDate + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + dayOffset);
    return d.toISOString().slice(0, 10);
  }
}
