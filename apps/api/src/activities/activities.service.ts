import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { ActivityEntity } from './entities/activity.entity';
import { ActivityGpsRouteEntity } from './entities/activity-gps-route.entity';
import { ListActivitiesDto, UpdateActivityDto } from './dto/activity.dto';
import { PaginatedResponse } from '@fitnessplatform/types';

@Injectable()
export class ActivitiesService {
  constructor(
    @InjectRepository(ActivityEntity)
    private readonly activityRepo: Repository<ActivityEntity>,
    @InjectRepository(ActivityGpsRouteEntity)
    private readonly gpsRepo: Repository<ActivityGpsRouteEntity>,
    private readonly dataSource: DataSource,
  ) {}

  async findAll(userId: string, dto: ListActivitiesDto): Promise<PaginatedResponse<ActivityEntity>> {
    const page = dto.page ?? 1;
    const limit = dto.limit ?? 20;
    const offset = (page - 1) * limit;

    const qb = this.activityRepo
      .createQueryBuilder('a')
      .where('a.user_id = :userId', { userId })
      .orderBy('a.started_at', 'DESC')
      .skip(offset)
      .take(limit);

    if (dto.type) {
      qb.andWhere('a.type = :type', { type: dto.type });
    }

    const [data, total] = await qb.getManyAndCount();

    return { data, total, page, limit };
  }

  async findOne(userId: string, activityId: string): Promise<ActivityEntity> {
    const activity = await this.activityRepo.findOne({
      where: { id: activityId, user_id: userId },
    });
    if (!activity) {
      throw new NotFoundException(`Activity ${activityId} not found`);
    }
    return activity;
  }

  async findRoute(userId: string, activityId: string): Promise<{ geojson: string | null; point_count: number }> {
    await this.findOne(userId, activityId); // ownership check

    const route = await this.gpsRepo.findOne({ where: { activity_id: activityId, user_id: userId } });
    if (!route) {
      throw new NotFoundException(`No GPS route for activity ${activityId}`);
    }

    if (route.storage_url) {
      return { geojson: null, point_count: route.point_count };
    }

    // Retrieve GeoJSON from PostGIS
    const result = await this.dataSource.manager.query<Array<{ geojson: string }>>(
      `SELECT ST_AsGeoJSON(geometry)::text AS geojson FROM activity_gps_routes WHERE activity_id = $1`,
      [activityId],
    );

    return {
      geojson: result[0]?.geojson ?? null,
      point_count: route.point_count,
    };
  }

  async update(userId: string, activityId: string, dto: UpdateActivityDto): Promise<ActivityEntity> {
    const activity = await this.findOne(userId, activityId);
    if (dto.name !== undefined) activity.name = dto.name;
    if (dto.notes !== undefined) activity.notes = dto.notes;
    return this.activityRepo.save(activity);
  }
}
