import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AnalyticsService } from './analytics.service';
import { GetTrendsDto, GetPmcDto, GetMetricsRangeDto, VALID_CATEGORIES } from './dto/analytics.dto';

@ApiTags('analytics')
@UseGuards(JwtAuthGuard)
@Controller()
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('analytics/trends')
  @ApiOperation({ summary: 'Get metric trend data for a given category and period' })
  getTrends(
    @CurrentUser() user: { id: string },
    @Query() dto: GetTrendsDto,
  ) {
    return this.analyticsService.getTrends(user.id, dto.category, dto.period);
  }

  @Get('analytics/pmc')
  @ApiOperation({ summary: 'Get current CTL/ATL/TSB (Performance Management Chart) data' })
  getPmc(
    @CurrentUser() user: { id: string },
    @Query() dto: GetPmcDto,
  ) {
    return this.analyticsService.getPmc(user.id, dto.days);
  }

  @Get('metrics/:category')
  @ApiOperation({ summary: 'Get health metric time-series data for a category' })
  getMetricsRange(
    @CurrentUser() user: { id: string },
    @Param('category') category: string,
    @Query() dto: GetMetricsRangeDto,
  ) {
    if (!(VALID_CATEGORIES as readonly string[]).includes(category)) {
      // Validation handled at pipe level via Param — returning early for explicit guard
      const { BadRequestException } = require('@nestjs/common');
      throw new BadRequestException(`Invalid category: ${category}`);
    }

    return this.analyticsService.getMetricsRange(
      user.id,
      category as any,
      dto.from,
      dto.to,
      dto.aggregation,
    );
  }
}
