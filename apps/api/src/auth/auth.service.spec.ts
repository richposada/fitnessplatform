import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { UserEntity } from '../users/entities/user.entity';
import { RegisterDto, LoginDto, RefreshTokenDto } from './dto/auth.dto';

const mockUser: UserEntity = {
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
};

describe('AuthService', () => {
  let service: AuthService;
  let usersRepo: jest.Mocked<Repository<UserEntity>>;
  let jwtService: jest.Mocked<JwtService>;
  let configService: jest.Mocked<ConfigService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: getRepositoryToken(UserEntity),
          useValue: {
            findOne: jest.fn(),
            create: jest.fn(),
            save: jest.fn(),
            update: jest.fn(),
          },
        },
        {
          provide: JwtService,
          useValue: {
            signAsync: jest.fn(),
            verify: jest.fn(),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            getOrThrow: jest.fn().mockReturnValue('test-secret-at-least-32-chars-long'),
            get: jest.fn().mockReturnValue('15m'),
          },
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    usersRepo = module.get(getRepositoryToken(UserEntity));
    jwtService = module.get(JwtService);
    configService = module.get(ConfigService);
  });

  describe('register', () => {
    const dto: RegisterDto = {
      email: 'new@example.com',
      password: 'SecurePass123!',
      displayName: 'New User',
      username: 'newuser',
    };

    it('creates a new user and returns tokens', async () => {
      usersRepo.findOne.mockResolvedValue(null);
      usersRepo.create.mockReturnValue({ ...mockUser, ...dto });
      usersRepo.save.mockResolvedValue({ ...mockUser, ...dto });
      usersRepo.update.mockResolvedValue({ affected: 1 } as any);
      jwtService.signAsync
        .mockResolvedValueOnce('access-token')
        .mockResolvedValueOnce('refresh-token');

      const result = await service.register(dto);

      expect(result.accessToken).toBe('access-token');
      expect(result.refreshToken).toBe('refresh-token');
      expect(usersRepo.create).toHaveBeenCalled();
      expect(usersRepo.save).toHaveBeenCalled();
    });

    it('throws ConflictException if email already exists', async () => {
      usersRepo.findOne.mockResolvedValue(mockUser);

      await expect(service.register(dto)).rejects.toThrow(ConflictException);
    });

    it('throws ConflictException if username already taken', async () => {
      usersRepo.findOne
        .mockResolvedValueOnce(null) // email check
        .mockResolvedValueOnce(mockUser); // username check

      await expect(service.register(dto)).rejects.toThrow(ConflictException);
    });
  });

  describe('login', () => {
    const dto: LoginDto = { email: 'test@example.com', password: 'password' };

    it('returns tokens for valid credentials', async () => {
      const userWithHash = { ...mockUser, passwordHash: await bcrypt.hash('password', 10) };
      usersRepo.findOne.mockResolvedValue(userWithHash);
      usersRepo.update.mockResolvedValue({ affected: 1 } as any);
      jwtService.signAsync
        .mockResolvedValueOnce('access-token')
        .mockResolvedValueOnce('refresh-token');

      const result = await service.login(dto);

      expect(result.accessToken).toBe('access-token');
    });

    it('throws UnauthorizedException for wrong password', async () => {
      const userWithHash = { ...mockUser, passwordHash: await bcrypt.hash('correct', 10) };
      usersRepo.findOne.mockResolvedValue(userWithHash);

      await expect(service.login(dto)).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException if user not found', async () => {
      usersRepo.findOne.mockResolvedValue(null);

      await expect(service.login(dto)).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('refresh', () => {
    const dto: RefreshTokenDto = { refreshToken: 'old-refresh' };

    it('issues new token pair for valid refresh token', async () => {
      const refreshHash = await bcrypt.hash('old-refresh', 10);
      const user = { ...mockUser, refreshTokenHash: refreshHash };

      configService.getOrThrow.mockReturnValue('test-refresh-secret');
      jwtService.verify.mockReturnValue({ sub: user.id, email: user.email });
      usersRepo.findOne.mockResolvedValue(user);
      usersRepo.update.mockResolvedValue({ affected: 1 } as any);
      jwtService.signAsync
        .mockResolvedValueOnce('new-access')
        .mockResolvedValueOnce('new-refresh');

      const result = await service.refresh(dto);

      expect(result.accessToken).toBe('new-access');
      expect(result.refreshToken).toBe('new-refresh');
    });

    it('throws UnauthorizedException for invalid JWT', async () => {
      jwtService.verify.mockImplementation(() => {
        throw new Error('Invalid token');
      });

      await expect(service.refresh(dto)).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException when refresh token hash does not match', async () => {
      const user = { ...mockUser, refreshTokenHash: await bcrypt.hash('different-token', 10) };
      jwtService.verify.mockReturnValue({ sub: user.id });
      usersRepo.findOne.mockResolvedValue(user);

      await expect(service.refresh(dto)).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('logout', () => {
    it('clears the refresh token hash', async () => {
      usersRepo.update.mockResolvedValue({ affected: 1 } as any);

      await service.logout('user-uuid-1');

      expect(usersRepo.update).toHaveBeenCalledWith('user-uuid-1', { refreshTokenHash: null });
    });
  });
});
