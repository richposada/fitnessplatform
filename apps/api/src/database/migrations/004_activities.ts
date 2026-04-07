import { MigrationInterface, QueryRunner } from 'typeorm';

export class Activities1000000000004 implements MigrationInterface {
  name = 'Activities1000000000004';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE activities (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        source_id UUID REFERENCES connected_sources(id) ON DELETE SET NULL,
        external_id VARCHAR(255),
        type VARCHAR(30) NOT NULL
          CHECK (type IN ('run', 'ride', 'swim', 'walk', 'hike', 'strength', 'yoga', 'other')),
        name VARCHAR(255) NOT NULL,
        started_at TIMESTAMPTZ NOT NULL,
        ended_at TIMESTAMPTZ,
        duration_seconds INTEGER NOT NULL CHECK (duration_seconds >= 0),
        moving_time_seconds INTEGER CHECK (moving_time_seconds >= 0),
        distance_meters FLOAT CHECK (distance_meters >= 0),
        elevation_gain_meters FLOAT,
        calories_active INTEGER CHECK (calories_active >= 0),
        avg_heart_rate_bpm INTEGER CHECK (avg_heart_rate_bpm BETWEEN 20 AND 300),
        max_heart_rate_bpm INTEGER CHECK (max_heart_rate_bpm BETWEEN 20 AND 300),
        avg_power_watts INTEGER CHECK (avg_power_watts >= 0),
        normalized_power_watts INTEGER CHECK (normalized_power_watts >= 0),
        avg_cadence_rpm INTEGER CHECK (avg_cadence_rpm >= 0),
        avg_pace_sec_per_km FLOAT CHECK (avg_pace_sec_per_km > 0),
        tss FLOAT CHECK (tss >= 0),
        has_gps_route BOOLEAN NOT NULL DEFAULT FALSE,
        has_power_data BOOLEAN NOT NULL DEFAULT FALSE,
        notes TEXT,
        is_manual BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX idx_activities_user_source_external
        ON activities(user_id, source_id, external_id)
        WHERE external_id IS NOT NULL AND source_id IS NOT NULL
    `);
    await queryRunner.query(`
      CREATE INDEX idx_activities_user_started
        ON activities(user_id, started_at DESC)
    `);
    await queryRunner.query(`
      CREATE INDEX idx_activities_user_type
        ON activities(user_id, type)
    `);
    await queryRunner.query(`
      CREATE INDEX idx_activities_started_at
        ON activities(started_at DESC)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS activities`);
  }
}
