import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bullmq';
import { AuthModule } from '../auth/auth.module';
import { TrainingPlanEntity } from './entities/training-plan.entity';
import { PlannedWorkoutEntity } from './entities/planned-workout.entity';
import { TrainingPlanSubscriptionEntity } from './entities/training-plan-subscription.entity';
import { CompletedWorkoutLogEntity } from './entities/completed-workout-log.entity';
import { TrainingPlansService } from './training-plans.service';
import { CalendarProjectionService } from './calendar-projection.service';
import { WorkoutMatcherService } from './workout-matcher.service';
import { TrainingPlansController } from './training-plans.controller';
import { SubscriptionsController } from './subscriptions.controller';
import { PlanReminderProcessor, PLAN_REMINDER_QUEUE } from '../queue/processors/plan-reminder.processor';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [
    AuthModule,
    NotificationsModule,
    TypeOrmModule.forFeature([
      TrainingPlanEntity,
      PlannedWorkoutEntity,
      TrainingPlanSubscriptionEntity,
      CompletedWorkoutLogEntity,
    ]),
    BullModule.registerQueue({ name: PLAN_REMINDER_QUEUE }),
  ],
  providers: [
    TrainingPlansService,
    CalendarProjectionService,
    WorkoutMatcherService,
    PlanReminderProcessor,
  ],
  controllers: [TrainingPlansController, SubscriptionsController],
  exports: [WorkoutMatcherService, CalendarProjectionService],
})
export class TrainingPlansModule {}
