import { MigrationInterface, QueryRunner } from 'typeorm';

export class TrainingPlans1700000009 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE training_plans (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        owner_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        sport_type VARCHAR(50) NOT NULL,
        fitness_level VARCHAR(50) NOT NULL,
        goal VARCHAR(255),
        duration_weeks INTEGER NOT NULL,
        weekly_hours_avg FLOAT,
        is_library BOOLEAN NOT NULL DEFAULT FALSE,
        is_archived BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`CREATE INDEX idx_training_plans_library ON training_plans (is_library)`);
    await queryRunner.query(`CREATE INDEX idx_training_plans_sport ON training_plans (sport_type)`);
    await queryRunner.query(`CREATE INDEX idx_training_plans_owner ON training_plans (owner_user_id)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS training_plans CASCADE`);
  }
}
