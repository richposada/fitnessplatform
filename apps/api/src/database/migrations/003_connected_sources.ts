import { MigrationInterface, QueryRunner } from 'typeorm';

export class ConnectedSources1000000000003 implements MigrationInterface {
  name = 'ConnectedSources1000000000003';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE connected_sources (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        provider VARCHAR(30) NOT NULL CHECK (provider IN ('strava', 'apple_health', 'health_connect', 'fit_file')),
        external_user_id VARCHAR(255),
        access_token_encrypted TEXT,
        refresh_token_encrypted TEXT,
        token_expires_at TIMESTAMPTZ,
        scope VARCHAR(500),
        last_synced_at TIMESTAMPTZ,
        sync_status VARCHAR(20) NOT NULL DEFAULT 'idle'
          CHECK (sync_status IN ('idle', 'syncing', 'error', 'awaiting_auth')),
        sync_error_message TEXT,
        is_primary_activities BOOLEAN NOT NULL DEFAULT FALSE,
        is_primary_metrics BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`
      CREATE INDEX idx_connected_sources_user_provider
        ON connected_sources(user_id, provider)
    `);
    await queryRunner.query(`
      CREATE INDEX idx_connected_sources_primary_activities
        ON connected_sources(user_id, is_primary_activities)
        WHERE is_primary_activities = TRUE
    `);
    await queryRunner.query(`
      CREATE INDEX idx_connected_sources_primary_metrics
        ON connected_sources(user_id, is_primary_metrics)
        WHERE is_primary_metrics = TRUE
    `);

    // Ensure at most one primary-activities and one primary-metrics source per user
    await queryRunner.query(`
      CREATE UNIQUE INDEX idx_connected_sources_unique_primary_activities
        ON connected_sources(user_id)
        WHERE is_primary_activities = TRUE
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX idx_connected_sources_unique_primary_metrics
        ON connected_sources(user_id)
        WHERE is_primary_metrics = TRUE
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS connected_sources`);
  }
}
