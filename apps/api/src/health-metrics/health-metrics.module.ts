import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HealthMetricsController } from './health-metrics.controller';
import { HealthMetricsService } from './health-metrics.service';
import { HealthMetricEntity } from './entities/health-metric.entity';

@Module({
  imports: [TypeOrmModule.forFeature([HealthMetricEntity])],
  controllers: [HealthMetricsController],
  providers: [HealthMetricsService],
  exports: [HealthMetricsService, TypeOrmModule],
})
export class HealthMetricsModule {}
