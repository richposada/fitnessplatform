import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';
import { DataSource } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

describe('Training Plans (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let jwtService: JwtService;
  let configService: ConfigService;
  let accessToken: string;
  let userId: string;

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
    configService = moduleFixture.get(ConfigService);

    // Create test user directly in DB
    const userResult = await dataSource.query(
      `INSERT INTO users (email, password_hash, name, is_email_verified)
       VALUES ($1, $2, $3, true) RETURNING id`,
      ['planstest@example.com', '$2b$10$hashedvalue', 'Plans Test User'],
    );
    userId = userResult[0].id;
    accessToken = jwtService.sign({ sub: userId, email: 'planstest@example.com' });
  });

  afterAll(async () => {
    await dataSource.query('DELETE FROM users WHERE email = $1', ['planstest@example.com']);
    await app.close();
  });

  // ── GET /plans ──────────────────────────────────────────────────────────────

  describe('GET /api/v1/plans', () => {
    it('should return 401 without token', () =>
      request(app.getHttpServer()).get('/api/v1/plans').expect(401));

    it('should return array of library plans', () =>
      request(app.getHttpServer())
        .get('/api/v1/plans')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200)
        .expect((res) => {
          expect(Array.isArray(res.body)).toBe(true);
        }));

    it('should support filtering by sport_type', () =>
      request(app.getHttpServer())
        .get('/api/v1/plans?sport_type=run')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200)
        .expect((res) => {
          const plans: any[] = res.body;
          plans.forEach((p) => expect(p.sport_type).toBe('run'));
        }));

    it('should support filtering by fitness_level', () =>
      request(app.getHttpServer())
        .get('/api/v1/plans?fitness_level=beginner')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200));
  });

  // ── GET /plans/:id ───────────────────────────────────────────────────────────

  describe('GET /api/v1/plans/:id', () => {
    it('should return 404 for unknown plan id', () =>
      request(app.getHttpServer())
        .get('/api/v1/plans/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(404));

    it('should return plan with workouts when found', async () => {
      const plansRes = await request(app.getHttpServer())
        .get('/api/v1/plans')
        .set('Authorization', `Bearer ${accessToken}`);

      if (plansRes.body.length === 0) return; // library may be empty in test env

      const planId = plansRes.body[0].id;
      await request(app.getHttpServer())
        .get(`/api/v1/plans/${planId}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200)
        .expect((res) => {
          expect(res.body).toHaveProperty('id', planId);
          expect(res.body).toHaveProperty('workouts');
          expect(Array.isArray(res.body.workouts)).toBe(true);
        });
    });
  });

  // ── POST /subscriptions ──────────────────────────────────────────────────────

  describe('POST /api/v1/subscriptions', () => {
    it('should return 401 without token', () =>
      request(app.getHttpServer()).post('/api/v1/subscriptions').expect(401));

    it('should return 400 for missing required fields', () =>
      request(app.getHttpServer())
        .post('/api/v1/subscriptions')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({})
        .expect(400));

    it('should return 400 for invalid date format', () =>
      request(app.getHttpServer())
        .post('/api/v1/subscriptions')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ plan_id: '00000000-0000-0000-0000-000000000000', start_date: 'not-a-date' })
        .expect(400));
  });

  // ── GET /subscriptions/active ────────────────────────────────────────────────

  describe('GET /api/v1/subscriptions/active', () => {
    it('should return 401 without token', () =>
      request(app.getHttpServer()).get('/api/v1/subscriptions/active').expect(401));

    it('should return empty array when no active subscriptions', () =>
      request(app.getHttpServer())
        .get('/api/v1/subscriptions/active')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200)
        .expect((res) => {
          expect(Array.isArray(res.body)).toBe(true);
          expect(res.body.length).toBe(0);
        }));
  });

  // ── Full subscription lifecycle ───────────────────────────────────────────────

  describe('Subscription lifecycle', () => {
    let planId: string;
    let subscriptionId: string;

    beforeAll(async () => {
      // Seed a plan directly for lifecycle test
      const planResult = await dataSource.query(
        `INSERT INTO training_plans (name, description, sport_type, fitness_level, goal, duration_weeks, weekly_hours_avg, is_library, is_archived)
         VALUES ($1,$2,$3,$4,$5,$6,$7,true,false) RETURNING id`,
        ['Test 4-Week Plan', 'Test plan', 'run', 'beginner', '5K completion', 4, 3.0],
      );
      planId = planResult[0].id;

      // Add a planned workout
      await dataSource.query(
        `INSERT INTO planned_workouts (plan_id, day_offset, name, description, workout_type, target_duration_minutes)
         VALUES ($1,0,'Day 1 Easy Run','Easy pace run','run',30)`,
        [planId],
      );
    });

    afterAll(async () => {
      if (subscriptionId) {
        await dataSource.query('DELETE FROM training_plan_subscriptions WHERE id=$1', [subscriptionId]);
      }
      await dataSource.query('DELETE FROM training_plans WHERE id=$1', [planId]);
    });

    it('should create subscription', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/subscriptions')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ plan_id: planId, start_date: '2024-01-01' })
        .expect(201);
      subscriptionId = res.body.id;
      expect(res.body).toHaveProperty('status', 'active');
      expect(res.body).toHaveProperty('plan_id', planId);
    });

    it('should appear in active subscriptions', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/subscriptions/active')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);
      const ids = res.body.map((s: any) => s.id);
      expect(ids).toContain(subscriptionId);
    });

    it('GET /subscriptions/:id/calendar should return calendar entries', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/subscriptions/${subscriptionId}/calendar`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body[0]).toHaveProperty('date');
      expect(res.body[0]).toHaveProperty('workout');
    });

    it('GET /subscriptions/:id/progress should return completion pct 0', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/subscriptions/${subscriptionId}/progress`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);
      expect(res.body).toHaveProperty('completion_pct');
      expect(res.body.completion_pct).toBe(0);
    });

    it('DELETE /subscriptions/:id should cancel subscription', async () => {
      await request(app.getHttpServer())
        .delete(`/api/v1/subscriptions/${subscriptionId}`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      const res = await request(app.getHttpServer())
        .get('/api/v1/subscriptions/active')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);
      const ids = res.body.map((s: any) => s.id);
      expect(ids).not.toContain(subscriptionId);
    });
  });
});
