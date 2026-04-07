import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateFollowRelationships1700000013 implements MigrationInterface {
  name = 'CreateFollowRelationships1700000013';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS follow_relationships (
        id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        follower_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        followee_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        status         VARCHAR(16) NOT NULL DEFAULT 'accepted'
                         CHECK (status IN ('accepted','pending')),
        created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT uq_follow UNIQUE (follower_id, followee_id)
      )
    `);

    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_follow_follower  ON follow_relationships (follower_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_follow_followee  ON follow_relationships (followee_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_follow_status    ON follow_relationships (status)`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS follow_relationships`);
  }
}
