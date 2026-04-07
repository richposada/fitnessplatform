import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateReports1700000016 implements MigrationInterface {
  name = 'CreateReports1700000016';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS reports (
        id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        reporter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        post_id     UUID NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
        reason      VARCHAR(128) NOT NULL,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_reports_reporter_id ON reports (reporter_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_reports_post_id     ON reports (post_id)`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS reports`);
  }
}
