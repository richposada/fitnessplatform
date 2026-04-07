import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';

describe('Sources API (e2e)', () => {
  let app: INestApplication;
  let authToken: string;
  let userId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    await app.init();

    // Register and login a test user
    const email = `sources-test-${Date.now()}@example.com`;
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password: 'Password123!', username: `srctest${Date.now()}`, display_name: 'Source Test' });

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'Password123!' });

    authToken = loginRes.body.access_token;
    userId = loginRes.body.user.id;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /sources', () => {
    it('should return empty list for new user', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/sources')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('should return 401 without auth token', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/sources');
      expect(res.status).toBe(401);
    });
  });

  describe('POST /sources/strava/connect', () => {
    it('should return a Strava authorization URL', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/sources/strava/connect')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('auth_url');
      expect((res.body.auth_url as string)).toContain('strava.com/oauth/authorize');
    });

    it('should return 401 without auth token', async () => {
      const res = await request(app.getHttpServer()).post('/api/v1/sources/strava/connect');
      expect(res.status).toBe(401);
    });
  });

  describe('GET /sources/strava/callback', () => {
    it('should return 400 when code is missing', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/sources/strava/callback')
        .query({ state: userId });

      expect(res.status).toBe(400);
    });
  });

  describe('POST /sources/fit-file', () => {
    it('should return 400 when no file is provided', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/sources/fit-file')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(400);
    });

    it('should return 400 for non-FIT file upload', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/sources/fit-file')
        .set('Authorization', `Bearer ${authToken}`)
        .attach('file', Buffer.from('not a fit file'), { filename: 'test.txt', contentType: 'text/plain' });

      expect(res.status).toBe(400);
    });

    it('should return 401 without auth token', async () => {
      const res = await request(app.getHttpServer()).post('/api/v1/sources/fit-file');
      expect(res.status).toBe(401);
    });
  });

  describe('DELETE /sources/:id', () => {
    it('should return 404 for non-existent source', async () => {
      const res = await request(app.getHttpServer())
        .delete('/api/v1/sources/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(404);
    });

    it('should return 401 without auth token', async () => {
      const res = await request(app.getHttpServer())
        .delete('/api/v1/sources/00000000-0000-0000-0000-000000000000');
      expect(res.status).toBe(401);
    });
  });

  describe('PATCH /sources/:id', () => {
    it('should return 404 for non-existent source', async () => {
      const res = await request(app.getHttpServer())
        .patch('/api/v1/sources/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ is_primary_activities: true });

      expect(res.status).toBe(404);
    });

    it('should return 400 for invalid payload', async () => {
      const res = await request(app.getHttpServer())
        .patch('/api/v1/sources/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ invalid_field: true });

      expect(res.status).toBeGreaterThanOrEqual(400);
    });
  });

  describe('POST /sources/:id/sync', () => {
    it('should return 404 for non-existent source', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/sources/00000000-0000-0000-0000-000000000000/sync')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(404);
    });

    it('should return 401 without auth token', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/sources/00000000-0000-0000-0000-000000000000/sync');
      expect(res.status).toBe(401);
    });
  });

  describe('GET /metrics/summary/today', () => {
    it('should return today summary structure', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/metrics/summary/today')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('steps');
      expect(res.body).toHaveProperty('active_calories');
      expect(res.body).toHaveProperty('resting_hr');
      expect(res.body).toHaveProperty('sleep_duration_minutes');
      expect(res.body).toHaveProperty('weekly_active_minutes');
    });

    it('should return 401 without auth token', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/metrics/summary/today');
      expect(res.status).toBe(401);
    });
  });
});
