import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Job } from 'bullmq';
import { DataSource, Repository } from 'typeorm';
import { PmcComputationService } from '../analytics/pmc-computation.service';
import { TssComputationService } from '../analytics/tss-computation.service';
import { PmcDailyEntity } from '../analytics/entities/pmc-daily.entity';

export const PMC_NIGHTLY_QUEUE = 'pmc-nightly';
export const PMC_COMPUTE_JOB = 'pmc-compute-user';

interface PmcUserJobData {
  userId: string;
}

@Processor(PMC_NIGHTLY_QUEUE)
export class PmcNightlyProcessor extends WorkerHost {
  private readonly logger = new Logger(PmcNightlyProcessor.name);

  constructor(
    private readonly pmcService: PmcComputationService,
    private readonly tssService: TssComputationService,
    @InjectRepository(PmcDailyEntity)
    private readonly pmcRepo: Repository<PmcDailyEntity>,
    private readonly dataSource: DataSource,
  ) {
    super();
  }

  async process(job: Job<PmcUserJobData>): Promise<void> {
    const { userId } = job.data;
    this.logger.debug(`Computing PMC for user ${userId}`);

    // 1. Load all activities with TSS for this user, ordered by date
    const activities: Array<{ date: string; tss: number; avgHr: number | null; maxHr: number | null; avgPower: number | null; hasPowerData: boolean; durationSecs: number }> =
      await this.dataSource.query(
        `
        SELECT
          TO_CHAR(DATE(started_at), 'YYYY-MM-DD') AS date,
          COALESCE(tss, 0)                        AS tss,
          avg_heart_rate                          AS "avgHr",
          max_heart_rate                          AS "maxHr",
          avg_power                               AS "avgPower",
          has_power_data                          AS "hasPowerData",
          duration_seconds                        AS "durationSecs"
        FROM activities
        WHERE user_id = $1
          AND deleted_at IS NULL
        ORDER BY started_at ASC
        `,
        [userId],
      );

    if (activities.length === 0) {
      this.logger.debug(`No activities found for user ${userId} — skipping`);
      return;
    }

    // 2. Get the user's FTP and HR zones from latest profile value (default if absent)
    const profileRow = await this.dataSource.query(
      `SELECT ftp, resting_heart_rate, max_heart_rate FROM users WHERE id = $1`,
      [userId],
    );
    const profile = profileRow[0] ?? {};
    const ftp: number | null = profile.ftp ?? null;
    const restHr: number = profile.resting_heart_rate ?? 60;
    const maxHr: number = profile.max_heart_rate ?? 200;

    // 3. Aggregate TSS values by date (sum activities on same day)
    const tssByDate = new Map<string, number>();
    for (const act of activities) {
      // Use already-stored TSS if available; otherwise compute on the fly
      let actTss = act.tss;
      if (actTss === 0 && act.durationSecs > 0) {
        const actAvgHr = act.avgHr ?? restHr + 20;
        const actMaxHr = act.maxHr ?? maxHr;
        actTss = this.tssService.computeActivityTss({
          durationSecs: act.durationSecs,
          avgHr: actAvgHr,
          restHr,
          maxHr: actMaxHr,
          avgPower: act.avgPower,
          ftp,
          hasPowerData: act.hasPowerData,
        });
      }
      tssByDate.set(act.date, (tssByDate.get(act.date) ?? 0) + actTss);
    }

    // 4. Build a contiguous date range from first activity to today
    const sortedDates = [...tssByDate.keys()].sort();
    const firstDate = sortedDates[0]!;
    const today = new Date().toISOString().slice(0, 10);

    const tssSeries: Array<{ date: string; tss: number }> = [];
    let cursor = new Date(firstDate);
    const endDate = new Date(today);
    while (cursor <= endDate) {
      const iso = cursor.toISOString().slice(0, 10);
      tssSeries.push({ date: iso, tss: tssByDate.get(iso) ?? 0 });
      cursor.setDate(cursor.getDate() + 1);
    }

    // 5. Compute full chain
    const chain = this.pmcService.computeChain({ initialCtl: 0, initialAtl: 0, tssSeries });

    // 6. Upsert all pmc_daily rows in a single transaction
    if (chain.length > 0) {
      await this.dataSource.transaction(async (em) => {
        const rows = chain.map((c) =>
          em.create(PmcDailyEntity, {
            userId,
            date: c.date,
            ctl: c.ctl,
            atl: c.atl,
            tsb: c.tsb,
            dailyTss: c.dailyTss,
          }),
        );
        // Chunk into 500-row batches
        const CHUNK = 500;
        for (let i = 0; i < rows.length; i += CHUNK) {
          await em
            .createQueryBuilder()
            .insert()
            .into(PmcDailyEntity)
            .values(rows.slice(i, i + CHUNK))
            .orUpdate(['ctl', 'atl', 'tsb', 'daily_tss', 'updated_at'], ['user_id', 'date'])
            .execute();
        }
      });
    }

    this.logger.log(`PMC computation complete for user ${userId}: ${chain.length} days upserted`);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job<PmcUserJobData>, error: Error): void {
    this.logger.error(`PMC job failed for user ${job.data.userId}: ${error.message}`, error.stack);
  }
}
