import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { TrainingPlanEntity } from './training-plan.entity';

@Entity('planned_workouts')
@Index(['plan_id', 'day_offset'])
export class PlannedWorkoutEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  plan_id: string;

  @Column({ type: 'integer' })
  day_offset: number;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'varchar', length: 50 })
  workout_type: string;

  @Column({ type: 'integer', nullable: true })
  target_duration_minutes: number | null;

  @Column({ type: 'integer', nullable: true })
  target_distance_meters: number | null;

  @Column({ type: 'integer', nullable: true })
  target_intensity_zone: number | null;

  @Column({ type: 'float', nullable: true })
  target_avg_pace_sec_per_km: number | null;

  @Column({ type: 'integer', nullable: true })
  target_avg_power_watts: number | null;

  @ManyToOne(() => TrainingPlanEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'plan_id' })
  plan?: TrainingPlanEntity;
}
