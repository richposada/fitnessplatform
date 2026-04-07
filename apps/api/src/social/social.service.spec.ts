import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { SocialService } from './social.service';
import { FeedPostEntity } from './entities/feed-post.entity';
import { FollowRelationshipEntity } from './entities/follow-relationship.entity';

const mockPostRepo = {
  createQueryBuilder: jest.fn(),
  save: jest.fn(),
  findOne: jest.fn(),
};
const mockFollowRepo = {
  find: jest.fn(),
};
const mockCacheManager = {
  get: jest.fn(),
  set: jest.fn(),
  del: jest.fn(),
};

const createQBMock = (rows: any[] = []) => ({
  innerJoin: jest.fn().mockReturnThis(),
  where: jest.fn().mockReturnThis(),
  andWhere: jest.fn().mockReturnThis(),
  orderBy: jest.fn().mockReturnThis(),
  limit: jest.fn().mockReturnThis(),
  leftJoinAndSelect: jest.fn().mockReturnThis(),
  getMany: jest.fn().mockResolvedValue(rows),
});

describe('SocialService', () => {
  let service: SocialService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SocialService,
        { provide: getRepositoryToken(FeedPostEntity), useValue: mockPostRepo },
        { provide: getRepositoryToken(FollowRelationshipEntity), useValue: mockFollowRepo },
        { provide: CACHE_MANAGER, useValue: mockCacheManager },
      ],
    }).compile();
    service = module.get(SocialService);
  });

  describe('getFeed', () => {
    it('should return cached feed if available', async () => {
      const cached = [{ id: 'post-1' }];
      mockCacheManager.get.mockResolvedValue(cached);

      const result = await service.getFeed('user-1', null, 10);
      expect(result).toEqual(cached);
      expect(mockPostRepo.createQueryBuilder).not.toHaveBeenCalled();
    });

    it('should query DB and cache result on cache miss', async () => {
      mockCacheManager.get.mockResolvedValue(null);
      const qb = createQBMock([{ id: 'post-2' }]);
      mockPostRepo.createQueryBuilder.mockReturnValue(qb);

      const result = await service.getFeed('user-1', null, 10);
      expect(result).toHaveLength(1);
      expect(mockCacheManager.set).toHaveBeenCalled();
    });

    it('should not cache empty results', async () => {
      mockCacheManager.get.mockResolvedValue(null);
      const qb = createQBMock([]);
      mockPostRepo.createQueryBuilder.mockReturnValue(qb);

      await service.getFeed('user-1', null, 10);
      expect(mockCacheManager.set).not.toHaveBeenCalled();
    });

    it('should apply cursor-based pagination when cursor provided', async () => {
      mockCacheManager.get.mockResolvedValue(null);
      const qb = createQBMock([{ id: 'post-3' }]);
      mockPostRepo.createQueryBuilder.mockReturnValue(qb);

      await service.getFeed('user-1', 'encoded-cursor', 5);
      expect(qb.andWhere).toHaveBeenCalled();
    });

    it('should limit results to requested page size', async () => {
      mockCacheManager.get.mockResolvedValue(null);
      const qb = createQBMock([]);
      mockPostRepo.createQueryBuilder.mockReturnValue(qb);

      await service.getFeed('user-1', null, 20);
      expect(qb.limit).toHaveBeenCalledWith(20);
    });
  });

  describe('createPost', () => {
    it('should create and save a feed post', async () => {
      mockPostRepo.save.mockResolvedValue({ id: 'post-new', user_id: 'user-1' });
      const result = await service.createPost('user-1', 'act-1', 'Great ride today!');
      expect(result).toHaveProperty('id', 'post-new');
      expect(mockCacheManager.del).toHaveBeenCalled(); // invalidates user's cache
    });
  });

  describe('fanout', () => {
    it('should return follower IDs for fan-out', async () => {
      mockFollowRepo.find.mockResolvedValue([
        { follower_id: 'a', status: 'accepted' },
        { follower_id: 'b', status: 'accepted' },
      ]);
      const ids = await service.getFollowerIds('user-1');
      expect(ids).toEqual(expect.arrayContaining(['a', 'b']));
    });
  });
});
