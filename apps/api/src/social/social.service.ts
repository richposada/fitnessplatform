import { Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { FeedPostEntity } from './entities/feed-post.entity';
import { FollowRelationshipEntity } from './entities/follow-relationship.entity';
import { ReactionEntity } from './entities/reaction-comment.entity';
import { CommentEntity } from './entities/reaction-comment.entity';

const FEED_CACHE_TTL = 300; // 5 minutes

function encodeCursor(createdAt: Date, id: string): string {
  return Buffer.from(`${createdAt.toISOString()}__${id}`).toString('base64');
}

function decodeCursor(cursor: string): { createdAt: string; id: string } | null {
  try {
    const raw = Buffer.from(cursor, 'base64').toString('utf8');
    const [createdAt, id] = raw.split('__');
    return { createdAt, id };
  } catch {
    return null;
  }
}

@Injectable()
export class SocialService {
  constructor(
    @InjectRepository(FeedPostEntity)
    private readonly postRepo: Repository<FeedPostEntity>,
    @InjectRepository(FollowRelationshipEntity)
    private readonly followRepo: Repository<FollowRelationshipEntity>,
    @InjectRepository(ReactionEntity)
    private readonly reactionRepo: Repository<ReactionEntity>,
    @InjectRepository(CommentEntity)
    private readonly commentRepo: Repository<CommentEntity>,
    @Inject(CACHE_MANAGER)
    private readonly cache: Cache,
  ) {}

  async getFeed(
    userId: string,
    cursor?: string,
    limit = 20,
  ): Promise<{ posts: FeedPostEntity[]; nextCursor: string | null }> {
    const cacheKey = `feed:${userId}`;

    if (!cursor) {
      const cached = await this.cache.get<FeedPostEntity[]>(cacheKey);
      if (cached) {
        return { posts: cached, nextCursor: cached.length === limit ? encodeCursor(cached[cached.length - 1].created_at, cached[cached.length - 1].id) : null };
      }
    }

    const followerIds = await this.getFollowerIds(userId);
    const authorIds = [...followerIds, userId];

    const qb = this.postRepo
      .createQueryBuilder('p')
      .where('p.user_id = ANY(:ids)', { ids: authorIds })
      .orderBy('p.created_at', 'DESC')
      .addOrderBy('p.id', 'DESC')
      .take(limit + 1);

    if (cursor) {
      const decoded = decodeCursor(cursor);
      if (decoded) {
        qb.andWhere(
          '(p.created_at, p.id) < (:createdAt, :id)',
          { createdAt: decoded.createdAt, id: decoded.id },
        );
      }
    }

    const rows = await qb.getMany();
    if (!rows.length) return { posts: [], nextCursor: null };

    const hasMore = rows.length > limit;
    const posts = hasMore ? rows.slice(0, limit) : rows;

    if (!cursor) {
      await this.cache.set(cacheKey, posts, FEED_CACHE_TTL);
    }

    const nextCursor = hasMore ? encodeCursor(posts[posts.length - 1].created_at, posts[posts.length - 1].id) : null;
    return { posts, nextCursor };
  }

  async createPost(
    userId: string,
    data: { activity_id?: string; content?: string; is_public?: boolean },
  ): Promise<FeedPostEntity> {
    const post = this.postRepo.create({
      user_id: userId,
      activity_id: data.activity_id ?? null,
      content: data.content ?? null,
      is_public: data.is_public ?? true,
    });
    const saved = await this.postRepo.save(post);
    await this.cache.del(`feed:${userId}`);
    return saved;
  }

  async addReaction(postId: string, userId: string, emojiCode: string): Promise<ReactionEntity> {
    const reaction = this.reactionRepo.create({ post_id: postId, user_id: userId, emoji_code: emojiCode });
    return this.reactionRepo.save(reaction);
  }

  async addComment(postId: string, userId: string, content: string): Promise<CommentEntity> {
    const comment = this.commentRepo.create({ post_id: postId, user_id: userId, content });
    return this.commentRepo.save(comment);
  }

  async getLeaderboard(metric: string, period: string): Promise<{ user_id: string; value: number }[]> {
    // Simple leaderboard: total activity duration per user over the last period
    const days = period === 'week' ? 7 : period === 'month' ? 30 : 7;
    const rows = await this.postRepo.manager.query(
      `SELECT a.user_id, COALESCE(SUM(a.duration_seconds),0)::int AS value
       FROM activities a
       WHERE a.started_at >= NOW() - INTERVAL '${days} days'
       GROUP BY a.user_id
       ORDER BY value DESC
       LIMIT 50`,
    );
    return rows as { user_id: string; value: number }[];
  }

  async getFollowerIds(userId: string): Promise<string[]> {
    const rels = await this.followRepo.find({
      where: { followee_id: userId, status: 'accepted' },
      select: ['follower_id'],
    });
    return rels.map((r) => r.follower_id);
  }
}
