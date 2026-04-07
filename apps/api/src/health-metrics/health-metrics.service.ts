import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, Between } from 'typeorm';
import { HealthMetricEntity } from './entities/health-metric.entity';
import { HealthMetric } from '@fitnessplatform/types';

const BATCH_SIZE = 500;

export interface TodaySummary {
  steps: number | null;
  active_calories: number | null;
  resting_hr: number | null;
  sleep_duration_minutes: number | null;
  sleep_deep_minutes: number | null;
  sleep_light_minutes: number | null;
  sleep_rem_minutes: number | null;
  weekly_active_minutes: number | null;
}

@Injectable()
export class HealthMetricsService {
  constructor(
    @InjectRepository(HealthMetricEntity)
    private readonly metricRepo: Repository<HealthMetricEntity>,
    private readonly dataSource: DataSource,
  ) {}

  /**
   * Batch upsert health metrics using TimescaleDB-compatible INSERT ... ON CONFLICT DO UPDATE.
   * Splits into chunks of BATCH_SIZE to avoid parameter limits.
   */
  async batchUpsert(metrics: Omit<HealthMetric, never>[]): Promise<void> {
    if (metrics.length === 0) return;

    for (let i = 0; i < metrics.length; i += BATCH_SIZE) {
      const chunk = metrics.slice(i, i + BATCH_SIZE);
      await this.upsertChunk(chunk);
    }
  }

  private async upsertChunk(metrics: Omit<HealthMetric, never>[]): Promise<void> {
    const valuePlaceholders = metrics
      .map((_, idx) => {
        const base = idx * 6;
        return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6})`;
      })
      .join(', ');

    const params: unknown[] = metrics.flatMap((m) => [
      m.time,
      m.user_id,
      m.source_id,
      m.category,
      m.value,
      m.unit,
    ]);

    const sql = `
      INSERT INTO health_metrics (time, user_id, source_id, category, value, unit)
      VALUES ${valuePlaceholders}
      ON CONFLICT (time, user_id, source_id, category)
      DO UPDATE SET value = EXCLUDED.value, unit = EXCLUDED.unit
    `;

    await this.dataSource.manager.query(sql, params);
  }

  async getSummaryToday(userId: string): Promise<TodaySummary> {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const weekStart = new Date(todayStart);
    weekStart.setDate(weekStart.getDate() - 6); // last 7 days

    const [stepsResult, caloriesResult, rhrResult, sleepResult, activeMinutesResult] =
      await Promise.all([
        this.dataSource.manager.query<Array<{ total: string | null }>>(
          `SELECT SUM(value)::numeric::text AS total
           FROM health_metrics
           WHERE user_id = $1 AND category = 'step_count'
             AND time >= $2 AND time <= $3`,
          [userId, todayStart, todayEnd],
        ),
        this.dataSource.manager.query<Array<{ total: string | null }>>(
          `SELECT SUM(value)::numeric::text AS total
           FROM health_metrics
           WHERE user_id = $1 AND category = 'active_calories'
             AND time >= $2 AND time <= $3`,
          [userId, todayStart, todayEnd],
        ),
        this.dataSource.manager.query<Array<{ avg: string | null }>>(
          `SELECT AVG(value)::numeric::text AS avg
           FROM health_metrics
           WHERE user_id = $1 AND category = 'resting_heart_rate'
             AND time >= $2 AND time <= $3`,
          [userId, todayStart, todayEnd],
        ),
        this.dataSource.manager.query<Array<{
          duration: string | null;
          deep: string | null;
          light: string | null;
          rem: string | null;
        }>>(
          `SELECT
             SUM(CASE WHEN category = 'sleep_duration' THEN value ELSE 0 END)::numeric::text AS duration,
             SUM(CASE WHEN category = 'sleep_deep_minutes' THEN value ELSE 0 END)::numeric::text AS deep,
             SUM(CASE WHEN category = 'sleep_light_minutes' THEN value ELSE 0 END)::numeric::text AS light,
             SUM(CASE WHEN category = 'sleep_rem_minutes' THEN value ELSE 0 END)::numeric::text AS rem
           FROM health_metrics
           WHERE user_id = $1
             AND category IN ('sleep_duration', 'sleep_deep_minutes', 'sleep_light_minutes', 'sleep_rem_minutes')
             AND time >= $2 AND time <= $3`,
          [userId, todayStart, todayEnd],
        ),
        this.dataSource.manager.query<Array<{ total_minutes: string | null }>>(
          `SELECT SUM(value)::numeric::text AS total_minutes
           FROM health_metrics
           WHERE user_id = $1 AND category = 'active_minutes'
             AND time >= $2 AND time <= $3`,
          [userId, weekStart, todayEnd],
        ),
      ]);

    const parseOrNull = (val: string | null | undefined): number | null => {
      if (val === null || val === undefined || val === '') return null;
      const n = parseFloat(val);
      return isNaN(n) ? null : Math.round(n);
    };

    return {
      steps: parseOrNull(stepsResult[0]?.total ?? null),
      active_calories: parseOrNull(caloriesResult[0]?.total ?? null),
      resting_hr: parseOrNull(rhrResult[0]?.avg ?? null),
      sleep_duration_minutes: parseOrNull(sleepResult[0]?.duration ?? null),
      sleep_deep_minutes: parseOrNull(sleepResult[0]?.deep ?? null),
      sleep_light_minutes: parseOrNull(sleepResult[0]?.light ?? null),
      sleep_rem_minutes: parseOrNull(sleepResult[0]?.rem ?? null),
      weekly_active_minutes: parseOrNull(activeMinutesResult[0]?.total_minutes ?? null),
    };
  }

  async getRange(
    userId: string,
    category: HealthMetric['category'],
    start: Date,
    end: Date,
  ): Promise<HealthMetricEntity[]> {
    return this.metricRepo.find({
      where: {
        user_id: userId,
        category,
        time: Between(start, end),
      },
      order: { time: 'ASC' },
    });
  }
}
