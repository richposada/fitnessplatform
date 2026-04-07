import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { UserEntity } from '../../../users/entities/user.entity';
import { TrainingPlanEntity } from './training-plan.entity';

@Entity('training_plan_subscriptions')
@Index(['user_id', 'status'])
@Index(['user_id', 'plan_id'])
export class TrainingPlanSubscriptionEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  user_id: string;

  @Column({ type: 'uuid' })
  plan_id: string;

  @Column({ type: 'date' })
  start_date: string;

  @Column({ type: 'varchar', length: 50, default: 'active' })
  status: 'active' | 'paused' | 'completed' | 'cancelled';

  @Column({ type: 'float', default: 0 })
  completion_pct: number;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: UserEntity;

  @ManyToOne(() => TrainingPlanEntity, { eager: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'plan_id' })
  plan?: TrainingPlanEntity;
}
