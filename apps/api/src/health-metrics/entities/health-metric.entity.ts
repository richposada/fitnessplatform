import { Entity, Column, ManyToOne, JoinColumn, Index } from 'typeorm';
import { UserEntity } from '../../users/entities/user.entity';
import { ConnectedSourceEntity } from '../../sources/entities/connected-source.entity';

/**
 * TimescaleDB hypertable — no surrogate PK.
 * Composite PK: (time, user_id, source_id, category)
 */
@Entity('health_metrics')
@Index(['user_id', 'category'])
export class HealthMetricEntity {
  @Column({ type: 'timestamptz', primary: true })
  time: Date;

  @Column({ type: 'uuid', primary: true })
  user_id: string;

  @Column({ type: 'uuid', primary: true })
  source_id: string;

  @Column({ type: 'varchar', length: 50, primary: true })
  category:
    | 'step_count'
    | 'resting_heart_rate'
    | 'heart_rate'
    | 'hrv_sdnn'
    | 'sleep_duration'
    | 'sleep_deep_minutes'
    | 'sleep_light_minutes'
    | 'sleep_rem_minutes'
    | 'active_calories'
    | 'total_calories'
    | 'vo2_max'
    | 'weight'
    | 'spo2'
    | 'active_minutes';

  @Column({ type: 'float' })
  value: number;

  @Column({ type: 'varchar', length: 30 })
  unit: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: UserEntity;

  @ManyToOne(() => ConnectedSourceEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'source_id' })
  source: ConnectedSourceEntity;
}
