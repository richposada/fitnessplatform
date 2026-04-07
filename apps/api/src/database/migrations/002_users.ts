import { MigrationInterface, QueryRunner } from 'typeorm';

export class Users1000000000002 implements MigrationInterface {
  name = 'Users1000000000002';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "users" (
        "id"                  UUID           NOT NULL DEFAULT gen_random_uuid(),
        "email"               VARCHAR(255)   NOT NULL,
        "display_name"        VARCHAR(100)   NOT NULL,
        "username"            VARCHAR(30)    NOT NULL,
        "bio"                 TEXT,
        "avatar_url"          VARCHAR(500),
        "privacy"             VARCHAR(20)    NOT NULL DEFAULT 'public',
        "analytics_mode"      VARCHAR(20)    NOT NULL DEFAULT 'beginner',
        "preferred_units"     VARCHAR(10)    NOT NULL DEFAULT 'metric',
        "ftp_watts"           INTEGER,
        "max_hr_bpm"          INTEGER,
        "rest_hr_bpm"         INTEGER,
        "password_hash"       VARCHAR(100)   NOT NULL,
        "mfa_enabled"         BOOLEAN        NOT NULL DEFAULT FALSE,
        "mfa_secret"          VARCHAR(100),
        "refresh_token_hash"  VARCHAR(100),
        "created_at"          TIMESTAMPTZ    NOT NULL DEFAULT now(),
        "updated_at"          TIMESTAMPTZ    NOT NULL DEFAULT now(),
        CONSTRAINT "PK_users_id"              PRIMARY KEY ("id"),
        CONSTRAINT "UQ_users_email"           UNIQUE ("email"),
        CONSTRAINT "UQ_users_username"        UNIQUE ("username"),
        CONSTRAINT "CK_users_max_hr_bpm"      CHECK ("max_hr_bpm" IS NULL OR ("max_hr_bpm" >= 100 AND "max_hr_bpm" <= 220)),
        CONSTRAINT "CK_users_rest_hr_bpm"     CHECK ("rest_hr_bpm" IS NULL OR ("rest_hr_bpm" >= 30  AND "rest_hr_bpm" <= 100)),
        CONSTRAINT "CK_users_ftp_watts"       CHECK ("ftp_watts"   IS NULL OR "ftp_watts" > 0)
      )
    `);

    await queryRunner.query(`CREATE INDEX "IDX_users_email"    ON "users" ("email")`);
    await queryRunner.query(`CREATE INDEX "IDX_users_username" ON "users" ("username")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "users"`);
  }
}
