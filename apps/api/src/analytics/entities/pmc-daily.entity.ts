import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('pmc_daily')
@Index(['userId', 'date'], { unique: true })
export class PmcDailyEntity {
  @PrimaryColumn('uuid')
  userId!: string;

  /** ISO date string YYYY-MM-DD */
  @PrimaryColumn({ type: 'date' })
  date!: string;

  @Column({ type: 'double precision', default: 0 })
  ctl!: number;

  @Column({ type: 'double precision', default: 0 })
  atl!: number;

  @Column({ type: 'double precision', default: 0 })
  tsb!: number;

  @Column({ name: 'daily_tss', type: 'double precision', default: 0 })
  dailyTss!: number;

  @CreateDateColumn({ name: 'computed_at' })
  computedAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
