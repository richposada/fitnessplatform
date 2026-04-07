import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { TrainingPlansService } from './training-plans.service';
import { CreateSubscriptionDto, UpdateLogStatusDto } from './dto/training-plans.dto';

@ApiTags('subscriptions')
@UseGuards(JwtAuthGuard)
@Controller('subscriptions')
export class SubscriptionsController {
  constructor(private readonly plansService: TrainingPlansService) {}

  @Post()
  @ApiOperation({ summary: 'Subscribe to a training plan' })
  create(
    @CurrentUser() user: { id: string },
    @Body() dto: CreateSubscriptionDto,
  ) {
    return this.plansService.createSubscription(user.id, dto);
  }

  @Get('active')
  @ApiOperation({ summary: 'Get all active subscriptions for the current user' })
  getActive(@CurrentUser() user: { id: string }) {
    return this.plansService.getActiveSubscriptions(user.id);
  }

  @Get(':id/calendar')
  @ApiOperation({ summary: 'Get full calendar with completion status for a subscription' })
  getCalendar(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
  ) {
    return this.plansService.getSubscriptionCalendar(user.id, id);
  }

  @Patch(':id/calendar/:logId')
  @ApiOperation({ summary: 'Manually update a workout log status (skip, reschedule, etc.)' })
  updateLog(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
    @Param('logId') logId: string,
    @Body() dto: UpdateLogStatusDto,
  ) {
    return this.plansService.updateLogStatus(user.id, id, logId, dto);
  }

  @Get(':id/progress')
  @ApiOperation({ summary: 'Get completion percentage and workout stats for a subscription' })
  getProgress(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
  ) {
    return this.plansService.getSubscriptionProgress(user.id, id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Cancel (soft-delete) a subscription' })
  cancel(
    @CurrentUser() user: { id: string },
    @Param('id') id: string,
  ) {
    return this.plansService.cancelSubscription(user.id, id);
  }
}
