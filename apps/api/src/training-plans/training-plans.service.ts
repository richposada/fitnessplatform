import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TrainingPlanEntity } from './entities/training-plan.entity';
import { TrainingPlanSubscriptionEntity } from './entities/training-plan-subscription.entity';
import { CompletedWorkoutLogEntity } from './entities/completed-workout-log.entity';
import { PlannedWorkoutEntity } from './entities/planned-workout.entity';
import { CalendarProjectionService } from './calendar-projection.service';
import { WorkoutMatcherService } from './workout-matcher.service';
import { CreateSubscriptionDto, GetPlansQueryDto, UpdateLogStatusDto } from './dto/training-plans.dto';

@Injectable()
export class TrainingPlansService {
  constructor(
    @InjectRepository(TrainingPlanEntity)
    private readonly planRepo: Repository<TrainingPlanEntity>,
    @InjectRepository(PlannedWorkoutEntity)
    private readonly workoutRepo: Repository<PlannedWorkoutEntity>,
    @InjectRepository(TrainingPlanSubscriptionEntity)
    private readonly subRepo: Repository<TrainingPlanSubscriptionEntity>,
    @InjectRepository(CompletedWorkoutLogEntity)
    private readonly logRepo: Repository<CompletedWorkoutLogEntity>,
    private readonly calendarSvc: CalendarProjectionService,
    private readonly matcherSvc: WorkoutMatcherService,
  ) {}

  async findAllPlans(query: GetPlansQueryDto) {
    const where: Record<string, any> = { is_library: true, is_archived: false };
    if (query.sport_type) where['sport_type'] = query.sport_type;
    if (query.fitness_level) where['fitness_level'] = query.fitness_level;
    return this.planRepo.find({ where, order: { name: 'ASC' } });
  }

  async findPlanById(id: string) {
    const plan = await this.planRepo.findOne({ where: { id } });
    if (!plan) throw new NotFoundException(`Training plan ${id} not found`);
    const workouts = await this.workoutRepo.find({ where: { plan_id: id }, order: { day_offset: 'ASC' } });
    return { ...plan, workouts };
  }

  async createSubscription(userId: string, dto: CreateSubscriptionDto) {
    const plan = await this.planRepo.findOne({ where: { id: dto.plan_id } });
    if (!plan) throw new NotFoundException(`Training plan ${dto.plan_id} not found`);

    const sub = this.subRepo.create({
      user_id: userId,
      plan_id: dto.plan_id,
      start_date: dto.start_date,
      status: 'active',
      completion_pct: 0,
    });
    return this.subRepo.save(sub);
  }

  async getActiveSubscriptions(userId: string) {
    return this.subRepo.find({
      where: { user_id: userId, status: 'active' },
      order: { created_at: 'DESC' },
    });
  }

  async getSubscriptionCalendar(userId: string, subscriptionId: string) {
    const sub = await this._getOwnedSub(userId, subscriptionId);
    const workouts = await this.workoutRepo.find({
      where: { plan_id: sub.plan_id },
      order: { day_offset: 'ASC' },
    });

    const calendar = this.calendarSvc.buildCalendar(sub.start_date, workouts);

    // Enrich with completion logs
    const logs = await this.logRepo.find({ where: { subscription_id: subscriptionId } });
    const logMap = new Map(logs.map((l) => [l.planned_workout_id, l]));

    return calendar.map((entry) => ({
      date: entry.date,
      workout: entry.workout,
      log: logMap.get(entry.workout.id) ?? null,
    }));
  }

  async updateLogStatus(userId: string, subscriptionId: string, logId: string, dto: UpdateLogStatusDto) {
    await this._getOwnedSub(userId, subscriptionId);
    const log = await this.logRepo.findOne({ where: { id: logId, subscription_id: subscriptionId } });
    if (!log) throw new NotFoundException(`Log ${logId} not found`);
    log.status = dto.status;
    if (dto.notes !== undefined) log.notes = dto.notes;
    return this.logRepo.save(log);
  }

  async getSubscriptionProgress(userId: string, subscriptionId: string) {
    const sub = await this._getOwnedSub(userId, subscriptionId);
    const totalWorkouts = await this.workoutRepo.count({ where: { plan_id: sub.plan_id } });
    const completion_pct = await this.matcherSvc.computeSubscriptionCompletion(subscriptionId, totalWorkouts);
    return { subscription_id: subscriptionId, completion_pct, total_workouts: totalWorkouts };
  }

  async cancelSubscription(userId: string, subscriptionId: string) {
    const sub = await this._getOwnedSub(userId, subscriptionId);
    sub.status = 'cancelled';
    await this.subRepo.save(sub);
    return { success: true };
  }

  private async _getOwnedSub(userId: string, subscriptionId: string): Promise<TrainingPlanSubscriptionEntity> {
    const sub = await this.subRepo.findOne({ where: { id: subscriptionId, user_id: userId } });
    if (!sub) throw new NotFoundException(`Subscription ${subscriptionId} not found`);
    return sub;
  }
}
