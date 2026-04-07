# Tasks: Fitness Hub — Integrated Health, Training & Community Platform

**Feature**: `001-fitness-hub` | **Branch**: `001-fitness-hub` | **Date**: 2026-04-06  
**Input**: `specs/001-fitness-hub/` (spec.md, plan.md, research.md, data-model.md, contracts/api-overview.md)

> **Testing**: Constitution Principle III (Testing Standards) is **NON-NEGOTIABLE**.  
> Unit tests, integration tests, and E2E tests are included in every user story phase.  
> Health data pipeline coverage gate: ≥ 90%. All other service modules: ≥ 80%.

## Format: `[ID] [P?] [Story?] Description`

- **`[P]`** — Parallelizable: different files, no dependency on incomplete tasks in this phase
- **`[US#]`** — Which user story this task belongs to
- All paths are relative to the monorepo root

---

## Phase 1: Setup (Project Initialization)

**Purpose**: Bootstrap the monorepo, scaffold all three apps, shared packages, infrastructure, and CI.

- [X] T001 Initialize monorepo with Turborepo and pnpm workspaces: create `pnpm-workspace.yaml` and `turbo.json` with build/test/lint/type-check pipeline
- [X] T002 [P] Scaffold `apps/api` as NestJS 10 project with TypeScript 5.4 strict config and `package.json` pointing to shared `packages/config` tsconfig base
- [X] T003 [P] Scaffold `apps/web` as Next.js 14 App Router project with TypeScript 5.4 strict config in `apps/web/`
- [X] T004 [P] Scaffold `apps/mobile` as React Native 0.73 bare project using `npx react-native init` in `apps/mobile/`
- [X] T005 [P] Scaffold `packages/config` with shared ESLint, Prettier, tsconfig base, and Jest base configs in `packages/config/`
- [X] T006 [P] Scaffold `packages/types` stub TypeScript interfaces package in `packages/types/src/index.ts`
- [X] T007 [P] Scaffold `packages/ui` shared design system stub (React + React Native dual-target) in `packages/ui/`
- [X] T008 [P] Scaffold `packages/api-client` as orval codegen output package (empty until T126) in `packages/api-client/`
- [X] T009 Create `docker-compose.yml` with PostgreSQL 16 + TimescaleDB 2.x, PostGIS, and Redis 7 services including healthchecks and named volumes
- [X] T010 [P] Configure GitHub Actions CI workflow with pnpm cache, lint, type-check, test, and coverage gates in `.github/workflows/ci.yml`

**Checkpoint**: All three apps compile, Docker Compose starts cleanly, CI workflow passes on an empty commit.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure MUST be complete before ANY user story begins.  
**⚠️ CRITICAL**: All user story phases depend on this phase completing first.

- [X] T011 Define shared TypeScript interfaces for all 16 data-model entities (User, ConnectedSource, Activity, HealthMetric, PmcDaily, TrainingPlan, PlannedWorkout, TrainingPlanSubscription, CompletedWorkoutLog, FollowRelationship, FeedPost, Reaction, Comment, Report, Notification, PowerCurvePoint) in `packages/types/src/index.ts`
- [X] T012 [P] Configure TypeORM data source with connection pooling (20–50 connections), migration runner, and environment-variable-based config in `apps/api/src/database/data-source.ts`
- [X] T013 [P] Create database migration `001_extensions` enabling TimescaleDB and PostGIS extensions in `apps/api/src/database/migrations/001_extensions.ts`
- [X] T014 Create `User` entity with all fields from data-model and migration `002_users` in `apps/api/src/users/entities/user.entity.ts` and `apps/api/src/database/migrations/002_users.ts`
- [X] T015 Implement `AuthModule` with JWT access/refresh token strategy, `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/social`, `POST /auth/logout` in `apps/api/src/auth/`
- [X] T016 [P] Implement `JwtAuthGuard`, `CurrentUser` decorator, and `RolesGuard` (for future admin) in `apps/api/src/auth/guards/` and `apps/api/src/auth/decorators/`
- [X] T017 [P] Implement global `HttpExceptionFilter`, pino structured-JSON logging middleware with correlation IDs, and `ValidationPipe` for all request bodies in `apps/api/src/common/`
- [X] T018 Implement `UsersModule` with `GET /users/me`, `PATCH /users/me`, `POST /users/me/avatar`, `GET /users/:id`, `GET /users/search` in `apps/api/src/users/`
- [X] T019 [P] Write unit tests for `AuthService` (register, login, token refresh, social sign-in) in `apps/api/src/auth/auth.service.spec.ts`
- [X] T020 [P] Write unit tests for `UsersService` (profile update, avatar, search) in `apps/api/src/users/users.service.spec.ts`
- [X] T021 Write integration tests for all auth endpoints using Supertest in `apps/api/test/integration/auth.e2e-spec.ts`
- [X] T022 [P] Write integration tests for all users endpoints in `apps/api/test/integration/users.e2e-spec.ts`
- [X] T023 [P] Implement web app shell: root layout with auth context, navigation header, and base API fetch wrapper using `packages/api-client` stub in `apps/web/src/app/layout.tsx` and `apps/web/src/lib/api.ts`
- [X] T024 [P] Implement mobile app shell: React Navigation bottom-tab + stack config, Zustand auth store, and MMKV storage adapter in `apps/mobile/src/navigation/AppNavigator.tsx` and `apps/mobile/src/store/auth.store.ts`
- [X] T025 Implement web login and registration pages in `apps/web/src/app/(auth)/login/page.tsx` and `apps/web/src/app/(auth)/register/page.tsx`
- [X] T026 [P] Implement mobile login and registration screens in `apps/mobile/src/screens/auth/LoginScreen.tsx` and `apps/mobile/src/screens/auth/RegisterScreen.tsx`

