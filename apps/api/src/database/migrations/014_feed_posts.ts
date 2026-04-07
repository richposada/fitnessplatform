import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateFeedPosts1700000014 implements MigrationInterface {
  name = 'CreateFeedPosts1700000014';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS feed_posts (
        id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        activity_id UUID REFERENCES activities(id) ON DELETE SET NULL,
        content     TEXT,
        is_public   BOOLEAN NOT NULL DEFAULT TRUE,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_feed_posts_user_id    ON feed_posts (user_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_feed_posts_created_at ON feed_posts (created_at DESC)`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS feed_posts`);
  }
}
