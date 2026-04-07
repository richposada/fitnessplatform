import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('users')
@Index(['email'], { unique: true })
@Index(['username'], { unique: true })
export class UserEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ unique: true, length: 255 })
  email!: string;

  @Column({ name: 'display_name', length: 100 })
  displayName!: string;

  @Column({ unique: true, length: 30 })
  username!: string;

  @Column({ type: 'text', nullable: true })
  bio!: string | null;

  @Column({ name: 'avatar_url', length: 500, nullable: true })
  avatarUrl!: string | null;

  @Column({ type: 'varchar', length: 20, default: 'public' })
  privacy!: 'public' | 'private';

  @Column({ name: 'analytics_mode', type: 'varchar', length: 20, default: 'beginner' })
  analyticsMode!: 'beginner' | 'advanced';

  @Column({ name: 'preferred_units', type: 'varchar', length: 10, default: 'metric' })
  preferredUnits!: 'metric' | 'imperial';

  @Column({ name: 'ftp_watts', type: 'int', nullable: true })
  ftpWatts!: number | null;

  @Column({ name: 'max_hr_bpm', type: 'int', nullable: true })
  maxHrBpm!: number | null;

  @Column({ name: 'rest_hr_bpm', type: 'int', nullable: true })
  restHrBpm!: number | null;

  @Column({ name: 'password_hash', length: 100, select: false })
  passwordHash!: string;

  @Column({ name: 'mfa_enabled', default: false })
  mfaEnabled!: boolean;

  @Column({ name: 'mfa_secret', length: 100, nullable: true, select: false })
  mfaSecret!: string | null;

  @Column({ name: 'refresh_token_hash', length: 100, nullable: true, select: false })
  refreshTokenHash!: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
