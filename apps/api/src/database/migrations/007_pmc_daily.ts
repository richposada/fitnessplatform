import { MigrationInterface, QueryRunner } from 'typeorm';

export class PmcDaily1700000007 implements MigrationInterface {
  name = 'PmcDaily1700000007';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "pmc_daily" (
        "user_id"      UUID        NOT NULL,
        "date"         DATE        NOT NULL,
        "ctl"          FLOAT8      NOT NULL DEFAULT 0,
        "atl"          FLOAT8      NOT NULL DEFAULT 0,
        "tsb"          FLOAT8      NOT NULL DEFAULT 0,
        "daily_tss"    FLOAT8      NOT NULL DEFAULT 0,
        "computed_at"  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updated_at"   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "pk_pmc_daily" PRIMARY KEY ("user_id", "date"),
        CONSTRAINT "fk_pmc_daily_user"
          FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_pmc_daily_user_date"
        ON "pmc_daily" ("user_id", "date" DESC)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "pmc_daily" CASCADE`);
  }
}
