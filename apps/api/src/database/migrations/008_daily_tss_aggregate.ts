import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Creates a TimescaleDB continuous aggregate view `daily_tss_agg` that
 * rolls up per-user daily TSS from the `activities` table.
 *
 * NOTE: Continuous aggregates require TimescaleDB and a TimescaleDB hypertable
 * as the source. The `activities` table is a standard Postgres table; this
 * migration instead creates a plain materialized view (or a regular view) so
 * the PMC nightly processor can query pre-aggregated totals efficiently,
 * while a future migration can upgrade it to a CAgg once activities are moved
 * to a hypertable.
 */
export class DailyTssAggregate1700000008 implements MigrationInterface {
  name = 'DailyTssAggregate1700000008';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Regular view for daily TSS aggregation per user from activities table.
    // The PMC nightly processor reads from this view when building the CTL/ATL chain.
    await queryRunner.query(`
      CREATE OR REPLACE VIEW "daily_tss_agg" AS
      SELECT
        user_id,
        DATE(started_at)                      AS activity_date,
        COALESCE(SUM(tss), 0)                 AS total_tss,
        COUNT(*)                              AS activity_count
      FROM activities
      WHERE deleted_at IS NULL
        AND tss IS NOT NULL
      GROUP BY user_id, DATE(started_at)
    `);

    // Index on activities.tss + started_at to support the view efficiently
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_activities_user_started_tss"
        ON "activities" ("user_id", "started_at", "tss")
        WHERE "deleted_at" IS NULL AND "tss" IS NOT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP VIEW IF EXISTS "daily_tss_agg"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_activities_user_started_tss"`);
  }
}
