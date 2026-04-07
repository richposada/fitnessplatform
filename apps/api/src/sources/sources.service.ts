import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, Not } from 'typeorm';
import { ConnectedSourceEntity } from './entities/connected-source.entity';
import { UpdateSourceDto } from './dto/update-source.dto';

@Injectable()
export class SourcesService {
  constructor(
    @InjectRepository(ConnectedSourceEntity)
    private readonly sourceRepo: Repository<ConnectedSourceEntity>,
    private readonly dataSource: DataSource,
  ) {}

  async findAllByUser(userId: string): Promise<ConnectedSourceEntity[]> {
    return this.sourceRepo.find({
      where: { user_id: userId },
      order: { created_at: 'ASC' },
      select: {
        id: true,
        user_id: true,
        provider: true,
        external_user_id: true,
        scope: true,
        last_synced_at: true,
        sync_status: true,
        sync_error_message: true,
        is_primary_activities: true,
        is_primary_metrics: true,
        created_at: true,
        // exclude encrypted token fields
      },
    });
  }

  async findOneByUser(userId: string, sourceId: string): Promise<ConnectedSourceEntity> {
    const source = await this.sourceRepo.findOne({
      where: { id: sourceId, user_id: userId },
    });
    if (!source) {
      throw new NotFoundException(`Source ${sourceId} not found`);
    }
    return source;
  }

  async update(userId: string, sourceId: string, dto: UpdateSourceDto): Promise<ConnectedSourceEntity> {
    const source = await this.findOneByUser(userId, sourceId);

    // If setting this source as primary, unset any existing primary for that user
    await this.dataSource.transaction(async (manager) => {
      if (dto.is_primary_activities === true) {
        await manager.update(
          ConnectedSourceEntity,
          { user_id: userId, is_primary_activities: true, id: Not(sourceId) },
          { is_primary_activities: false },
        );
      }
      if (dto.is_primary_metrics === true) {
        await manager.update(
          ConnectedSourceEntity,
          { user_id: userId, is_primary_metrics: true, id: Not(sourceId) },
          { is_primary_metrics: false },
        );
      }
      Object.assign(source, dto);
      await manager.save(ConnectedSourceEntity, source);
    });

    return this.findOneByUser(userId, sourceId);
  }

  async delete(userId: string, sourceId: string): Promise<void> {
    const source = await this.findOneByUser(userId, sourceId);
    await this.sourceRepo.remove(source);
  }

  async markSyncing(sourceId: string): Promise<void> {
    await this.sourceRepo.update(sourceId, { sync_status: 'syncing', sync_error_message: null });
  }

  async markSyncComplete(sourceId: string): Promise<void> {
    await this.sourceRepo.update(sourceId, {
      sync_status: 'idle',
      last_synced_at: new Date(),
      sync_error_message: null,
    });
  }

  async markSyncError(sourceId: string, errorMessage: string): Promise<void> {
    await this.sourceRepo.update(sourceId, {
      sync_status: 'error',
      sync_error_message: errorMessage.slice(0, 500),
    });
  }
}
