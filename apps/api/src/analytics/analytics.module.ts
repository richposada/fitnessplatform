import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { PmcDailyEntity } from './entities/pmc-daily.entity';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';
import { TssComputationService } from './tss-computation.service';
import { PmcComputationService } from './pmc-computation.service';
import { PmcNightlyProcessor, PMC_NIGHTLY_QUEUE } from '../queue/processors/pmc-nightly.processor';
import { HealthMetricEntity } from '../health-metrics/entities/health-metric.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([PmcDailyEntity, HealthMetricEntity]),
    BullModule.registerQueue({ name: PMC_NIGHTLY_QUEUE }),
    ScheduleModule.forRoot(),
  ],
  controllers: [AnalyticsController],
  providers: [
    AnalyticsService,
    TssComputationService,
    PmcComputationService,
    PmcNightlyProcessor,
  ],
  exports: [AnalyticsService, TssComputationService, PmcComputationService],
})
export class AnalyticsModule {}
