import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { UserEntity } from '../../users/entities/user.entity';
import { ConnectedSourceEntity } from '../../sources/entities/connected-source.entity';

@Entity('activities')
@Index(['user_id', 'started_at'])
@Index(['user_id', 'type'])
@Index(['user_id', 'source_id', 'external_id'], { unique: true })
export class ActivityEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  user_id: string;

  @Column({ type: 'uuid', nullable: true })
  source_id: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  external_id: string | null;

  @Column({ type: 'varchar', length: 30 })
  type: 'run' | 'ride' | 'swim' | 'walk' | 'hike' | 'strength' | 'yoga' | 'other';

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'timestamptz' })
  started_at: Date;

  @Column({ type: 'timestamptz', nullable: true })
  ended_at: Date | null;

  @Column({ type: 'integer' })
  duration_seconds: number;

  @Column({ type: 'integer', nullable: true })
  moving_time_seconds: number | null;

  @Column({ type: 'float', nullable: true })
  distance_meters: number | null;

  @Column({ type: 'float', nullable: true })
  elevation_gain_meters: number | null;

  @Column({ type: 'integer', nullable: true })
  calories_active: number | null;

  @Column({ type: 'integer', nullable: true })
  avg_heart_rate_bpm: number | null;

  @Column({ type: 'integer', nullable: true })
  max_heart_rate_bpm: number | null;

  @Column({ type: 'integer', nullable: true })
  avg_power_watts: number | null;

  @Column({ type: 'integer', nullable: true })
  normalized_power_watts: number | null;

  @Column({ type: 'integer', nullable: true })
  avg_cadence_rpm: number | null;

  @Column({ type: 'float', nullable: true })
  avg_pace_sec_per_km: number | null;

  @Column({ type: 'float', nullable: true })
  tss: number | null;

  @Column({ type: 'boolean', default: false })
  has_gps_route: boolean;

  @Column({ type: 'boolean', default: false })
  has_power_data: boolean;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @Column({ type: 'boolean', default: false })
  is_manual: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: UserEntity;

  @ManyToOne(() => ConnectedSourceEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'source_id' })
  source: ConnectedSourceEntity;
}