**Checkpoint**: Auth flow works end-to-end on all three platforms. JWT guards protect all routes correctly.

---

## Phase 3: User Story 1 — Health Data Source Connection & Unified Dashboard (Priority: P1) 🎯 MVP

**Goal**: Users connect Strava (Garmin proxy), Apple HealthKit, or Android Health Connect and see a unified
health dashboard with step count, active calories, resting HR, sleep, and weekly active minutes.

**Independent Test**: Create a test account, connect the Strava test OAuth client, trigger a manual sync,
and verify `GET /metrics/summary/today` returns data for at least 5 health categories. Verify the web
dashboard and both mobile platforms display the same data.

### Tests for User Story 1 ⚠️ Constitution III — Write first, verify they FAIL before implementing

- [X] T027 [P] [US1] Write unit tests for `ActivityDedupService` (±2 min / ±5% matching rule, richer-source selection) targeting ≥ 90% coverage in `apps/api/src/activities/activity-dedup.service.spec.ts`
- [X] T028 [P] [US1] Write unit tests for `HealthMetricsService` write path (hypertable insert, upsert dedup) targeting ≥ 90% coverage in `apps/api/src/health-metrics/health-metrics.service.spec.ts`
- [X] T029 [P] [US1] Write unit tests for `FitParserService` (parse sample .fit file, extract activity fields) in `apps/api/src/sources/fit-file/fit-parser.service.spec.ts`
- [X] T030 [P] [US1] Write unit tests for `StravaTokenService` (pre-flight expiry check, token refresh, redlock, rotate) in `apps/api/src/sources/strava/strava-token.service.spec.ts`
- [X] T031 [US1] Write integration tests for all sources endpoints (connect, callback, list, sync, delete, PATCH, FIT upload) in `apps/api/test/integration/sources.e2e-spec.ts`
- [X] T032 [US1] Write integration tests for activities endpoints (list, get detail, get route, PATCH) in `apps/api/test/integration/activities.e2e-spec.ts`
- [X] T033 [P] [US1] Write unit tests for iOS HealthKit sync service (mock `react-native-health`, verify metric batching) in `apps/mobile/src/health-sync/healthkit.service.test.ts`
- [X] T034 [P] [US1] Write unit tests for Android Health Connect sync service (mock `react-native-health-connect`) in `apps/mobile/src/health-sync/health-connect.service.test.ts`

### Implementation for User Story 1

