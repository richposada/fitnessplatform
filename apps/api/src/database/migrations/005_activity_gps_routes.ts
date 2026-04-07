import { MigrationInterface, QueryRunner } from 'typeorm';

export class ActivityGpsRoutes1000000000005 implements MigrationInterface {
  name = 'ActivityGpsRoutes1000000000005';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE activity_gps_routes (
        activity_id UUID PRIMARY KEY REFERENCES activities(id) ON DELETE CASCADE,
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        geometry geometry(LINESTRING, 4326),
        point_count INTEGER NOT NULL DEFAULT 0,
        storage_url VARCHAR(2048),
        bounding_box geometry(POLYGON, 4326)
      )
    `);

    // GIST index for spatial queries on geometry
    await queryRunner.query(`
      CREATE INDEX idx_activity_gps_routes_geometry
        ON activity_gps_routes USING GIST(geometry)
    `);

    // GIST index on bounding box for fast bbox queries
    await queryRunner.query(`
      CREATE INDEX idx_activity_gps_routes_bbox
        ON activity_gps_routes USING GIST(bounding_box)
    `);

    await queryRunner.query(`
      CREATE INDEX idx_activity_gps_routes_user_id
        ON activity_gps_routes(user_id)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS activity_gps_routes`);
  }
}
