import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateNotificationsDeviceTokens1700000017 implements MigrationInterface {
  name = 'CreateNotificationsDeviceTokens1700000017';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        type       VARCHAR(64) NOT NULL,
        title      VARCHAR(255) NOT NULL,
        body       TEXT NOT NULL,
        data       JSONB,
        is_read    BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_notifications_user_id    ON notifications (user_id)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_notifications_is_read    ON notifications (user_id, is_read)`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS device_tokens (
        id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        device_id  VARCHAR(255) NOT NULL,
        token      TEXT NOT NULL,
        platform   VARCHAR(16) NOT NULL CHECK (platform IN ('ios','android','web')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT uq_device_id UNIQUE (device_id)
      )
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_device_tokens_user_id ON device_tokens (user_id)`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS device_tokens`);
    await queryRunner.query(`DROP TABLE IF EXISTS notifications`);
  }
}
