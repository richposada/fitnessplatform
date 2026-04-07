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

@Entity('connected_sources')
@Index(['user_id', 'provider'])
@Index(['user_id', 'is_primary_activities'])
@Index(['user_id', 'is_primary_metrics'])
export class ConnectedSourceEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  user_id: string;

  @Column({ type: 'varchar', length: 30 })
  provider: 'strava' | 'apple_health' | 'health_connect' | 'fit_file';

  @Column({ type: 'varchar', length: 255, nullable: true })
  external_user_id: string | null;

  @Column({ type: 'text', nullable: true })
  access_token_encrypted: string | null;

  @Column({ type: 'text', nullable: true })
  refresh_token_encrypted: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  token_expires_at: Date | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  scope: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  last_synced_at: Date | null;

  @Column({ type: 'varchar', length: 20, default: 'idle' })
  sync_status: 'idle' | 'syncing' | 'error' | 'awaiting_auth';

  @Column({ type: 'text', nullable: true })
  sync_error_message: string | null;

  @Column({ type: 'boolean', default: false })
  is_primary_activities: boolean;

  @Column({ type: 'boolean', default: false })
  is_primary_metrics: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: UserEntity;
}