- [X] T035 [P] [US1] Create `ConnectedSource` entity, `SourceProvider` interface, and migration `003_connected_sources` in `apps/api/src/sources/entities/connected-source.entity.ts` and `apps/api/src/database/migrations/003_connected_sources.ts`
- [X] T036 [P] [US1] Create `Activity` entity and migration `004_activities` in `apps/api/src/activities/entities/activity.entity.ts` and `apps/api/src/database/migrations/004_activities.ts`
- [X] T037 [P] [US1] Create `ActivityGpsRoute` entity with PostGIS `geometry(LINESTRING, 4326)` column and migration `005_activity_gps_routes` in `apps/api/src/activities/entities/activity-gps-route.entity.ts` and `apps/api/src/database/migrations/005_activity_gps_routes.ts`
- [X] T038 [US1] Create `HealthMetric` entity and TimescaleDB hypertable migration `006_health_metrics` (7-day chunk interval, compress_segmentby=user_id after 30 days) in `apps/api/src/health-metrics/entities/health-metric.entity.ts` and `apps/api/src/database/migrations/006_health_metrics.ts`
- [X] T039 [US1] Implement `SourcesModule` with `ConnectedSourcesService` (CRUD, primary-flag updates) in `apps/api/src/sources/sources.module.ts` and `apps/api/src/sources/sources.service.ts`
- [X] T040 [US1] Implement `StravaOAuthController` (`POST /sources/strava/connect`, `GET /sources/strava/callback`) and `StravaTokenService` (store encrypted tokens, pre-flight refresh with `redlock`) in `apps/api/src/sources/strava/strava-oauth.controller.ts` and `apps/api/src/sources/strava/strava-token.service.ts`
- [X] T041 [US1] Implement `StravaWebhookController` (`POST /sources/strava/webhook`) with HMAC signature validation, acknowledge immediately, enqueue `activity-ingest` BullMQ job in `apps/api/src/sources/strava/strava-webhook.controller.ts`
- [X] T042 [US1] Implement `ActivityIngestProcessor` BullMQ job: fetch Strava activity detail + streams (heartrate, watts, latlng), normalize to `Activity`, call dedup service, store GPS route in `apps/api/src/queue/processors/activity-ingest.processor.ts`
- [X] T043 [US1] Implement `ActivityDedupService` (±2 min start time / ±5% duration matching, richer-source selection) in `apps/api/src/activities/activity-dedup.service.ts`
- [X] T044 [US1] Implement `FitParserService` using `@garmin/fit-javascript-sdk` to extract activity fields and health metrics from uploaded .fit files in `apps/api/src/sources/fit-file/fit-parser.service.ts`
- [X] T045 [US1] Implement `HealthMetricsService` write path (batch upsert to TimescaleDB hypertable) and `SourcesController` endpoints (`GET /sources`, `POST /sources/fit-file`, `DELETE /sources/:id`, `PATCH /sources/:id`, `POST /sources/:id/sync`) in `apps/api/src/health-metrics/health-metrics.service.ts` and `apps/api/src/sources/sources.controller.ts`
- [X] T046 [US1] Implement `ActivitiesModule` with `ActivitiesService` and `GET /activities`, `GET /activities/:id`, `GET /activities/:id/route`, `PATCH /activities/:id` endpoints in `apps/api/src/activities/`
- [X] T047 [US1] Implement `GET /metrics/summary/today` dashboard endpoint returning steps, active calories, resting HR, last sleep session, and weekly active minutes in `apps/api/src/health-metrics/health-metrics.controller.ts`
- [X] T048 [P] [US1] Implement iOS HealthKit sync service using `react-native-health` 1.19.x: read steps, HR, sleep, workouts with anchored query cursors, batch-POST to API in `apps/mobile/src/health-sync/healthkit.service.ts`
- [X] T049 [P] [US1] Configure HealthKit capability in Xcode project and add `NSHealthShareUsageDescription` + `NSHealthUpdateUsageDescription` to `Info.plist`; call `initializeBackgroundObservers` in `apps/mobile/ios/AppDelegate.mm`
- [X] T050 [P] [US1] Implement Android Health Connect sync service using `react-native-health-connect` 3.5.x: check `getFeatureStatus`, read sessions, batch-POST to API in `apps/mobile/src/health-sync/health-connect.service.ts`
- [X] T051 [P] [US1] Configure Health Connect read permissions in `apps/mobile/android/app/src/main/AndroidManifest.xml` and call `HealthConnectPermissionDelegate.setPermissionDelegate(this)` in `MainActivity.kt`
- [X] T052 [US1] Implement unified `HealthSyncService` orchestrating HealthKit/HealthConnect reads and API uploads, with retry and cursor state in `apps/mobile/src/health-sync/health-sync.service.ts`
- [X] T053 [US1] Implement mobile `DashboardScreen` displaying today's metrics summary and source connection status in `apps/mobile/src/screens/DashboardScreen.tsx`
- [X] T054 [US1] Implement mobile `SourcesScreen` for Strava OAuth connect, source list, and FIT file import in `apps/mobile/src/screens/SourcesScreen.tsx`
- [X] T055 [US1] Implement web dashboard page with metrics summary cards, source connection UI, and onboarding empty state in `apps/web/src/app/(main)/dashboard/page.tsx` and `apps/web/src/features/sources/`
- [X] T056 [US1] Write Detox E2E test for new-user onboarding: register → connect Strava (mock) → verify dashboard shows populated metrics in `apps/mobile/e2e/onboarding.e2e.ts`

**Checkpoint**: User Story 1 fully functional. Dashboard shows real data from Strava sync on web, iOS, and Android.

---

## Phase 4: User Story 2 — Health Progress Analytics (Priority: P2)

**Goal**: Users see trend charts for step count, sleep, active minutes; advanced mode shows CTL/ATL/TSB, HRV
trend, and VO2 max history. Nightly BullMQ job computes correct PMC values.

**Independent Test**: Seed a test account with 30 days of health metric and activity data. Verify:
`GET /analytics/trends?category=step_count&period=30d` returns 30 data points; `GET /analytics/pmc` returns
CTL/ATL/TSB within ±2% of expected values computed manually for the same seed data.

### Tests for User Story 2 ⚠️ Constitution III — Write first, verify they FAIL before implementing

- [X] T057 [P] [US2] Write unit tests for `TssComputationService` (hrTSS formula, Pw-TSS formula, null-power fallback to hrTSS) targeting ≥ 90% coverage in `apps/api/src/analytics/tss-computation.service.spec.ts`
- [X] T058 [P] [US2] Write unit tests for `PmcComputationService` (CTL EWMA k=0.02353, ATL EWMA k=0.13313, TSB = CTL(n-1) − ATL(n-1), 0-TSS rest days) targeting ≥ 90% coverage in `apps/api/src/analytics/pmc-computation.service.spec.ts`
- [X] T059 [US2] Write integration tests for analytics endpoints (trends, PMC, metrics time-series) in `apps/api/test/integration/analytics.e2e-spec.ts`

