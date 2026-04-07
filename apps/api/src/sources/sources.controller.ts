import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  ParseUUIDPipe,
  NotFoundException,
  HttpCode,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiConsumes } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UserEntity } from '../users/entities/user.entity';
import { SourcesService } from './sources.service';
import { FitParserService } from './fit-file/fit-parser.service';
import { HealthMetricsService } from '../health-metrics/health-metrics.service';
import { ActivityDedupService } from '../activities/activity-dedup.service';
import { UpdateSourceDto } from './dto/update-source.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConnectedSourceEntity } from './entities/connected-source.entity';
import { ActivityEntity } from '../activities/entities/activity.entity';

@ApiTags('sources')
@ApiBearerAuth()
@Controller('sources')
@UseGuards(JwtAuthGuard)
export class SourcesController {
  constructor(
    private readonly sourcesService: SourcesService,
    private readonly fitParser: FitParserService,
    private readonly metricsService: HealthMetricsService,
    private readonly dedupService: ActivityDedupService,
    @InjectQueue('activity-ingest') private readonly activityQueue: Queue,
    @InjectRepository(ConnectedSourceEntity)
    private readonly sourceRepo: Repository<ConnectedSourceEntity>,
    @InjectRepository(ActivityEntity)
    private readonly activityRepo: Repository<ActivityEntity>,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List all connected sources for the current user' })
  async listSources(@CurrentUser() user: UserEntity) {
    return this.sourcesService.findAllByUser(user.id);
  }

  @Post('fit-file')
  @ApiOperation({ summary: 'Upload and import a .FIT file activity' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 50 * 1024 * 1024 } }))
  async uploadFitFile(
    @CurrentUser() user: UserEntity,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    if (!this.fitParser.isFitFile(file.buffer)) {
      throw new BadRequestException('Invalid FIT file format');
    }

    // Find or create a fit_file source for this user
    let source = await this.sourceRepo.findOne({
      where: { user_id: user.id, provider: 'fit_file' },
    });

    if (!source) {
      source = await this.sourceRepo.save(
        this.sourceRepo.create({
          user_id: user.id,
          provider: 'fit_file',
          sync_status: 'idle',
          is_primary_activities: false,
          is_primary_metrics: false,
        }),
      );
    }

    const { activity, gpsPoints, healthMetrics } = await this.fitParser.parseBuffer(
      file.buffer,
      user.id,
      source.id,
    );

    // Save activity (with dedup)
    const savedActivity = await this.activityRepo.save(
      this.activityRepo.create({ ...activity }),
    );

    // Batch upsert health metrics from FIT file
    if (healthMetrics.length > 0) {
      await this.metricsService.batchUpsert(
        healthMetrics.map((m) => ({ ...m, source_id: source!.id })),
      );
    }

    return {
      activity_id: savedActivity.id,
      metrics_count: healthMetrics.length,
      has_gps: (gpsPoints?.length ?? 0) > 0,
    };
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update source primary-flag settings' })
  async updateSource(
    @CurrentUser() user: UserEntity,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSourceDto,
  ) {
    return this.sourcesService.update(user.id, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Disconnect and delete a connected source' })
  async deleteSource(
    @CurrentUser() user: UserEntity,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.sourcesService.delete(user.id, id);
  }

  @Post(':id/sync')
  @ApiOperation({ summary: 'Trigger manual sync for a connected source' })
  async triggerSync(
    @CurrentUser() user: UserEntity,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const source = await this.sourcesService.findOneByUser(user.id, id);

    if (source.provider !== 'strava') {
      throw new BadRequestException(`Manual sync not supported for provider: ${source.provider}`);
    }

    // Enqueue a full sync job
    await this.activityQueue.add(
      'manual-sync-strava',
      { userId: user.id, sourceId: source.id },
      { attempts: 3, backoff: { type: 'exponential', delay: 3000 } },
    );

    await this.sourcesService.markSyncing(source.id);

    return { message: 'Sync started', source_id: source.id };
  }
}
