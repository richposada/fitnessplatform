import { MigrationInterface, QueryRunner } from 'typeorm';

export class PlannedWorkouts1700000010 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE planned_workouts (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        plan_id UUID NOT NULL REFERENCES training_plans(id) ON DELETE CASCADE,
        day_offset INTEGER NOT NULL,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        workout_type VARCHAR(50) NOT NULL,
        target_duration_minutes INTEGER,
        target_distance_meters INTEGER,
        target_intensity_zone INTEGER,
        target_avg_pace_sec_per_km FLOAT,
        target_avg_power_watts INTEGER
      )
    `);

    await queryRunner.query(`CREATE INDEX idx_planned_workouts_plan_day ON planned_workouts (plan_id, day_offset)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS planned_workouts CASCADE`);
  }
}
