import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { TrainingPlanSubscriptionEntity } from './training-plan-subscription.entity';
import { PlannedWorkoutEntity } from './planned-workout.entity';
import { ActivityEntity } from '../../../activities/entities/activity.entity';

@Entity('completed_workout_logs')
@Index(['subscription_id', 'planned_workout_id'], { unique: true })
@Index(['subscription_id', 'scheduled_date'])
@Index(['activity_id'])
export class CompletedWorkoutLogEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  subscription_id: string;

  @Column({ type: 'uuid' })
  planned_workout_id: string;

  @Column({ type: 'uuid', nullable: true })
  activity_id: string | null;

  @Column({ type: 'date' })
  scheduled_date: string;

  @Column({ type: 'varchar', length: 50, default: 'missed' })
  status: 'completed' | 'skipped' | 'missed' | 'rescheduled';

  @Column({ type: 'float', nullable: true })
  compliance_pct: number | null;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;

  @ManyToOne(() => TrainingPlanSubscriptionEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'subscription_id' })
  subscription?: TrainingPlanSubscriptionEntity;

  @ManyToOne(() => PlannedWorkoutEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'planned_workout_id' })
  plannedWorkout?: PlannedWorkoutEntity;

  @ManyToOne(() => ActivityEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'activity_id' })
  activity?: ActivityEntity | null;
}
