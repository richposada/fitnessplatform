# Research: Fitness Hub — Integrated Health, Training & Community Platform

**Phase**: 0 — Technical Research  
**Date**: 2026-04-06  
**Plan**: [plan.md](./plan.md)

All NEEDS CLARIFICATION items from Technical Context are resolved below.

---

## 1. Health Data Source Integration

### Garmin Connect API

**Decision**: Garmin Connect data ingestion via **Strava API** (third-party OAuth) + **Garmin FIT file manual import** — NOT a direct Garmin Connect API integration.

**Rationale**: The Garmin Health API is closed and partner-only as of 2026. Direct API access requires a formal Garmin business partnership, which is not feasible for independent development. Strava is the de-facto open API for endurance sports data and is the platform most Garmin users already sync to automatically. Strava covers all required activity data types (GPS, heart rate, power, distance, pace) and has a well-documented public OAuth 2.0 REST API.

**Alternatives considered**:
- Direct Garmin Connect API: Rejected — closed/partner-only, no sandbox, no public documentation.
- Garmin Connect IQ SDK: Rejected — device-side companion app, not server-side data integration.
- Garmin FIT file upload: Retained as a secondary path for users who want to import data without Strava.

**Key constraints**:
- Strava API rate limit: 100 requests per 15 minutes, 1,000 per day per access token.
- FIT file parsing: Use `@garmin/fit-javascript-sdk` (official Garmin FIT SDK for TypeScript).
- Strava OAuth scopes needed: `activity:read_all`, `profile:read_all`.
- Strava webhook subscriptions available for real-time activity push (eliminates polling).

---

### Apple HealthKit (iOS)

**Decision**: Native HealthKit integration via `react-native-health` (v1.19.0) in a bare React Native project.

**Rationale**: HealthKit is the iOS-native health data store. `react-native-health` is the established React Native bridge. Background delivery via `HKObserverQuery` provides near-real-time new data notifications (~1 hr minimum iOS throttle). Authorization is per data type; no tokens — persistent until user revokes in Health app settings.

**Alternatives considered**:
- Expo Go: Rejected — `react-native-health` requires native module linking, not available in Expo Go sandbox.
- Expo Prebuild: Partially viable for Android Health Connect; iOS HealthKit still requires custom dev client or bare workflow. Use bare React Native for consistency.

**Key constraints**:
- Minimum iOS: 16.0 (HealthKit Observer Queries stable from iOS 12; targeting 16+ for modern UI APIs).
- Background delivery minimum interval: ~1 hour (iOS system-controlled).
- HealthKit is device-local; no server-side pull. All data read from within the mobile app.
- Historical import: Paginate queries in 30-day chunks to avoid iOS memory pressure.
- `react-native-health` is in a major rewrite (Obj-C → Swift) as of 2025; use current stable v1.19.x.

---

### Samsung Health / Android Health Connect

**Decision**: Android Health Connect API via `react-native-health-connect` (v3.5.0).

**Rationale**: Health Connect is the Google-mandated unified Android health data standard (replacing Samsung Health SDK and Google Fit). It works across all Android OEMs (Samsung, Pixel, etc.) and is built into Android 14+. `react-native-health-connect` is actively maintained and TypeScript-first.

**Alternatives considered**:
- Samsung Health SDK (older): Rejected — Samsung-only devices, being deprecated in favor of Health Connect.
- Google Fit API: Rejected — Google deprecated Fit APIs in 2024 in favor of Health Connect.

**Key constraints**:
- Minimum Android: SDK 26 (Android 8.0 / Oreo).
- Android 14+ has Health Connect built in; Android 8–13 users must install Health Connect from Play Store.
- Google Play whitelist approval required before production distribution: allow 10–14 business day lead time.
- Permissions declared in `AndroidManifest.xml`; user grants via system dialog at runtime.

---

## 2. Backend API Technology

**Decision**: TypeScript/Node.js with **NestJS 10** framework.

**Rationale**: NestJS provides built-in OpenAPI 3.0 spec generation (via `@nestjs/swagger`), enabling auto-generated TypeScript API clients for web and mobile. Its decorator-based architecture produces clean, single-responsibility modules (Code Quality — Constitution II). Bull integration for background queues (nightly CTL/ATL computation, data sync jobs). Handles 10K concurrent users efficiently with Node.js cluster mode + connection pooling. Python FastAPI was considered but the GIL imposes concurrency limits; Go is faster but adds multi-language overhead in a TypeScript monorepo.