### Implementation for User Story 2

- [X] T060 [P] [US2] Create `PmcDaily` entity (user_id, date, ctl, atl, tsb, daily_tss, computed_at) and migration `007_pmc_daily` in `apps/api/src/analytics/entities/pmc-daily.entity.ts` and `apps/api/src/database/migrations/007_pmc_daily.ts`
- [X] T061 [P] [US2] Create TimescaleDB continuous aggregate view `daily_tss` migration `008_daily_tss_aggregate` (per-user daily TSS rollup from activities) in `apps/api/src/database/migrations/008_daily_tss_aggregate.ts`
- [X] T062 [US2] Implement `TssComputationService`: `computeHrTss(durationSecs, avgHr, lthrBpm)` and `computePwTss(durationSecs, np, ftp)` with NP calculation (30-s rolling mean^4 average^(1/4)) in `apps/api/src/analytics/tss-computation.service.ts`
- [X] T063 [US2] Implement `PmcComputationService`: `computeDay(prevCtl, prevAtl, tss)` → `{ ctl, atl, tsb }` using the continuous-decay EWMA form in `apps/api/src/analytics/pmc-computation.service.ts`
- [X] T064 [US2] Implement `PmcNightlyProcessor` BullMQ cron job (cron `0 2 * * *`): fan-out per-user jobs that iterate activity history, compute full CTL/ATL chain, and upsert `pmc_daily` rows in `apps/api/src/queue/processors/pmc-nightly.processor.ts`
- [X] T065 [US2] Implement `AnalyticsModule` with `AnalyticsService`, `GET /analytics/trends`, and `GET /analytics/pmc` endpoints in `apps/api/src/analytics/analytics.controller.ts` and `apps/api/src/analytics/analytics.service.ts`
- [X] T066 [US2] Implement `GET /metrics/:category` time-series query (TimescaleDB range query with `raw | daily | weekly` aggregation) in `apps/api/src/health-metrics/health-metrics.controller.ts`
- [X] T067 [US2] Implement web analytics page: 30-day trend charts, beginner summary cards, advanced CTL/ATL/TSB toggle in `apps/web/src/app/(main)/analytics/page.tsx`
- [X] T068 [P] [US2] Implement shared `TrendChart` React component (recharts or similar, responsive) in `packages/ui/src/components/TrendChart.tsx`
- [X] T069 [P] [US2] Implement mobile `AnalyticsScreen` with trend charts (Victory Native) and beginner/advanced mode toggle in `apps/mobile/src/screens/AnalyticsScreen.tsx`

**Checkpoint**: User Story 2 independently testable. Nightly job runs and PMC values match expected output.

---

## Phase 5: User Story 3 — Fitness Training Plan Calendar (Priority: P3)

**Goal**: Users browse a plan library, subscribe to a plan, see their training calendar, and have completed
workouts automatically matched when their wearable activity syncs.

**Independent Test**: Subscribe test account to a seeded 10-week plan with start date today. Verify calendar
endpoint returns 10 weeks of workouts on correct dates. Simulate an activity sync matching day 1 workout;
verify `CompletedWorkoutLog.status` becomes `completed` and `compliance_pct` is populated.

### Tests for User Story 3 ⚠️ Constitution III — Write first, verify they FAIL before implementing

- [X] T070 [P] [US3] Write unit tests for `CalendarProjectionService` (day_offset + start_date → calendar date, plan wrapping, timezone handling) in `apps/api/src/training-plans/calendar-projection.service.spec.ts`
- [X] T071 [P] [US3] Write unit tests for `WorkoutMatcherService` (activity type match, duration tolerance, mark completed, compliance_pct calculation) in `apps/api/src/training-plans/workout-matcher.service.spec.ts`
- [X] T072 [US3] Write integration tests for all plans and subscriptions endpoints in `apps/api/test/integration/training-plans.e2e-spec.ts`

### Implementation for User Story 3

