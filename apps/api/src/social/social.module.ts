import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CacheModule } from '@nestjs/cache-manager';
import { JwtModule } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { FollowRelationshipEntity } from './entities/follow-relationship.entity';
import { FeedPostEntity } from './entities/feed-post.entity';
import { ReactionEntity, CommentEntity } from './entities/reaction-comment.entity';
import { ReportEntity } from './entities/report.entity';
import { UserEntity } from '../users/user.entity';
import { FollowService } from './follow.service';
import { SocialService } from './social.service';
import { FollowController } from './follow.controller';
import { SocialController } from './social.controller';
import { FeedGateway } from './feed.gateway';
import { FeedFanoutProcessor, FEED_FANOUT_QUEUE } from '../queue/processors/feed-fanout.processor';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      FollowRelationshipEntity,
      FeedPostEntity,
      ReactionEntity,
      CommentEntity,
      ReportEntity,
      UserEntity,
    ]),
    BullModule.registerQueue({ name: FEED_FANOUT_QUEUE }),
    CacheModule.register({ ttl: 300 }),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => ({
        secret: cfg.get<string>('JWT_SECRET'),
      }),
    }),
  ],
  controllers: [FollowController, SocialController],
  providers: [FollowService, SocialService, FeedGateway, FeedFanoutProcessor],
  exports: [FollowService, SocialService, FeedGateway],
})
export class SocialModule {}
