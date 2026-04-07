import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';
import { HttpExceptionFilter } from '../../src/common/filters/http-exception.filter';

describe('Analytics endpoints (e2e)', () => {
  let app: INestApplication;
  let accessToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    app.setGlobalPrefix('api/v1');
    await app.init();

    // Register + login a test user
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: `analytics-e2e-${Date.now()}@test.com`,
        password: 'SecurePass123!',
        displayName: 'Analytics Tester',
        username: `analytics${Date.now()}`,
      });
    accessToken = res.body.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  // -------------------------------------------------------------------------
  // GET /api/v1/analytics/trends
  // -------------------------------------------------------------------------

  describe('GET /api/v1/analytics/trends', () => {
    it('returns 401 without a token', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/analytics/trends?category=step_count&period=30d')
        .expect(401);
    });

    it('returns 400 without required query params', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/analytics/trends')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(400);
    });

    it('returns 400 for invalid period', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/analytics/trends?category=step_count&period=999x')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(400);
    });

    it('returns 400 for unknown category', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/analytics/trends?category=invalid_category&period=30d')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(400);
    });

    it('returns empty data array for a new user with no metrics', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/analytics/trends?category=step_count&period=30d')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(res.body).toHaveProperty('data');
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body).toHaveProperty('category', 'step_count');
      expect(res.body).toHaveProperty('period', '30d');
    });

    it('accepts valid category and period=7d', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/analytics/trends?category=heart_rate&period=7d')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(res.body).toHaveProperty('data');
    });

    it('accepts period=90d', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/analytics/trends?category=step_count&period=90d')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(res.body).toHaveProperty('data');
    });
  });

  // -------------------------------------------------------------------------
  // GET /api/v1/analytics/pmc
  // -------------------------------------------------------------------------

  describe('GET /api/v1/analytics/pmc', () => {
    it('returns 401 without a token', async () => {
      await request(app.getHttpServer()).get('/api/v1/analytics/pmc').expect(401);
    });

    it('returns PMC baseline (all zeros) for a new user', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/analytics/pmc')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(res.body).toHaveProperty('ctl');
      expect(res.body).toHaveProperty('atl');
      expect(res.body).toHaveProperty('tsb');
      expect(res.body).toHaveProperty('dailyTssHistory');
      expect(Array.isArray(res.body.dailyTssHistory)).toBe(true);
      // New user has no activities — values should be 0
      expect(res.body.ctl).toBe(0);
      expect(res.body.atl).toBe(0);
      expect(res.body.tsb).toBe(0);
    });

    it('accepts optional ?days query param', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/analytics/pmc?days=60')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(res.body).toHaveProperty('dailyTssHistory');
    });

    it('rejects ?days=0 with 400', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/analytics/pmc?days=0')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(400);
    });

    it('rejects ?days=366 (exceeds maximum) with 400', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/analytics/pmc?days=366')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(400);
    });
  });

  // -------------------------------------------------------------------------
  // GET /api/v1/metrics/:category — time-series query
  // -------------------------------------------------------------------------

  describe('GET /api/v1/metrics/:category', () => {
    it('returns 401 without a token', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/metrics/step_count?from=2024-01-01&to=2024-01-31')
        .expect(401);
    });

    it('returns 400 without required date params', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/metrics/step_count')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(400);
    });

    it('returns 400 for invalid category', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/metrics/invalid_cat?from=2024-01-01&to=2024-01-31')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(400);
    });

    it('returns empty array for date range with no data', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/metrics/step_count?from=2020-01-01&to=2020-01-31&aggregation=daily')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
    });

    it('accepts raw aggregation level', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/metrics/heart_rate?from=2020-01-01&to=2020-01-31&aggregation=raw')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
    });

    it('accepts weekly aggregation level', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/metrics/step_count?from=2024-01-01&to=2024-03-31&aggregation=weekly')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
    });

    it('returns 400 for invalid aggregation value', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/metrics/step_count?from=2024-01-01&to=2024-01-31&aggregation=monthly')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(400);
    });
  });
});
