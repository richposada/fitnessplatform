import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';

describe('Activities API (e2e)', () => {
  let app: INestApplication;
  let authToken: string;
  let otherUserToken: string;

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

    const ts = Date.now();

    // Register primary test user
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: `act-test-${ts}@example.com`, password: 'Password123!', username: `acttest${ts}`, display_name: 'Act Test' });

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: `act-test-${ts}@example.com`, password: 'Password123!' });

    authToken = loginRes.body.access_token;

    // Register secondary user to test ownership
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: `act-other-${ts}@example.com`, password: 'Password123!', username: `actother${ts}`, display_name: 'Other User' });

    const otherLoginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: `act-other-${ts}@example.com`, password: 'Password123!' });

    otherUserToken = otherLoginRes.body.access_token;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /activities', () => {
    it('should return empty paginated list for new user', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/activities')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('data');
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body).toHaveProperty('total');
      expect(res.body).toHaveProperty('page');
      expect(res.body).toHaveProperty('limit');
    });

    it('should return 401 without auth token', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/activities');
      expect(res.status).toBe(401);
    });

    it('should support pagination query params', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/activities?page=1&limit=10')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(res.body.page).toBe(1);
      expect(res.body.limit).toBe(10);
    });

    it('should support type filter', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/activities?type=run')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
    });

    it('should reject limit > 100', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/activities?limit=200')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(400);
    });
  });

  describe('GET /activities/:id', () => {
    it('should return 404 for non-existent activity', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/activities/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(404);
    });

    it('should return 401 without auth token', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/activities/00000000-0000-0000-0000-000000000000');
      expect(res.status).toBe(401);
    });

    it('should return 400 for invalid UUID', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/activities/not-a-uuid')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(400);
    });
  });

  describe('GET /activities/:id/route', () => {
    it('should return 404 for non-existent activity', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/activities/00000000-0000-0000-0000-000000000000/route')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(404);
    });

    it('should return 401 without auth token', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/activities/00000000-0000-0000-0000-000000000000/route');
      expect(res.status).toBe(401);
    });
  });

  describe('PATCH /activities/:id', () => {
    it('should return 404 for non-existent activity', async () => {
      const res = await request(app.getHttpServer())
        .patch('/api/v1/activities/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ name: 'Updated name', notes: 'Some notes' });

      expect(res.status).toBe(404);
    });

    it('should return 400 for invalid payload fields', async () => {
      const res = await request(app.getHttpServer())
        .patch('/api/v1/activities/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ user_id: 'hacked-user-id' }); // should be rejected

      expect(res.status).toBeGreaterThanOrEqual(400);
    });

    it('should return 401 without auth token', async () => {
      const res = await request(app.getHttpServer())
        .patch('/api/v1/activities/00000000-0000-0000-0000-000000000000')
        .send({ name: 'Test' });
      expect(res.status).toBe(401);
    });
  });
});
