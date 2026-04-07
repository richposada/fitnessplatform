import { MigrationInterface, QueryRunner } from 'typeorm';

export class Subscriptions1700000011 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE training_plan_subscriptions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        plan_id UUID NOT NULL REFERENCES training_plans(id) ON DELETE CASCADE,
        start_date DATE NOT NULL,
        status VARCHAR(50) NOT NULL DEFAULT 'active',
        completion_pct FLOAT NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`CREATE INDEX idx_subscriptions_user_status ON training_plan_subscriptions (user_id, status)`);
    await queryRunner.query(`CREATE INDEX idx_subscriptions_user_plan ON training_plan_subscriptions (user_id, plan_id)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS training_plan_subscriptions CASCADE`);
  }
}
