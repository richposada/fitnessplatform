import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
  Index,
} from 'typeorm';
import { UserEntity } from '../../../users/entities/user.entity';

@Entity('training_plans')
@Index(['is_library'])
@Index(['sport_type'])
@Index(['owner_user_id'])
export class TrainingPlanEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', nullable: true })
  owner_user_id: string | null;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'varchar', length: 50 })
  sport_type: 'run' | 'cycle' | 'swim' | 'triathlon' | 'strength' | 'multi';

  @Column({ type: 'varchar', length: 50 })
  fitness_level: 'beginner' | 'intermediate' | 'advanced';

  @Column({ type: 'varchar', length: 255, nullable: true })
  goal: string | null;

  @Column({ type: 'integer' })
  duration_weeks: number;

  @Column({ type: 'float', nullable: true })
  weekly_hours_avg: number | null;

  @Column({ type: 'boolean', default: false })
  is_library: boolean;

  @Column({ type: 'boolean', default: false })
  is_archived: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @ManyToOne(() => UserEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'owner_user_id' })
  owner?: UserEntity;
}
