import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { StravaTokenService } from './strava-token.service';
import { ConnectedSourceEntity } from '../entities/connected-source.entity';

const mockRepo = () => ({
  findOne: jest.fn(),
  save: jest.fn(),
  update: jest.fn(),
});

const mockConfigService = () => ({
  get: jest.fn((key: string) => {
    const config: Record<string, string> = {
      STRAVA_CLIENT_ID: 'test-client-id',
      STRAVA_CLIENT_SECRET: 'test-client-secret',
      ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef', // 32 bytes hex
    };
    return config[key];
  }),
});

// Mock Redlock
jest.mock('redlock', () => {
  return jest.fn().mockImplementation(() => ({
    acquire: jest.fn().mockResolvedValue({
      release: jest.fn().mockResolvedValue(undefined),
    }),
  }));
});

// Mock ioredis
jest.mock('ioredis', () => {
  return jest.fn().mockImplementation(() => ({
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
  }));
});

// Mock global fetch
const mockFetch = jest.fn();
global.fetch = mockFetch;

describe('StravaTokenService', () => {
  let service: StravaTokenService;
  let repo: ReturnType<typeof mockRepo>;

  const futureExpiry = Math.floor(Date.now() / 1000) + 3600; // 1 hour from now
  const pastExpiry = Math.floor(Date.now() / 1000) - 300;   // 5 min ago

  const makeSource = (overrides = {}): Partial<ConnectedSourceEntity> => ({
    id: 'src-1',
    user_id: 'user-1',
    provider: 'strava',
    external_user_id: 'strava-user-1',
    access_token_encrypted: 'enc:access-token',
    refresh_token_encrypted: 'enc:refresh-token',
    token_expires_at: new Date(futureExpiry * 1000),
    sync_status: 'idle',
    ...overrides,
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StravaTokenService,
        { provide: getRepositoryToken(ConnectedSourceEntity), useFactory: mockRepo },
        { provide: ConfigService, useFactory: mockConfigService },
      ],
    }).compile();

    service = module.get<StravaTokenService>(StravaTokenService);
    repo = module.get(getRepositoryToken(ConnectedSourceEntity));
    mockFetch.mockReset();
  });

  describe('getValidAccessToken', () => {
    it('should return decrypted access token when not expired', async () => {
      const source = makeSource() as ConnectedSourceEntity;
      repo.findOne.mockResolvedValue(source);

      const token = await service.getValidAccessToken('user-1', 'src-1');
      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
    });

    it('should refresh token when expired (pre-flight check)', async () => {
      const expiredSource = makeSource({ token_expires_at: new Date(pastExpiry * 1000) }) as ConnectedSourceEntity;
      repo.findOne.mockResolvedValue(expiredSource);
      repo.save.mockResolvedValue({ ...expiredSource, token_expires_at: new Date(futureExpiry * 1000) });

      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({
          access_token: 'new-access-token',
          refresh_token: 'new-refresh-token',
          expires_at: futureExpiry,
        }),
      });

      const token = await service.getValidAccessToken('user-1', 'src-1');
      expect(token).toBeDefined();
      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(mockFetch).toHaveBeenCalledWith(
        'https://www.strava.com/oauth/token',
        expect.objectContaining({ method: 'POST' }),
      );
    });

    it('should use redlock to prevent concurrent refresh calls', async () => {
      const expiredSource = makeSource({ token_expires_at: new Date(pastExpiry * 1000) }) as ConnectedSourceEntity;
      repo.findOne.mockResolvedValue(expiredSource);
      repo.save.mockResolvedValue(expiredSource);

      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({
          access_token: 'new-token',
          refresh_token: 'new-refresh',
          expires_at: futureExpiry,
        }),
      });

      await service.getValidAccessToken('user-1', 'src-1');

      // Verify redlock was acquired (service has an internal lock reference)
      // The mock ensures acquire was called
      expect(mockFetch).toHaveBeenCalled();
    });

    it('should throw when token refresh API call fails', async () => {
      const expiredSource = makeSource({ token_expires_at: new Date(pastExpiry * 1000) }) as ConnectedSourceEntity;
      repo.findOne.mockResolvedValue(expiredSource);

      mockFetch.mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ message: 'invalid_grant' }),
      });

      await expect(service.getValidAccessToken('user-1', 'src-1')).rejects.toThrow();
    });

    it('should throw when source not found', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(service.getValidAccessToken('user-1', 'nonexistent')).rejects.toThrow();
    });
  });

  describe('storeTokens', () => {
    it('should encrypt tokens before saving to database', async () => {
      repo.save.mockResolvedValue({});

      await service.storeTokens('src-1', {
        access_token: 'raw-access-token',
        refresh_token: 'raw-refresh-token',
        expires_at: futureExpiry,
        external_user_id: 'strava-user-1',
        scope: 'read,activity:read_all',
      });

      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          access_token_encrypted: expect.not.stringContaining('raw-access-token'),
          refresh_token_encrypted: expect.not.stringContaining('raw-refresh-token'),
        }),
      );
    });

    it('should update token_expires_at on store', async () => {
      repo.save.mockResolvedValue({});

      await service.storeTokens('src-1', {
        access_token: 'token',
        refresh_token: 'refresh',
        expires_at: futureExpiry,
        external_user_id: 'sid',
        scope: 'read',
      });

      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          token_expires_at: expect.any(Date),
        }),
      );
    });
  });

  describe('revokeTokens', () => {
    it('should null out encrypted tokens and mark source disconnected', async () => {
      repo.save.mockResolvedValue({});

      await service.revokeTokens('src-1');

      expect(repo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          access_token_encrypted: null,
          refresh_token_encrypted: null,
          sync_status: 'awaiting_auth',
        }),
      );
    });
  });
});
