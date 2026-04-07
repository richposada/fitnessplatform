import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UserEntity } from '../users/entities/user.entity';
import { HealthMetricsService } from './health-metrics.service';

@ApiTags('metrics')
@ApiBearerAuth()
@Controller('metrics')
@UseGuards(JwtAuthGuard)
export class HealthMetricsController {
  constructor(private readonly metricsService: HealthMetricsService) {}

  @Get('summary/today')
  @ApiOperation({ summary: "Return today's health summary: steps, active calories, resting HR, last sleep, weekly active minutes" })
  getSummaryToday(@CurrentUser() user: UserEntity) {
    return this.metricsService.getSummaryToday(user.id);
  }
}
