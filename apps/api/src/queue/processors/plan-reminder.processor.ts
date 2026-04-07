import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TrainingPlanSubscriptionEntity } from '../../training-plans/entities/training-plan-subscription.entity';
import { PlannedWorkoutEntity } from '../../training-plans/entities/planned-workout.entity';
import { CalendarProjectionService } from '../../training-plans/calendar-projection.service';
import { NotificationsService } from '../../notifications/notifications.service';

export const PLAN_REMINDER_QUEUE = 'plan-reminder';
export const PLAN_REMINDER_JOB = 'check-tomorrow-workouts';

interface PlanReminderJobData {
  user_id: string;
  subscription_id: string;
  tomorrow: string;
}

@Processor(PLAN_REMINDER_QUEUE)
export class PlanReminderProcessor extends WorkerHost {
  private readonly logger = new Logger(PlanReminderProcessor.name);

  constructor(
    @InjectRepository(TrainingPlanSubscriptionEntity)
    private readonly subRepo: Repository<TrainingPlanSubscriptionEntity>,
    @InjectRepository(PlannedWorkoutEntity)
    private readonly workoutRepo: Repository<PlannedWorkoutEntity>,
    private readonly calendarSvc: CalendarProjectionService,
    private readonly notificationsService: NotificationsService,
  ) {
    super();
  }

  async process(job: Job<PlanReminderJobData>): Promise<void> {
    const { user_id, subscription_id, tomorrow } = job.data;
    this.logger.log(`Checking tomorrow's workouts for user ${user_id}`);

    const sub = await this.subRepo.findOne({ where: { id: subscription_id, user_id, status: 'active' } });
    if (!sub) return;

    const workouts = await this.workoutRepo.find({ where: { plan_id: sub.plan_id } });
    const tomorrowEntries = this.calendarSvc.getWorkoutsInRange(sub.start_date, workouts, tomorrow, tomorrow);

    if (tomorrowEntries.length === 0) return;

    const workoutNames = tomorrowEntries.map((e) => e.workout.name).join(', ');
    const body = tomorrowEntries.length === 1
      ? `Tomorrow: ${tomorrowEntries[0].workout.name}`
      : `Tomorrow you have ${tomorrowEntries.length} workouts: ${workoutNames}`;

    try {
      await this.notificationsService.sendToUser(
        user_id,
        { title: 'Training Reminder', body },
        'plan_reminders',
      );
    } catch (err) {
      this.logger.warn(`Could not send plan reminder to user ${user_id}: ${(err as Error).message}`);
    }
  }
}
