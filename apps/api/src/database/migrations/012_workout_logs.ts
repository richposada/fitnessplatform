import { MigrationInterface, QueryRunner } from 'typeorm';

export class WorkoutLogs1700000012 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE completed_workout_logs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        subscription_id UUID NOT NULL REFERENCES training_plan_subscriptions(id) ON DELETE CASCADE,
        planned_workout_id UUID NOT NULL REFERENCES planned_workouts(id) ON DELETE CASCADE,
        activity_id UUID REFERENCES activities(id) ON DELETE SET NULL,
        scheduled_date DATE NOT NULL,
        status VARCHAR(50) NOT NULL DEFAULT 'missed',
        compliance_pct FLOAT,
        notes TEXT,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (subscription_id, planned_workout_id)
      )
    `);

    await queryRunner.query(`CREATE INDEX idx_workout_logs_sub_date ON completed_workout_logs (subscription_id, scheduled_date)`);
    await queryRunner.query(`CREATE INDEX idx_workout_logs_activity ON completed_workout_logs (activity_id)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS completed_workout_logs CASCADE`);
  }
}
