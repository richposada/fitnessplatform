import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';
import { DataSource } from 'typeorm';
import { JwtService } from '@nestjs/jwt';

describe('Notifications (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let jwtService: JwtService;
  let userId: string;
  let token: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }));
    await app.init();

    dataSource = moduleFixture.get(DataSource);
    jwtService = moduleFixture.get(JwtService);

    const res = await dataSource.query(
      `INSERT INTO users (email, password_hash, name, is_email_verified)
       VALUES ($1,$2,$3,true) RETURNING id`,
      ['notif-e2e@ex.com', '$2b$10$hash', 'Notif User'],
    );
    userId = res[0].id;
    token = jwtService.sign({ sub: userId, email: 'notif-e2e@ex.com' });
  });

  afterAll(async () => {
    await dataSource.query(`DELETE FROM users WHERE email = $1`, ['notif-e2e@ex.com']);
    await app.close();
  });

  // ── Device token registration ────────────────────────────────────────────────

  describe('POST /api/v1/notifications/devices', () => {
    it('should return 401 without token', () =>
      request(app.getHttpServer())
        .post('/api/v1/notifications/devices')
        .send({ device_id: 'dev-1', token: 'fcm-token-abc', platform: 'ios' })
        .expect(401));

    it('should register a device token', () =>
      request(app.getHttpServer())
        .post('/api/v1/notifications/devices')
        .set('Authorization', `Bearer ${token}`)
        .send({ device_id: 'dev-1', token: 'fcm-token-abc', platform: 'ios' })
        .expect(201)
        .expect((res) => {
          expect(res.body).toHaveProperty('id');
          expect(res.body.device_id).toBe('dev-1');
        }));

    it('should upsert when same device_id is registered again', () =>
      request(app.getHttpServer())
        .post('/api/v1/notifications/devices')
        .set('Authorization', `Bearer ${token}`)
        .send({ device_id: 'dev-1', token: 'fcm-token-xyz', platform: 'ios' })
        .expect(201)
        .expect((res) => {
          expect(res.body.token).toBe('fcm-token-xyz');
        }));
  });

  // ── Device token removal ─────────────────────────────────────────────────────

  describe('DELETE /api/v1/notifications/devices/:deviceId', () => {
    it('should return 401 without token', () =>
      request(app.getHttpServer())
        .delete('/api/v1/notifications/devices/dev-1')
        .expect(401));

    it('should remove a device token', () =>
      request(app.getHttpServer())
        .delete('/api/v1/notifications/devices/dev-1')
        .set('Authorization', `Bearer ${token}`)
        .expect(200));
  });

  // ── Notification preferences ─────────────────────────────────────────────────

  describe('GET /api/v1/notifications/preferences', () => {
    it('should return 401 without token', () =>
      request(app.getHttpServer())
        .get('/api/v1/notifications/preferences')
        .expect(401));

    it('should return notification preferences', () =>
      request(app.getHttpServer())
        .get('/api/v1/notifications/preferences')
        .set('Authorization', `Bearer ${token}`)
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty('plan_reminders');
          expect(res.body).toHaveProperty('social_interactions');
        }));
  });

  describe('PATCH /api/v1/notifications/preferences', () => {
    it('should return 401 without token', () =>
      request(app.getHttpServer())
        .patch('/api/v1/notifications/preferences')
        .send({ plan_reminders: false })
        .expect(401));

    it('should update notification preferences', () =>
      request(app.getHttpServer())
        .patch('/api/v1/notifications/preferences')
        .set('Authorization', `Bearer ${token}`)
        .send({ plan_reminders: false })
        .expect(200)
        .expect((res) => {
          expect(res.body.plan_reminders).toBe(false);
        }));
  });
});