- [X] T073 [P] [US3] Create `TrainingPlan` entity and migration `009_training_plans` in `apps/api/src/training-plans/entities/training-plan.entity.ts` and `apps/api/src/database/migrations/009_training_plans.ts`
- [X] T074 [P] [US3] Create `PlannedWorkout` entity and migration `010_planned_workouts` in `apps/api/src/training-plans/entities/planned-workout.entity.ts` and `apps/api/src/database/migrations/010_planned_workouts.ts`
- [X] T075 [P] [US3] Create `TrainingPlanSubscription` entity and migration `011_subscriptions` in `apps/api/src/training-plans/entities/training-plan-subscription.entity.ts` and `apps/api/src/database/migrations/011_subscriptions.ts`
- [X] T076 [US3] Create `CompletedWorkoutLog` entity and migration `012_workout_logs` in `apps/api/src/training-plans/entities/completed-workout-log.entity.ts` and `apps/api/src/database/migrations/012_workout_logs.ts`
- [X] T077 [US3] Implement training plan library seed data: 6 built-in plans (Couch-to-5K beginner run, 10-week intermediate cycling base, 12-week marathon, 8-week strength beginner, 16-week triathlon, 4-week general fitness) in `apps/api/src/database/seeds/training-plans.seed.ts`
- [X] T078 [US3] Implement `TrainingPlansModule` with `TrainingPlansService` and `GET /plans`, `GET /plans/:id` endpoints in `apps/api/src/training-plans/training-plans.controller.ts` and `apps/api/src/training-plans/training-plans.service.ts`
- [X] T079 [US3] Implement `CalendarProjectionService` mapping `PlannedWorkout.day_offset` to calendar dates given a subscription start date in `apps/api/src/training-plans/calendar-projection.service.ts`
- [X] T080 [US3] Implement subscription endpoints: `POST /subscriptions`, `GET /subscriptions/active`, `GET /subscriptions/:id/calendar`, `PATCH /subscriptions/:id/calendar/:logId`, `GET /subscriptions/:id/progress`, `DELETE /subscriptions/:id` in `apps/api/src/training-plans/subscriptions.controller.ts`
- [X] T081 [US3] Implement `WorkoutMatcherService` that runs after each `activity-ingest` job: find plans where activity type, date, and duration match a `PlannedWorkout`, create/update `CompletedWorkoutLog` in `apps/api/src/training-plans/workout-matcher.service.ts`
- [X] T082 [US3] Integrate `WorkoutMatcherService` call into `ActivityIngestProcessor` after activity is saved in `apps/api/src/queue/processors/activity-ingest.processor.ts`
- [X] T083 [US3] Implement `PlanReminderProcessor` BullMQ job: query users with active subscriptions having workouts due tomorrow, send push via `NotificationsService` in `apps/api/src/queue/processors/plan-reminder.processor.ts`
- [X] T084 [US3] Implement web training plans page: plan library browser with filters, training calendar grid, manual skip/reschedule controls, custom plan builder stub in `apps/web/src/app/(main)/plans/page.tsx`
- [X] T085 [P] [US3] Implement shared `CalendarGrid` component with day-cell workout badges and compliance indicators in `packages/ui/src/components/CalendarGrid.tsx`
- [X] T086 [P] [US3] Implement mobile `PlansScreen` with training calendar and plan library browse in `apps/mobile/src/screens/PlansScreen.tsx`

**Checkpoint**: User Story 3 independently testable. Subscribe → calendar renders → sync activity → auto-complete works.

---

## Phase 6: User Story 4 — Social Community Feed (Priority: P4)

**Goal**: Users follow others, see a real-time activity feed, react and comment on posts, and view a
weekly leaderboard. WebSocket delivers new posts/reactions in real time without polling.

**Independent Test**: Using two test accounts (A follows B), B shares an activity. Verify: A's
`GET /social/feed` returns the post; A POSTs a reaction and B receives a `feed.new_reaction` WebSocket
event; leaderboard ranks both users correctly for active minutes this week.

### Tests for User Story 4 ⚠️ Constitution III — Write first, verify they FAIL before implementing

- [X] T087 [P] [US4] Write unit tests for `FollowService` (follow/unfollow, pending for private accounts, self-follow guard) in `apps/api/src/social/follow.service.spec.ts`
- [X] T088 [P] [US4] Write unit tests for `SocialService` (cursor-based pagination, Redis cache hit/miss, fan-out logic) in `apps/api/src/social/social.service.spec.ts`
- [X] T089 [P] [US4] Write unit tests for `NotificationsService` (FCM sendEach, stale token cleanup, per-category hourly throttle) in `apps/api/src/notifications/notifications.service.spec.ts`
- [X] T090 [US4] Write integration tests for social and follow endpoints in `apps/api/test/integration/social.e2e-spec.ts`
- [X] T091 [P] [US4] Write integration tests for notifications endpoints (preferences, device token register/unregister) in `apps/api/test/integration/notifications.e2e-spec.ts`
- [X] T092 [US4] Write WebSocket gateway integration test: connect two clients, post activity, assert `feed.new_post` event delivered in `apps/api/test/integration/feed-gateway.e2e-spec.ts`

### Implementation for User Story 4

