import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as admin from 'firebase-admin';
import { DeviceTokenEntity } from './entities/notification.entity';

export const THROTTLE_WINDOW_MS = 60 * 60 * 1000; // 1 hour

type Platform = 'ios' | 'android' | 'web';

interface RegisterDeviceDto {
  device_id: string;
  token: string;
  platform: Platform;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  /** in-memory throttle map: `${userId}:${category}` → last sent timestamp */
  private readonly throttleMap = new Map<string, number>();

  constructor(
    @InjectRepository(DeviceTokenEntity)
    private readonly deviceTokenRepo: Repository<DeviceTokenEntity>,
  ) {
    if (admin.apps.length === 0) {
      admin.initializeApp();
    }
  }

  async registerDevice(userId: string, dto: RegisterDeviceDto): Promise<DeviceTokenEntity> {
    const existing = await this.deviceTokenRepo.findOne({
      where: { device_id: dto.device_id },
    });

    if (existing) {
      existing.token = dto.token;
      existing.platform = dto.platform;
      existing.user_id = userId;
      return this.deviceTokenRepo.save(existing);
    }

    const entity = this.deviceTokenRepo.create({
      user_id: userId,
      device_id: dto.device_id,
      token: dto.token,
      platform: dto.platform,
    });
    return this.deviceTokenRepo.save(entity);
  }

  async removeDevice(userId: string, deviceId: string): Promise<void> {
    await this.deviceTokenRepo.delete({ user_id: userId, device_id: deviceId });
  }

  async getPreferences(userId: string): Promise<{ plan_reminders: boolean; social_interactions: boolean }> {
    // Stored per user — default to true for now; if a preferences table is added later, query it here
    return { plan_reminders: true, social_interactions: true };
  }

  async updatePreferences(
    userId: string,
    prefs: Partial<{ plan_reminders: boolean; social_interactions: boolean }>,
  ): Promise<{ plan_reminders: boolean; social_interactions: boolean }> {
    // In a full implementation this would persist to a preferences table
    return { plan_reminders: prefs.plan_reminders ?? true, social_interactions: prefs.social_interactions ?? true };
  }

  async sendToUser(
    userId: string,
    notification: { title: string; body: string; data?: Record<string, string> },
    category = 'general',
  ): Promise<void> {
    const throttleKey = `${userId}:${category}`;
    const lastSent = this.throttleMap.get(throttleKey) ?? 0;
    if (Date.now() - lastSent < THROTTLE_WINDOW_MS) {
      this.logger.debug(`Throttled notification for ${userId} category ${category}`);
      return;
    }

    const tokens = await this.deviceTokenRepo.find({ where: { user_id: userId } });
    if (!tokens.length) return;

    const messages: admin.messaging.Message[] = tokens.map((dt) => ({
      token: dt.token,
      notification: { title: notification.title, body: notification.body },
      data: notification.data ?? {},
    }));

    const batchResponse = await admin.messaging().sendEach(messages);
    this.throttleMap.set(throttleKey, Date.now());

    // Clean up stale tokens
    const staleDeviceIds: string[] = [];
    batchResponse.responses.forEach((resp, idx) => {
      if (!resp.success) {
        const errCode = (resp.error as any)?.errorInfo?.code ?? '';
        if (errCode === 'messaging/registration-token-not-registered') {
          staleDeviceIds.push(tokens[idx].device_id);
        }
      }
    });

    if (staleDeviceIds.length) {
      await this.deviceTokenRepo.delete(staleDeviceIds.map((d) => ({ device_id: d }) as any));
    }
  }
}
