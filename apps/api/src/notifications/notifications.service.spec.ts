import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotificationsService, THROTTLE_WINDOW_MS } from './notifications.service';
import { NotificationEntity } from './entities/notification.entity';
import { DeviceTokenEntity } from './entities/device-token.entity';
import * as admin from 'firebase-admin';

jest.mock('firebase-admin', () => ({
  apps: [],
  initializeApp: jest.fn(),
  credential: { cert: jest.fn() },
  messaging: jest.fn(() => ({
    sendEach: jest.fn(),
  })),
}));

const mockNotifRepo = {
  save: jest.fn(),
  find: jest.fn(),
};
const mockTokenRepo = {
  find: jest.fn(),
  findOne: jest.fn(),
  save: jest.fn(),
  delete: jest.fn(),
};

describe('NotificationsService', () => {
  let service: NotificationsService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsService,
        { provide: getRepositoryToken(NotificationEntity), useValue: mockNotifRepo },
        { provide: getRepositoryToken(DeviceTokenEntity), useValue: mockTokenRepo },
      ],
    }).compile();
    service = module.get(NotificationsService);
  });

  describe('sendToUser', () => {
    it('should send to all device tokens for the user', async () => {
      mockTokenRepo.find.mockResolvedValue([
        { token: 'tkn-a', platform: 'ios' },
        { token: 'tkn-b', platform: 'android' },
      ]);
      const messaging = (admin.messaging as jest.Mock)();
      messaging.sendEach.mockResolvedValue({ responses: [{ success: true }, { success: true }] });

      await service.sendToUser('user-1', { title: 'Test', body: 'Hello' }, 'social');
      expect(messaging.sendEach).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ token: 'tkn-a' }),
          expect.objectContaining({ token: 'tkn-b' }),
        ]),
      );
    });

    it('should not send if no device tokens found', async () => {
      mockTokenRepo.find.mockResolvedValue([]);
      const messaging = (admin.messaging as jest.Mock)();
      await service.sendToUser('user-1', { title: 'Ghost', body: 'Nobody' }, 'social');
      expect(messaging.sendEach).not.toHaveBeenCalled();
    });

    it('should remove stale tokens on registration-token-not-registered error', async () => {
      mockTokenRepo.find.mockResolvedValue([{ token: 'stale', device_id: 'dev-stale' }]);
      const messaging = (admin.messaging as jest.Mock)();
      messaging.sendEach.mockResolvedValue({
        responses: [
          {
            success: false,
            error: { code: 'messaging/registration-token-not-registered' },
          },
        ],
      });

      await service.sendToUser('user-1', { title: 'Hi', body: 'X' }, 'social');
      expect(mockTokenRepo.delete).toHaveBeenCalledWith({ token: 'stale' });
    });
  });

  describe('throttle', () => {
    it('should not send duplicate notifications within throttle window', async () => {
      mockTokenRepo.find.mockResolvedValue([{ token: 'tkn' }]);
      const messaging = (admin.messaging as jest.Mock)();
      messaging.sendEach.mockResolvedValue({ responses: [{ success: true }] });

      await service.sendToUser('user-1', { title: 'A', body: 'B' }, 'social');
      await service.sendToUser('user-1', { title: 'A', body: 'B' }, 'social'); // duplicate within window

      expect(messaging.sendEach).toHaveBeenCalledTimes(1);
    });
  });

  describe('registerDevice', () => {
    it('should upsert device token', async () => {
      mockTokenRepo.findOne.mockResolvedValue(null);
      mockTokenRepo.save.mockResolvedValue({ id: 'dt-1' });
      await service.registerDevice('user-1', 'dev-1', 'tkn-new', 'ios');
      expect(mockTokenRepo.save).toHaveBeenCalled();
    });

    it('should update existing token for same device_id', async () => {
      mockTokenRepo.findOne.mockResolvedValue({ id: 'dt-old', token: 'old', device_id: 'dev-1' });
      mockTokenRepo.save.mockResolvedValue({ id: 'dt-old', token: 'tkn-new' });
      await service.registerDevice('user-1', 'dev-1', 'tkn-new', 'ios');
      expect(mockTokenRepo.save).toHaveBeenCalledWith(expect.objectContaining({ token: 'tkn-new' }));
    });
  });
});