- [X] T093 [P] [US4] Create `FollowRelationship` entity and migration `013_follow_relationships` in `apps/api/src/social/entities/follow-relationship.entity.ts` and `apps/api/src/database/migrations/013_follow_relationships.ts`
- [X] T094 [P] [US4] Create `FeedPost` entity and migration `014_feed_posts` in `apps/api/src/social/entities/feed-post.entity.ts` and `apps/api/src/database/migrations/014_feed_posts.ts`
- [X] T095 [P] [US4] Create `Reaction` and `Comment` entities and migration `015_reactions_comments` in `apps/api/src/social/entities/reaction.entity.ts`, `apps/api/src/social/entities/comment.entity.ts`, and `apps/api/src/database/migrations/015_reactions_comments.ts`
- [X] T096 [P] [US4] Create `Report` entity and migration `016_reports` in `apps/api/src/social/entities/report.entity.ts` and `apps/api/src/database/migrations/016_reports.ts`
- [X] T097 [P] [US4] Create `Notification` and `DeviceToken` entities and migration `017_notifications_device_tokens` in `apps/api/src/notifications/entities/` and `apps/api/src/database/migrations/017_notifications_device_tokens.ts`
- [X] T098 [US4] Implement `FollowModule` with `FollowService` and `POST /follow/:userId`, `DELETE /follow/:userId`, followers/following lists, `GET /follow/requests`, `POST /follow/requests/:id/accept`, `DELETE /follow/requests/:id` in `apps/api/src/social/follow.controller.ts` and `apps/api/src/social/follow.service.ts`
- [X] T099 [US4] Implement `SocialService` feed query (cursor-based pagination with encoded `(created_at, id)` cursor, Redis 5-min feed cache per user) in `apps/api/src/social/social.service.ts`
- [X] T100 [US4] Implement `SocialModule` controller endpoints: `GET /social/feed`, `POST /social/posts`, `GET /social/posts/:id`, `POST /social/posts/:id/reactions`, `POST /social/posts/:id/comments`, `POST /social/posts/:id/report`, `GET /social/leaderboard` in `apps/api/src/social/social.controller.ts`
- [X] T101 [US4] Implement `LeaderboardService` using Redis sorted sets (`leaderboard:week:{metric}`, 7-day TTL) in `apps/api/src/social/leaderboard.service.ts`
- [X] T102 [US4] Implement `FeedGateway` Socket.IO WebSocket gateway (namespace `/feed`, JWT auth in handshake, per-user room `user:{userId}`, `RedisIoAdapter` with `@socket.io/redis-adapter` v8) in `apps/api/src/social/feed.gateway.ts` and `apps/api/src/main.ts`
- [X] T103 [US4] Implement `FeedFanoutProcessor` BullMQ job: on new post or reaction, fetch follower list, emit WebSocket event via `FeedGateway`, enqueue push notifications in `apps/api/src/queue/processors/feed-fanout.processor.ts`
- [X] T104 [US4] Implement `NotificationsModule` with Firebase Admin SDK v12 (`sendEach` via FCM HTTP v1 API), hourly-per-category throttle, stale-token cleanup on `registration-token-not-registered` in `apps/api/src/notifications/notifications.service.ts`
- [X] T105 [US4] Implement device token endpoints (`POST /notifications/devices`, `DELETE /notifications/devices/:deviceId`) and notification preference endpoints in `apps/api/src/notifications/notifications.controller.ts`
- [X] T106 [US4] Configure `@react-native-firebase/messaging` v21 in mobile: token retrieval on login, permission request (iOS), send token to `POST /notifications/devices` in `apps/mobile/src/store/notifications.store.ts`
- [X] T107 [US4] Implement web social page: activity feed with reactions/comments, follow search, weekly leaderboard in `apps/web/src/app/(main)/social/page.tsx`
- [X] T108 [P] [US4] Implement web Socket.IO client hook for real-time feed event subscription in `apps/web/src/lib/use-feed-socket.ts`
- [X] T109 [P] [US4] Implement mobile `SocialScreen` with feed list, follow search, and leaderboard tabs in `apps/mobile/src/screens/SocialScreen.tsx`
- [X] T110 [US4] Write Detox E2E test: user A follows B, B shares post, A's feed updates, A reacts in `apps/mobile/e2e/social.e2e.ts`

**Checkpoint**: User Story 4 independently testable. Real-time feed works across all platforms.

---

## Phase 7: User Story 5 — Advanced Athlete Analytics & Performance Metrics (Priority: P5)

**Goal**: Power-meter athletes see a 90-day power curve (MMP across 17 durations), a full PMC chart,
estimated lactate threshold HR, HRV status, per-session lap splits, and HR zone breakdowns. All advanced
metrics have contextual tooltips explaining them in plain language.

**Independent Test**: Using a test account pre-loaded with 90 days of cycling activities including power data,
verify: `GET /analytics/power-curve` returns a 17-point curve; `GET /analytics/pmc` CTL/ATL values for a
known seed date are within ±2% of manually computed expected values (SC-012); `GET /activities/:id` returns
`hr_zone_seconds` and `laps` arrays.

### Tests for User Story 5 ⚠️ Constitution III — Write first, verify they FAIL before implementing

- [ ] T111 [US5] Write unit tests for `MmpComputationService`: verify prefix-sum sliding window produces correct MMP for all 17 durations on a known power stream (compare against golden output) targeting ≥ 90% coverage in `apps/api/src/analytics/mmp-computation.service.spec.ts`
- [ ] T112 [P] [US5] Write unit tests for `HrAnalysisService` (LTHR estimation from max_hr * 0.87, HRV 7-day average) in `apps/api/src/analytics/hr-analysis.service.spec.ts`
- [ ] T113 [US5] Write integration tests for advanced analytics endpoints (power-curve, heart-rate, enhanced activity detail) in `apps/api/test/integration/advanced-analytics.e2e-spec.ts`

