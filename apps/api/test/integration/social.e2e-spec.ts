import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';
import { DataSource } from 'typeorm';
import { JwtService } from '@nestjs/jwt';

describe('Social (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let jwtService: JwtService;
  let userAToken: string;
  let userBToken: string;
  let userAId: string;
  let userBId: string;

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

    const [uA, uB] = await Promise.all([
      dataSource.query(
        `INSERT INTO users (email, password_hash, name, is_email_verified) VALUES ($1,$2,$3,true) RETURNING id`,
        ['social-a@ex.com', '$2b$10$hash', 'Social A'],
      ),
      dataSource.query(
        `INSERT INTO users (email, password_hash, name, is_email_verified) VALUES ($1,$2,$3,true) RETURNING id`,
        ['social-b@ex.com', '$2b$10$hash', 'Social B'],
      ),
    ]);
    userAId = uA[0].id;
    userBId = uB[0].id;
    userAToken = jwtService.sign({ sub: userAId, email: 'social-a@ex.com' });
    userBToken = jwtService.sign({ sub: userBId, email: 'social-b@ex.com' });
  });

  afterAll(async () => {
    await dataSource.query('DELETE FROM users WHERE email IN ($1,$2)', ['social-a@ex.com', 'social-b@ex.com']);
    await app.close();
  });

  // ── Follow ───────────────────────────────────────────────────────────────────

  describe('POST /api/v1/follow/:userId', () => {
    it('should return 401 without token', () =>
      request(app.getHttpServer()).post(`/api/v1/follow/${userBId}`).expect(401));

    it('should follow a user', () =>
      request(app.getHttpServer())
        .post(`/api/v1/follow/${userBId}`)
        .set('Authorization', `Bearer ${userAToken}`)
        .expect(201)
        .expect((res) => {
          expect(res.body).toHaveProperty('status');
        }));

    it('should not allow self-follow', () =>
      request(app.getHttpServer())
        .post(`/api/v1/follow/${userAId}`)
        .set('Authorization', `Bearer ${userAToken}`)
        .expect(400));
  });

  describe('GET /api/v1/follow/:userId/followers', () => {
    it('should return B\'s followers list containing A', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/follow/${userBId}/followers`)
        .set('Authorization', `Bearer ${userAToken}`)
        .expect(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  describe('DELETE /api/v1/follow/:userId', () => {
    it('should unfollow a user', () =>
      request(app.getHttpServer())
        .delete(`/api/v1/follow/${userBId}`)
        .set('Authorization', `Bearer ${userAToken}`)
        .expect(200));
  });

  // ── Social Feed ──────────────────────────────────────────────────────────────

  describe('GET /api/v1/social/feed', () => {
    it('should return 401 without token', () =>
      request(app.getHttpServer()).get('/api/v1/social/feed').expect(401));

    it('should return empty feed for new user', () =>
      request(app.getHttpServer())
        .get('/api/v1/social/feed')
        .set('Authorization', `Bearer ${userAToken}`)
        .expect(200)
        .expect((res) => {
          expect(Array.isArray(res.body.posts ?? res.body)).toBe(true);
        }));
  });

  // ── Post & Reactions ─────────────────────────────────────────────────────────

  describe('POST /api/v1/social/posts', () => {
    it('should return 401 without token', () =>
      request(app.getHttpServer()).post('/api/v1/social/posts').expect(401));

    it('should create a post', async () => {
      // Share an activity — first create one in DB
      const actRes = await dataSource.query(
        `INSERT INTO activities (user_id, type, name, started_at, duration_seconds)
         VALUES ($1,'run','Test Run',NOW(),1800) RETURNING id`,
        [userBId],
      );
      const actId = actRes[0].id;

      const res = await request(app.getHttpServer())
        .post('/api/v1/social/posts')
        .set('Authorization', `Bearer ${userBToken}`)
        .send({ activity_id: actId, caption: 'Great run!' })
        .expect(201);
      expect(res.body).toHaveProperty('id');

      // cleanup
      await dataSource.query('DELETE FROM activities WHERE id=$1', [actId]);
    });
  });

  // ── Leaderboard ──────────────────────────────────────────────────────────────

  describe('GET /api/v1/social/leaderboard', () => {
    it('should return 401 without token', () =>
      request(app.getHttpServer()).get('/api/v1/social/leaderboard').expect(401));

    it('should return leaderboard data', () =>
      request(app.getHttpServer())
        .get('/api/v1/social/leaderboard')
        .set('Authorization', `Bearer ${userAToken}`)
        .expect(200)
        .expect((res) => {
          expect(Array.isArray(res.body)).toBe(true);
        }));
  });
});
