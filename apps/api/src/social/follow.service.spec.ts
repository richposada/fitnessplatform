import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { FollowService } from './follow.service';
import { FollowRelationshipEntity } from './entities/follow-relationship.entity';
import { UserEntity } from '../users/entities/user.entity';

const mockFollowRepo = {
  findOne: jest.fn(),
  save: jest.fn(),
  delete: jest.fn(),
  find: jest.fn(),
  createQueryBuilder: jest.fn(),
};
const mockUserRepo = {
  findOne: jest.fn(),
};

describe('FollowService', () => {
  let service: FollowService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FollowService,
        { provide: getRepositoryToken(FollowRelationshipEntity), useValue: mockFollowRepo },
        { provide: getRepositoryToken(UserEntity), useValue: mockUserRepo },
      ],
    }).compile();
    service = module.get(FollowService);
  });

  describe('follow', () => {
    it('should throw if follower tries to follow themselves', async () => {
      await expect(service.follow('user-1', 'user-1')).rejects.toThrow('Cannot follow yourself');
    });

    it('should throw if target user does not exist', async () => {
      mockUserRepo.findOne.mockResolvedValue(null);
      await expect(service.follow('user-1', 'user-2')).rejects.toThrow();
    });

    it('should create an accepted relationship for public accounts', async () => {
      mockUserRepo.findOne.mockResolvedValue({ id: 'user-2', is_private: false });
      mockFollowRepo.findOne.mockResolvedValue(null);
      mockFollowRepo.save.mockResolvedValue({ id: 'rel-1', status: 'accepted' });

      const result = await service.follow('user-1', 'user-2');
      expect(result.status).toBe('accepted');
    });

    it('should create a pending relationship for private accounts', async () => {
      mockUserRepo.findOne.mockResolvedValue({ id: 'user-2', is_private: true });
      mockFollowRepo.findOne.mockResolvedValue(null);
      mockFollowRepo.save.mockResolvedValue({ id: 'rel-1', status: 'pending' });

      const result = await service.follow('user-1', 'user-2');
      expect(result.status).toBe('pending');
    });

    it('should not create duplicate relationship', async () => {
      mockUserRepo.findOne.mockResolvedValue({ id: 'user-2', is_private: false });
      mockFollowRepo.findOne.mockResolvedValue({ id: 'rel-existing', status: 'accepted' });

      const result = await service.follow('user-1', 'user-2');
      expect(mockFollowRepo.save).not.toHaveBeenCalled();
      expect(result.status).toBe('accepted');
    });
  });

  describe('unfollow', () => {
    it('should delete existing relationship', async () => {
      mockFollowRepo.findOne.mockResolvedValue({ id: 'rel-1' });
      mockFollowRepo.delete.mockResolvedValue({});
      await service.unfollow('user-1', 'user-2');
      expect(mockFollowRepo.delete).toHaveBeenCalledWith({ id: 'rel-1' });
    });

    it('should not throw if relationship does not exist', async () => {
      mockFollowRepo.findOne.mockResolvedValue(null);
      await expect(service.unfollow('user-1', 'user-2')).resolves.toBeUndefined();
    });
  });

  describe('acceptRequest', () => {
    it('should set status to accepted', async () => {
      const rel = { id: 'rel-1', followee_id: 'user-2', status: 'pending' };
      mockFollowRepo.findOne.mockResolvedValue(rel);
      mockFollowRepo.save.mockResolvedValue({ ...rel, status: 'accepted' });

      const result = await service.acceptRequest('user-2', 'rel-1');
      expect(result.status).toBe('accepted');
    });

    it('should throw if request not found or does not belong to user', async () => {
      mockFollowRepo.findOne.mockResolvedValue(null);
      await expect(service.acceptRequest('user-2', 'rel-1')).rejects.toThrow();
    });
  });

  describe('getFollowers / getFollowing', () => {
    it('should return accepted follower list', async () => {
      mockFollowRepo.find.mockResolvedValue([{ followee_id: 'user-2', follower: { id: 'user-1' } }]);
      const result = await service.getFollowers('user-2');
      expect(result).toHaveLength(1);
    });

    it('should return accepted following list', async () => {
      mockFollowRepo.find.mockResolvedValue([{ follower_id: 'user-1', followee: { id: 'user-2' } }]);
      const result = await service.getFollowing('user-1');
      expect(result).toHaveLength(1);
    });
  });
});
