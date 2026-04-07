import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateReactionsComments1700000015 implements MigrationInterface {
  name = 'CreateReactionsComments1700000015';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS reactions (
        id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        post_id    UUID NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
        user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        emoji_code VARCHAR(64) NOT NULL,
        CONSTRAINT uq_reaction UNIQUE (post_id, user_id, emoji_code)
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_reactions_post_id ON reactions (post_id)`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS comments (
        id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        post_id    UUID NOT NULL REFERENCES feed_posts(id) ON DELETE CASCADE,
        user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        content    TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_comments_post_id ON comments (post_id)`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS comments`);
    await queryRunner.query(`DROP TABLE IF EXISTS reactions`);
  }
}
