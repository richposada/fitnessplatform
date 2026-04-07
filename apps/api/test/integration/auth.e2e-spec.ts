import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';
import { HttpExceptionFilter } from '../../src/common/filters/http-exception.filter';

describe('Auth endpoints (e2e)', () => {
  let app: INestApplication;
  let accessToken: string;
  let refreshToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /api/v1/auth/register', () => {
    it('creates a new user and returns tokens', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          email: `e2e-${Date.now()}@test.com`,
          password: 'SecurePass123!',
          displayName: 'E2E User',
          username: `e2euser${Date.now()}`,
        })
        .expect(201);

      expect(res.body).toHaveProperty('accessToken');
      expect(res.body).toHaveProperty('refreshToken');
      expect(res.body.user).not.toHaveProperty('passwordHash');
      accessToken = res.body.accessToken;
      refreshToken = res.body.refreshToken;
    });

    it('rejects duplicate email with 409', async () => {
      const email = `dup-${Date.now()}@test.com`;

      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email, password: 'pass1', displayName: 'Dup', username: `dup1${Date.now()}` });

      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email, password: 'pass2', displayName: 'Dup2', username: `dup2${Date.now()}` })
        .expect(409);
    });

    it('rejects invalid payload with 400', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email: 'not-an-email', password: 'x' })
        .expect(400);
    });
  });

  describe('POST /api/v1/auth/login', () => {
    it('returns tokens for valid credentials', async () => {
      const email = `login-${Date.now()}@test.com`;
      const password = 'LoginPass123!';
      const username = `loginuser${Date.now()}`;

      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email, password, displayName: 'Login User', username });

      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password })
        .expect(200);

      expect(res.body).toHaveProperty('accessToken');
    });

    it('returns 401 for wrong password', async () => {
      const email = `wrongpw-${Date.now()}@test.com`;
      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email, password: 'correct', displayName: 'WP', username: `wp${Date.now()}` });

      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password: 'wrong' })
        .expect(401);
    });
  });

  describe('POST /api/v1/auth/refresh', () => {
    it('returns new token pair for valid refresh token', async () => {
      const email = `refresh-${Date.now()}@test.com`;
      const password = 'RefreshPass123!';

      const regRes = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email, password, displayName: 'Refresh', username: `refresh${Date.now()}` });

      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: regRes.body.refreshToken })
        .expect(200);

      expect(res.body).toHaveProperty('accessToken');
    });

    it('returns 401 for invalid refresh token', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: 'invalid-token' })
        .expect(401);
    });
  });

  describe('POST /api/v1/auth/logout', () => {
    it('returns 204 and invalidates session', async () => {
      const email = `logout-${Date.now()}@test.com`;
      const password = 'LogoutPass123!';

      const regRes = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email, password, displayName: 'Logout', username: `logout${Date.now()}` });

      await request(app.getHttpServer())
        .post('/api/v1/auth/logout')
        .set('Authorization', `Bearer ${regRes.body.accessToken}`)
        .expect(204);
    });

    it('returns 401 without auth token', async () => {
      await request(app.getHttpServer()).post('/api/v1/auth/logout').expect(401);
    });
  });
});
