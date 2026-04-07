import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ActivitiesController } from './activities.controller';
import { ActivitiesService } from './activities.service';
import { ActivityDedupService } from './activity-dedup.service';
import { ActivityEntity } from './entities/activity.entity';
import { ActivityGpsRouteEntity } from './entities/activity-gps-route.entity';

@Module({
  imports: [TypeOrmModule.forFeature([ActivityEntity, ActivityGpsRouteEntity])],
  controllers: [ActivitiesController],
  providers: [ActivitiesService, ActivityDedupService],
  exports: [ActivitiesService, ActivityDedupService, TypeOrmModule],
})
export class ActivitiesModule {}