**Alternatives considered**:
- Fastify: Faster raw throughput, but no built-in OpenAPI generation; manual client codegen required.
- Python FastAPI: GIL bottleneck at 10K concurrent I/O-heavy connections.
- Go/Fiber: Best performance, but separate team skill set; verbose error handling.

**Key constraints**:
- Node.js 20 LTS runtime.
- `class-validator` + `class-transformer` for all request/response validation (security boundary).
- Cluster mode or containerized horizontal scaling behind load balancer for 10K user target.
- Connection pool: 20–50 PostgreSQL connections per instance; scale with replica count.

---

## 3. Database Architecture

**Decision**: PostgreSQL 16 + TimescaleDB + PostGIS + Redis 7.

### PostgreSQL + TimescaleDB

**Rationale**: TimescaleDB hypertables provide 2–10× faster range queries on time-series health data (heart rate, steps, calories) vs. plain PostgreSQL — critical for analytics rendering. ~10:1 compression reduces storage costs for time-series data. All relational data (users, plans, social graph) uses standard PostgreSQL tables. Single engine simplifies operations.

**Alternatives considered**:
- InfluxDB: Purpose-built for time-series but adds full operational stack; overkill for one data profile domain.
- MongoDB: No TimescaleDB equivalent; aggregation pipeline slower than SQL window functions for CTL/ATL batch jobs.
- Plain PostgreSQL with partitioning: Viable but requires manual partition management; TimescaleDB automates this.

### PostGIS

**Rationale**: GPS route data stored as `geometry(LINESTRING, 4326)`. Enables future spatial queries (activity heatmaps, segment matching). Routes >10K points stored as GeoJSON in object storage (S3/Blob) with DB storing a reference URL.

### Redis 7

| Use case | Pattern | TTL |
|---|---|---|
| User sessions | `session:{userId}` → JWT metadata | 7 days |
| Feed cache | `feed:{userId}` → last 50 posts (JSON) | 5 minutes |
| Leaderboard | Sorted set `leaderboard:week:{metric}` | 7 days |
| Background job queue | Bull queues (sync, CTL batch, notifications) | Task-dependent |
| Real-time pub/sub | Channel `feed_updates:{userId}` | N/A (pub/sub) |
| Rate limiting | Counter `rate:{userId}:{endpoint}` | 60–3600 s |

**Key constraints**:
- Redis eviction policy: `allkeys-lru`; prioritize sessions > feed cache.
- Enable AOF persistence for durability; RDB snapshots for cold recovery.
- Redis Sentinel for HA; Redis Cluster if horizontal scaling needed.

---

## 4. Training Stress Score & Performance Management Chart

### TSS (Training Stress Score)

**Heart-rate-based TSS (hrTSS)** — used when power data is unavailable:

$$\text{hrTSS} = \frac{\text{Duration (min)} \times \text{Avg HR} \times (\text{Avg HR} - \text{Rest HR})}{(\text{Max HR} - \text{Rest HR}) \times 60} \times 100$$

**Power-based TSS** — used when cycling/running power meter data is available:

$$\text{Pw-TSS} = \frac{\text{Duration (s)} \times \text{Avg Power (W)}}{\text{FTP (W)} \times 3600} \times 100$$

- FTP auto-estimated from highest 20-min average power in last 90 days × 0.95; user can override manually.

### CTL — Chronic Training Load (42-day EWMA)

$$\text{CTL}_{\text{today}} = \text{CTL}_{\text{yesterday}} \times e^{-1/42} + \text{TSS}_{\text{today}}$$

Decay factor: $k_{42} = e^{-1/42} \approx 0.9755$

### ATL — Acute Training Load (7-day EWMA)

$$\text{ATL}_{\text{today}} = \text{ATL}_{\text{yesterday}} \times e^{-1/7} + \text{TSS}_{\text{today}}$$

Decay factor: $k_{7} = e^{-1/7} \approx 0.8694$

### TSB — Training Stress Balance

