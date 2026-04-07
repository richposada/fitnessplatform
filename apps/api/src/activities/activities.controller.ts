import { Controller, Get, Patch, Param, Body, Query, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UserEntity } from '../users/entities/user.entity';
import { ActivitiesService } from './activities.service';
import { ListActivitiesDto, UpdateActivityDto } from './dto/activity.dto';

@ApiTags('activities')
@ApiBearerAuth()
@Controller('activities')
@UseGuards(JwtAuthGuard)
export class ActivitiesController {
  constructor(private readonly activitiesService: ActivitiesService) {}

  @Get()
  @ApiOperation({ summary: 'List activities for the current user (paginated)' })
  list(@CurrentUser() user: UserEntity, @Query() dto: ListActivitiesDto) {
    return this.activitiesService.findAll(user.id, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single activity by ID' })
  getOne(
    @CurrentUser() user: UserEntity,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.activitiesService.findOne(user.id, id);
  }

  @Get(':id/route')
  @ApiOperation({ summary: 'Get GPS route GeoJSON for an activity' })
  getRoute(
    @CurrentUser() user: UserEntity,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.activitiesService.findRoute(user.id, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update activity name and notes' })
  update(
    @CurrentUser() user: UserEntity,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateActivityDto,
  ) {
    return this.activitiesService.update(user.id, id, dto);
  }
}
