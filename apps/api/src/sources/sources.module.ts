import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { SourcesController } from './sources.controller';
import { SourcesService } from './sources.service';
import { StravaOAuthController } from './strava/strava-oauth.controller';
import { StravaWebhookController } from './strava/strava-webhook.controller';
import { StravaTokenService } from './strava/strava-token.service';
import { FitParserService } from './fit-file/fit-parser.service';
import { ConnectedSourceEntity } from './entities/connected-source.entity';
import { ActivityEntity } from '../activities/entities/activity.entity';
import { ActivitiesModule } from '../activities/activities.module';
import { HealthMetricsModule } from '../health-metrics/health-metrics.module';
import { ActivityIngestProcessor } from '../queue/processors/activity-ingest.processor';
import { ActivityGpsRouteEntity } from '../activities/entities/activity-gps-route.entity';
import { TrainingPlansModule } from '../training-plans/training-plans.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([ConnectedSourceEntity, ActivityEntity, ActivityGpsRouteEntity]),
    BullModule.registerQueue({ name: 'activity-ingest' }),
    ActivitiesModule,
    HealthMetricsModule,
    ConfigModule,
    forwardRef(() => TrainingPlansModule),
  ],
  controllers: [SourcesController, StravaOAuthController, StravaWebhookController],
  providers: [SourcesService, StravaTokenService, FitParserService, ActivityIngestProcessor],
  exports: [SourcesService, StravaTokenService, FitParserService, TypeOrmModule],
})
export class SourcesModule {}