$$\text{TSB} = \text{CTL} - \text{ATL}$$

**TSB interpretation labels**:
| TSB | Label | UI Color |
|---|---|---|
| > 10 | Overreaching | Orange |
| 5–10 | Peak Fitness | Green |
| –5 to +5 | Balanced | Blue |
| –10 to –5 | Fatigued | Yellow |
| < –10 | Overtraining Risk | Red |

**Computation pattern**: Nightly Bull job processes all active users; results stored in `pmc_daily` table.

---

## 5. Power Curve (Mean Maximal Power)

**Decision**: Sliding window maximum algorithm, O(n) per window with monotonic deque.

**Standard durations**: 1 s, 5 s, 10 s, 30 s, 1 min, 3 min, 5 min, 10 min, 20 min, 60 min, 90 min.

**Algorithm**: For each duration `d`, find the maximum over all sliding d-second windows of the mean power across that window. Results pre-computed per activity, stored in `power_curve` table (user_id, date, duration_seconds, mean_maximal_power_w). 90-day rolling power curve derived by querying this table.

**Key constraints**:
- Requires 1-second resolution power data (standard from cycling power meters via Strava/FIT files).
- Missing samples (0 W) are excluded from window averages.
- Computed by Bull job during activity ingest, not on-the-fly at query time.

---

## 6. Push Notifications

**Decision**: Firebase Cloud Messaging (FCM) for Android and web; direct Apple APNs via FCM provider for iOS.

**Rationale**: FCM handles Android and web push natively. For iOS, FCM acts as an APNs proxy — simplifies certificate management while maintaining low latency for critical notifications. A NestJS `NotificationService` backed by a Bull queue handles all dispatch, batching, and deduplication.

**Key constraints**:
- Device tokens expire/refresh every 30 days; invalid tokens must be cleaned after 3 failures.
- Throttle: max 1 notification per user per category per hour to prevent fatigue.
- All push is opt-in; notification preferences stored per user.

---

## 7. Real-Time Social Feed

**Decision**: Socket.IO 4 with `@socket.io/redis-adapter` for multi-instance pub/sub; cursor-based feed pagination.

**Rationale**: WebSockets (Socket.IO) provide <100 ms latency for real-time feed updates (reactions, new posts). Redis adapter enables horizontal scaling — any server instance can emit to any connected client. At 10K concurrent users, this scales with Redis Cluster.

**Cursor-based pagination**:
- Cursor = encoded `(created_at, id)` tuple; provides stable ordering as new posts insert.
- Avoids offset-based `OFFSET N` queries which degrade at large page numbers.
- Feed endpoint: `GET /feed?cursor={cursor}&limit=20`

**Key constraints**:
- Fan-out on write: when user A posts, fetch their follower list and enqueue notifications for all followers.
- For large follower counts (>1K), fan-out is async via Bull job.
- WebSocket connections must be authenticated (JWT in handshake).

---

## Summary — All Technical Context Decisions

| Area | Decision | Status |
|---|---|---|
| Garmin integration | Strava API + FIT file import (Garmin Connect API is closed/partner-only) | ✅ Resolved |
| Apple Health | HealthKit via `react-native-health` (bare React Native, iOS 16+) | ✅ Resolved |
| Android Health | Health Connect via `react-native-health-connect` | ✅ Resolved |
| Backend API | TypeScript + NestJS 10, Node.js 20 LTS | ✅ Resolved |
| Time-series DB | PostgreSQL 16 + TimescaleDB hypertables | ✅ Resolved |
| GPS routes | PostGIS geometry(LINESTRING) | ✅ Resolved |
| Caching / queues | Redis 7 (sessions, feed, leaderboard, Bull queues) | ✅ Resolved |
| CTL/ATL/TSB formulas | Banister EWMA: 42-day CTL, 7-day ATL, hrTSS/Pw-TSS | ✅ Resolved |
| Power curve | Sliding window max, 11 standard durations, nightly batch | ✅ Resolved |
| Push notifications | FCM + APNs via FCM, Bull queue dispatch | ✅ Resolved |
| Real-time feed | Socket.IO + Redis adapter, cursor pagination | ✅ Resolved |
| Mobile framework | Bare React Native (not Expo Go) | ✅ Resolved |
