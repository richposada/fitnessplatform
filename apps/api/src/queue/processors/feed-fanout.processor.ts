import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { SocialService } from '../social/social.service';
import { FeedGateway } from '../social/feed.gateway';

export const FEED_FANOUT_QUEUE = 'feed-fanout';
export const FEED_FANOUT_JOB = 'fanout-post';

export interface FeedFanoutJobData {
  postId: string;
  userId: string;
  eventType: string;
}

@Processor(FEED_FANOUT_QUEUE)
export class FeedFanoutProcessor extends WorkerHost {
  private readonly logger = new Logger(FeedFanoutProcessor.name);

  constructor(
    private readonly socialService: SocialService,
    private readonly feedGateway: FeedGateway,
  ) {
    super();
  }

  async process(job: Job<FeedFanoutJobData>): Promise<void> {
    const { postId, userId, eventType } = job.data;
    this.logger.log(`Fanning out event "${eventType}" for post ${postId} by user ${userId}`);

    const followerIds = await this.socialService.getFollowerIds(userId);

    for (const followerId of followerIds) {
      this.feedGateway.emitToUser(followerId, 'feed.new_post', { postId, userId, eventType });
    }

    this.logger.debug(`Delivered feed.new_post to ${followerIds.length} followers`);
  }
}
