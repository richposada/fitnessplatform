import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import { UserEntity } from './entities/user.entity';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly repo: Repository<UserEntity>,
  ) {}

  async findById(id: string): Promise<UserEntity> {
    const user = await this.repo.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException(`User ${id} not found`);
    }
    return user;
  }

  async findByUsername(username: string): Promise<UserEntity> {
    const user = await this.repo.findOne({ where: { username } });
    if (!user) {
      throw new NotFoundException(`Username ${username} not found`);
    }
    return user;
  }

  async update(id: string, dto: UpdateUserDto): Promise<UserEntity> {
    if (dto.username) {
      const existing = await this.repo.findOne({ where: { username: dto.username } });
      if (existing && existing.id !== id) {
        throw new ConflictException('Username already taken');
      }
    }

    await this.repo.update(id, {
      ...(dto.displayName !== undefined && { displayName: dto.displayName }),
      ...(dto.bio !== undefined && { bio: dto.bio }),
      ...(dto.username !== undefined && { username: dto.username }),
      ...(dto.privacy !== undefined && { privacy: dto.privacy }),
      ...(dto.analyticsMode !== undefined && { analyticsMode: dto.analyticsMode }),
      ...(dto.preferredUnits !== undefined && { preferredUnits: dto.preferredUnits }),
      ...(dto.ftpWatts !== undefined && { ftpWatts: dto.ftpWatts }),
      ...(dto.maxHrBpm !== undefined && { maxHrBpm: dto.maxHrBpm }),
      ...(dto.restHrBpm !== undefined && { restHrBpm: dto.restHrBpm }),
    });

    return this.findById(id);
  }

  async updateAvatar(id: string, avatarUrl: string): Promise<UserEntity> {
    await this.repo.update(id, { avatarUrl });
    return this.findById(id);
  }

  async search(query: string, limit = 20): Promise<UserEntity[]> {
    return this.repo.find({
      where: [
        { displayName: ILike(`%${query}%`), privacy: 'public' },
        { username: ILike(`%${query}%`), privacy: 'public' },
      ],
      take: Math.min(limit, 50),
      order: { username: 'ASC' },
    });
  }
}