### Implementation for User Story 5

- [ ] T114 [P] [US5] Create `PowerCurvePoint` entity and migration `018_power_curve_points` in `apps/api/src/analytics/entities/power-curve-point.entity.ts` and `apps/api/src/database/migrations/018_power_curve_points.ts`
- [ ] T115 [US5] Implement `MmpComputationService`: prefix-sum sliding window over 1-Hz power stream for 17 standard durations (1s, 2s, 5s, 10s, 20s, 30s, 1min, 2min, 3min, 5min, 8min, 10min, 20min, 30min, 60min, 90min, 180min); gaps treated as 0W in `apps/api/src/analytics/mmp-computation.service.ts`
- [ ] T116 [US5] Integrate `MmpComputationService` into `ActivityIngestProcessor`: compute MMP when `has_power_data=true`, bulk-upsert `PowerCurvePoint` rows in `apps/api/src/queue/processors/activity-ingest.processor.ts`
- [ ] T117 [US5] Implement `PowerCurveBestService`: after each activity ingest, update user's all-time best MMP per duration in `apps/api/src/analytics/power-curve-best.service.ts`
- [ ] T118 [US5] Implement `GET /analytics/power-curve` endpoint (90-day rolling max per duration, FTP estimate = MMP(60min) × 0.975) in `apps/api/src/analytics/analytics.controller.ts`
- [ ] T119 [US5] Implement `HrAnalysisService` (LTHR estimate from `max_hr_bpm × 0.87`, 7-day HRV average, 30-day resting HR trend) in `apps/api/src/analytics/hr-analysis.service.ts`
- [ ] T120 [US5] Implement `GET /analytics/heart-rate` endpoint in `apps/api/src/analytics/analytics.controller.ts`
- [ ] T121 [US5] Enhance `ActivitiesService.findOne` to include `hr_zone_seconds` (z1–z5 breakdown using user's HR zones), `laps` array, and elevation profile array in `apps/api/src/activities/activities.service.ts`
- [ ] T122 [US5] Implement web advanced analytics page: PMC chart (CTL/ATL/TSB with zone bands), power curve chart, heart-rate analysis panel, tooltips on all advanced metrics in `apps/web/src/app/(main)/analytics/advanced/page.tsx`
- [ ] T123 [P] [US5] Implement shared `PowerCurveChart` component in `packages/ui/src/components/PowerCurveChart.tsx`
- [ ] T124 [P] [US5] Implement shared `PmcChart` component (multi-line CTL/ATL/TSB with shaded freshness/form/fatigue zones) in `packages/ui/src/components/PmcChart.tsx`
- [ ] T125 [P] [US5] Implement mobile `AdvancedAnalyticsScreen` with PMC, power curve, and heart-rate analysis sections in `apps/mobile/src/screens/AdvancedAnalyticsScreen.tsx`

**Checkpoint**: User Story 5 independently testable. Power curve and PMC render correctly for seeded power data. SC-012 ±2% accuracy verified.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: API client codegen, offline mobile support, accessibility, observability, performance validation.

- [ ] T126 [P] Generate OpenAPI 3.0 spec from the NestJS app (`npm run generate:spec`) and run `orval` codegen to produce typed React Query hooks in `packages/api-client/src/`; update `apps/web` and `apps/mobile` to consume generated hooks
- [ ] T127 [P] Implement mobile offline support: persist last-synced dashboard, feed, and calendar data with Zustand + MMKV; show `OfflineBanner` component when `NetInfo.isConnected` is false; queue mutations for replay on reconnect in `apps/mobile/src/store/offline.store.ts`
- [ ] T128 [P] Run WCAG 2.1 AA audit on all web pages; add aria labels, keyboard navigation, skip-to-content link, and focus management for modals and drawers in `apps/web/src/`
- [ ] T129 Add Prometheus `/metrics` endpoint, pino-based request latency histograms (RED method), and OpenTelemetry trace spans for all cross-module calls in `apps/api/src/common/middleware/metrics.middleware.ts` and `apps/api/src/common/tracing.ts`
- [ ] T130 [P] Write `k6` or `autocannon` load test scripts validating API p95 read ≤ 200 ms and p95 write ≤ 500 ms under simulated 1,000-user concurrency in `apps/api/test/load/`
- [ ] T131 [P] Implement shared `LoadingSpinner`, `EmptyState`, and `ErrorBoundary` components consumed across all three platforms in `packages/ui/src/components/`
- [ ] T132 Implement `MetricTooltip` component rendering plain-language explanations for advanced metrics (CTL, ATL, TSB, power curve, LTHR, HRV); wire to all advanced metric displays in `packages/ui/src/components/MetricTooltip.tsx`
- [ ] T133 [P] Validate quickstart.md by running the full setup sequence in a clean Docker environment; update any steps that have drifted during implementation in `specs/001-fitness-hub/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

```
Phase 1: Setup ─────────────────────────────────────────── no dependencies
    │
Phase 2: Foundation ─────────────────────────────────────── depends on Phase 1
    │
    ├── Phase 3: US1 (P1) ───── MVP increment ───────────── depends on Phase 2
    │       │
    │       ├── Phase 4: US2 (P2) ──────────────────────── depends on Phase 2; uses US1 data
    │       ├── Phase 5: US3 (P3) ──────────────────────── depends on Phase 2; uses US1 activities
    │       ├── Phase 6: US4 (P4) ──────────────────────── depends on Phase 2; uses US1 activities
    │       └── Phase 7: US5 (P5) ──────────────────────── depends on Phase 3 (power data from ingest)
    │
Phase 8: Polish ─────────────────────────────────────────── depends on all stories
```

### User Story Dependencies

| Story | Depends On | Notes |
|---|---|---|
| US1 (P1) | Foundation only | Independent — no cross-story deps |
| US2 (P2) | Foundation + US1 data | Reads activities and health metrics seeded by US1 |
| US3 (P3) | Foundation + US1 data | Requires Activity.tss from US1 ingest for matching |
| US4 (P4) | Foundation + US1 data | Requires Activity for feed posts; Notification dep is parallel |
| US5 (P5) | US1 power ingest | Requires `PowerCurvePoint` rows created by US1 `ActivityIngestProcessor` |

### Parallel Opportunities Within Each Story

**Phase 2 (Foundation)**:
- T012/T013 (DB config + migration), T016 (guards), T017 (middleware) — all parallel
- T019/T020 (unit tests) — parallel after T015/T018
- T021/T022 (integration tests) — parallel after T019/T020
- T023/T024 (app shells) — parallel, independent of API work

**Phase 3 (US1)**:
- T027–T034 (all tests) — write in parallel before any implementation
- T035/T036/T037 (entity migrations) — parallel
- T048/T050 (HealthKit + HealthConnect sync services) — parallel; different native modules
- T049/T051 (native config for iOS + Android) — parallel; separate OS codebases

**Phase 4 (US2)**:
- T057/T058 (unit tests) — parallel
- T060/T061 (entity + migration) — parallel

**Phase 6 (US4)**:
- T093–T097 (entity migrations) — all parallel
- T087/T088/T089 (unit tests) — parallel
- T107/T108/T109 (web/mobile UI) — parallel

---

## Parallel Execution Examples

### Phase 3 (US1) — Parallel test + entity work

```
Parallel batch 1 (tests — write while entities are built):
  T027: unit test ActivityDedupService
  T028: unit test HealthMetricsService
  T029: unit test FitParserService
  T030: unit test StravaTokenService
  T033: unit test HealthKit sync service
  T034: unit test Health Connect sync service

Parallel batch 2 (entities):
  T035: ConnectedSource entity + migration
  T036: Activity entity + migration
  T037: ActivityGpsRoute entity + migration

Sequential after batch 2:
  T038: HealthMetric TimescaleDB hypertable migration

Parallel batch 3 (clients while API is being built):
  T048: iOS HealthKit sync service
  T049: iOS native config
  T050: Android Health Connect sync service
  T051: Android native config
```

### Phase 6 (US4) — Parallel entity creation

```
Parallel batch:
  T093: FollowRelationship entity + migration
  T094: FeedPost entity + migration
  T095: Reaction + Comment entity + migration
  T096: Report entity + migration
  T097: Notification + DeviceToken entity + migration

Sequential after entities:
  T098: FollowModule (needs T093)
  T099–T101: SocialService + controllers (need T094–T096)
  T104–T105: NotificationsModule (needs T097)
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundation (⚠️ CRITICAL — blocks all stories)
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: `GET /metrics/summary/today` returns real data; mobile onboarding Detox E2E passes on iOS and Android
5. Deploy/demo the MVP

### Incremental Delivery After MVP

6. Phase 4 (US2) — adds analytics value on top of US1 data
7. Phase 5 (US3) — adds training plan differentiation
8. Phase 6 (US4) — adds social engagement and retention
9. Phase 7 (US5) — adds advanced athlete power metrics
10. Phase 8 — polish, codegen, accessibility, load test sign-off

### Notes for Implementation Agent

- **⚠️ Google Play Health Connect whitelist**: Submit the declaration form at the start of Phase 3 (T051). Approval + propagation takes up to 14 business days — this is on the critical path for Android production launch.
- **FCM HTTP v1 API only**: Legacy FCM REST API was shut down July 2024. Only use `admin.messaging().sendEach()` (Phase 6).
- **BullMQ not Bull**: Use `@nestjs/bullmq` not `@nestjs/bull`. Redis peer dependency is `ioredis` v5.
- **Bare React Native**: Do NOT use Expo Go. HealthKit requires native CocoaPods linking (Phase 3).
- **Strava token rotation**: Every token refresh returns a NEW refresh token. Always overwrite both tokens atomically in the DB (Phase 3, T040).
- **CTL/ATL/TSB accuracy**: TSB uses **yesterday's** CTL and ATL values — not today's (SC-012, Phase 4).
- **MMP gaps**: Treat gaps in power stream as 0W when computing prefix-sum sliding window (Phase 7, T115).
