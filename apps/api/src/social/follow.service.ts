import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FollowRelationshipEntity } from './entities/follow-relationship.entity';
import { UserEntity } from '../users/user.entity';

@Injectable()
export class FollowService {
  constructor(
    @InjectRepository(FollowRelationshipEntity)
    private readonly followRepo: Repository<FollowRelationshipEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
  ) {}

  async follow(followerId: string, followeeId: string): Promise<FollowRelationshipEntity> {
    if (followerId === followeeId) {
      throw new BadRequestException('Cannot follow yourself');
    }

    const existing = await this.followRepo.findOne({
      where: { follower_id: followerId, followee_id: followeeId },
    });
    if (existing) {
      return existing;
    }

    const followee = await this.userRepo.findOne({ where: { id: followeeId } });
    if (!followee) {
      throw new NotFoundException('User not found');
    }

    const status = (followee as any).is_private ? 'pending' : 'accepted';
    const rel = this.followRepo.create({ follower_id: followerId, followee_id: followeeId, status });
    return this.followRepo.save(rel);
  }

  async unfollow(followerId: string, followeeId: string): Promise<void> {
    const rel = await this.followRepo.findOne({
      where: { follower_id: followerId, followee_id: followeeId },
    });
    if (!rel) return;
    await this.followRepo.remove(rel);
  }

  async acceptRequest(followerId: string, followeeId: string): Promise<FollowRelationshipEntity> {
    const rel = await this.followRepo.findOne({
      where: { follower_id: followerId, followee_id: followeeId, status: 'pending' },
    });
    if (!rel) {
      throw new NotFoundException('Follow request not found');
    }
    rel.status = 'accepted';
    return this.followRepo.save(rel);
  }

  async getFollowers(userId: string): Promise<FollowRelationshipEntity[]> {
    return this.followRepo.find({
      where: { followee_id: userId, status: 'accepted' },
      relations: ['follower'],
    });
  }

  async getFollowing(userId: string): Promise<FollowRelationshipEntity[]> {
    return this.followRepo.find({
      where: { follower_id: userId, status: 'accepted' },
      relations: ['followee'],
    });
  }

  async getPendingRequests(userId: string): Promise<FollowRelationshipEntity[]> {
    return this.followRepo.find({
      where: { followee_id: userId, status: 'pending' },
      relations: ['follower'],
    });
  }
}
