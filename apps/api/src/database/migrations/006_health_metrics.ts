import { MigrationInterface, QueryRunner } from 'typeorm';

export class HealthMetrics1000000000006 implements MigrationInterface {
  name = 'HealthMetrics1000000000006';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE health_metrics (
        time TIMESTAMPTZ NOT NULL,
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        source_id UUID NOT NULL REFERENCES connected_sources(id) ON DELETE CASCADE,
        category VARCHAR(50) NOT NULL CHECK (category IN (
          'step_count', 'resting_heart_rate', 'heart_rate', 'hrv_sdnn',
          'sleep_duration', 'sleep_deep_minutes', 'sleep_light_minutes', 'sleep_rem_minutes',
          'active_calories', 'total_calories', 'vo2_max', 'weight', 'spo2', 'active_minutes'
        )),
        value FLOAT NOT NULL,
        unit VARCHAR(30) NOT NULL,
        PRIMARY KEY (time, user_id, source_id, category)
      )
    `);

    // Convert to TimescaleDB hypertable partitioned by time with 7-day chunks
    await queryRunner.query(`
      SELECT create_hypertable(
        'health_metrics',
        'time',
        chunk_time_interval => INTERVAL '7 days',
        if_not_exists => TRUE
      )
    `);

    // Add compression policy: compress chunks older than 30 days, segmented by user_id for efficient queries
    await queryRunner.query(`
      ALTER TABLE health_metrics SET (
        timescaledb.compress,
        timescaledb.compress_segmentby = 'user_id',
        timescaledb.compress_orderby = 'time DESC'
      )
    `);

    await queryRunner.query(`
      SELECT add_compression_policy('health_metrics', INTERVAL '30 days', if_not_exists => TRUE)
    `);

    // Index for the primary time-series query pattern: user_id + time range + category
    await queryRunner.query(`
      CREATE INDEX idx_health_metrics_user_time_category
        ON health_metrics(user_id, time DESC, category)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS health_metrics`);
  }
}
