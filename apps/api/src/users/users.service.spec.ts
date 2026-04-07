import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UsersService } from './users.service';
import { UserEntity } from './entities/user.entity';
import { UpdateUserDto } from './dto/update-user.dto';

const makeUser = (overrides: Partial<UserEntity> = {}): UserEntity => ({
  id: 'user-uuid-1',
  email: 'test@example.com',
  displayName: 'Test User',
  username: 'testuser',
  bio: null,
  avatarUrl: null,
  privacy: 'public',
  analyticsMode: 'beginner',
  preferredUnits: 'metric',
  ftpWatts: null,
  maxHrBpm: null,
  restHrBpm: null,
  passwordHash: 'hashed',
  mfaEnabled: false,
  mfaSecret: null,
  refreshTokenHash: null,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
  ...overrides,
});

describe('UsersService', () => {
  let service: UsersService;
  let repo: jest.Mocked<Repository<UserEntity>>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: getRepositoryToken(UserEntity),
          useValue: {
            findOne: jest.fn(),
            find: jest.fn(),
            update: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
    repo = module.get(getRepositoryToken(UserEntity));
  });

  describe('findById', () => {
    it('returns user when found', async () => {
      const user = makeUser();
      repo.findOne.mockResolvedValue(user);

      const result = await service.findById('user-uuid-1');

      expect(result).toEqual(user);
      expect(repo.findOne).toHaveBeenCalledWith({ where: { id: 'user-uuid-1' } });
    });

    it('throws NotFoundException when not found', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(service.findById('missing-id')).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('updates user fields and returns updated user', async () => {
      const updatedUser = makeUser({ displayName: 'New Name' });
      repo.findOne.mockResolvedValue(null); // username conflict check
      repo.update.mockResolvedValue({ affected: 1 } as any);
      repo.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce(updatedUser);

      const dto: UpdateUserDto = { displayName: 'New Name' };
      const result = await service.update('user-uuid-1', dto);

      expect(repo.update).toHaveBeenCalled();
      expect(result.displayName).toBe('New Name');
    });

    it('throws ConflictException if new username is taken by another user', async () => {
      const otherUser = makeUser({ id: 'other-uuid', username: 'taken' });
      repo.findOne.mockResolvedValue(otherUser);

      const dto: UpdateUserDto = { username: 'taken' };

      await expect(service.update('user-uuid-1', dto)).rejects.toThrow(ConflictException);
    });

    it('allows updating to own username without conflict error', async () => {
      const sameUser = makeUser({ username: 'testuser' });
      repo.findOne
        .mockResolvedValueOnce(sameUser) // finds user with same id - no conflict
        .mockResolvedValueOnce(sameUser); // final findById

      repo.update.mockResolvedValue({ affected: 1 } as any);

      const dto: UpdateUserDto = { username: 'testuser' };

      await expect(service.update('user-uuid-1', dto)).resolves.toBeDefined();
    });
  });

  describe('updateAvatar', () => {
    it('updates avatar URL and returns updated user', async () => {
      const user = makeUser({ avatarUrl: '/uploads/avatars/new.png' });
      repo.update.mockResolvedValue({ affected: 1 } as any);
      repo.findOne.mockResolvedValue(user);

      const result = await service.updateAvatar('user-uuid-1', '/uploads/avatars/new.png');

      expect(result.avatarUrl).toBe('/uploads/avatars/new.png');
    });
  });

  describe('search', () => {
    it('returns matching public users', async () => {
      const users = [makeUser({ displayName: 'Alice Runner', username: 'alice' })];
      repo.find.mockResolvedValue(users);

      const result = await service.search('alice');

      expect(result).toHaveLength(1);
      expect(result[0]?.username).toBe('alice');
    });

    it('limits results to 50 max regardless of requested limit', async () => {
      repo.find.mockResolvedValue([]);

      await service.search('query', 1000);

      expect(repo.find).toHaveBeenCalledWith(
        expect.objectContaining({ take: 50 }),
      );
    });
  });
});
