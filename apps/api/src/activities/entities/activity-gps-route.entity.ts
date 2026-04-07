import { Entity, PrimaryColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { ActivityEntity } from './activity.entity';
import { UserEntity } from '../../users/entities/user.entity';

@Entity('activity_gps_routes')
export class ActivityGpsRouteEntity {
  @PrimaryColumn({ type: 'uuid' })
  activity_id: string;

  @Column({ type: 'uuid' })
  user_id: string;

  /**
   * PostGIS LINESTRING geometry in WGS-84 (SRID 4326).
   * Stored as raw geometry type — not mapped to a JS class.
   * Use ST_AsGeoJSON / ST_AsText in queries to retrieve as GeoJSON.
   */
  @Column({ type: 'geometry', spatialFeatureType: 'LineString', srid: 4326, nullable: true })
  geometry: string | null;

  @Column({ type: 'integer', default: 0 })
  point_count: number;

  @Column({ type: 'varchar', length: 2048, nullable: true })
  storage_url: string | null;

  /**
   * Spatial bounding box for fast spatial queries.
   * PostGIS polygon geometry.
   */
  @Column({ type: 'geometry', spatialFeatureType: 'Polygon', srid: 4326, nullable: true })
  bounding_box: string | null;

  @ManyToOne(() => ActivityEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'activity_id' })
  activity: ActivityEntity;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: UserEntity;
}
