# Quickstart Guide: Fitness Hub — Local Development

**Date**: 2026-04-06  
**Branch**: `001-fitness-hub`

This guide gets a developer from zero to a running local environment for all three apps (API, web, mobile) in one session.

---

## Prerequisites

| Tool | Version | Install |
|---|---|---|
| Node.js | 20.x LTS | https://nodejs.org (use nvm recommended) |
| pnpm | 9.x | `npm install -g pnpm` |
| Docker Desktop | latest | https://www.docker.com/products/docker-desktop |
| Xcode | 15+ | Mac App Store (iOS development only) |
| Android Studio | latest | https://developer.android.com/studio (Android development only) |
| CocoaPods | 1.14+ | `sudo gem install cocoapods` (Mac, iOS only) |
| Git | 2.40+ | Included in Xcode CLI tools |

**Apple Silicon note**: All tools have native arm64 builds; prefer native over Rosetta where possible.

---

## Repository Structure

```
fitness-hub/                      ← monorepo root
├── apps/
│   ├── api/                      ← NestJS backend
│   ├── web/                      ← Next.js web app
│   └── mobile/                   ← React Native bare
├── packages/
│   ├── ui/                       ← Shared design system components
│   ├── api-client/               ← Auto-generated TypeScript API client
│   ├── types/                    ← Shared TypeScript types
│   └── config/                   ← Shared ESLint/TSConfig
├── docker-compose.yml             ← Local infrastructure (Postgres, Redis)
├── pnpm-workspace.yaml
└── turbo.json
```

---

## 1. Clone and Install

```bash
git clone <repository-url> fitness-hub
cd fitness-hub
pnpm install
```

---

## 2. Start Local Infrastructure (Docker)

```bash
docker compose up -d
```

This starts:
- PostgreSQL 16 + TimescaleDB on port **5432**
- Redis 7 on port **6379**
- pgAdmin on http://localhost:5050 (optional UI; credentials in `.env.example`)

Wait for containers to be healthy:

```bash
docker compose ps   # All services should show "healthy" or "running"
```

---

## 3. Configure Environment

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
cp apps/mobile/.env.example apps/mobile/.env
```

Fill in the following values in `apps/api/.env`:

| Variable | Description | Where to get it |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string | Pre-filled for local Docker |
| `REDIS_URL` | Redis connection string | Pre-filled for local Docker |
| `JWT_SECRET` | Random 64-char string | `openssl rand -hex 32` |
| `JWT_REFRESH_SECRET` | Another random 64-char string | `openssl rand -hex 32` |
| `STRAVA_CLIENT_ID` | Strava API app client ID | https://www.strava.com/settings/api |
| `STRAVA_CLIENT_SECRET` | Strava API app secret | Same location |
| `STRAVA_REDIRECT_URI` | OAuth callback URL | `http://localhost:3001/api/v1/sources/strava/callback` |
| `FIREBASE_PROJECT_ID` | Firebase project ID | Firebase Console |
| `FIREBASE_PRIVATE_KEY` | Firebase service account key | Firebase Console → Service Accounts |
| `FIREBASE_CLIENT_EMAIL` | Firebase service account email | Same location |

Fill in `apps/web/.env.local`:

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:3001/api/v1` |
| `NEXT_PUBLIC_WS_URL` | `ws://localhost:3001/api/v1/ws` |

Fill in `apps/mobile/.env`:

| Variable | Description |
|---|---|
| `API_BASE_URL` | `http://localhost:3001/api/v1` (use your machine's LAN IP for device testing) |

---

## 4. Run Database Migrations

```bash
cd apps/api
pnpm db:migrate
pnpm db:seed        # optional — loads test plans and seed users
```

This runs all NestJS migrations, creates TimescaleDB hypertables, and enables the PostGIS extension.

---

## 5. Start the API

```bash
# From monorepo root:
pnpm --filter api dev
```

API will be available at:
- REST: http://localhost:3001/api/v1
- OpenAPI docs (Swagger UI): http://localhost:3001/api/docs
- Health check: http://localhost:3001/api/v1/health

---

## 6. Start the Web App

```bash
# From monorepo root:
pnpm --filter web dev
```

Web app available at: http://localhost:3000

---

## 7. Generate the API Client (if contracts changed)

After modifying API contracts, regenerate the TypeScript client:

```bash
pnpm --filter api generate:openapi-spec    # writes openapi.json to packages/api-client/
pnpm --filter api-client generate          # runs orval to regenerate typed hooks
```

The `apps/web` and `apps/mobile` packages import from `@fitness-hub/api-client` automatically after regeneration.

---

## 8. Start the Mobile App

### iOS Simulator

```bash
cd apps/mobile
pnpm ios
```

This runs `npx react-native run-ios`. On first launch it installs CocoaPods and builds the native layer (~5–10 minutes).

**HealthKit note**: HealthKit is not available in Simulator. For local HealthKit development, use a physical iPhone connected via USB and run:
```bash
pnpm ios --device
```

### Android Emulator

```bash
# Ensure an Android emulator is running in Android Studio first
pnpm android
```

**Health Connect note**: Health Connect requires Android API 26+. Use an emulator running Android 9.0 or higher. Android 14 emulators have Health Connect built-in; older images require sideloading the Health Connect APK from Google Play.

---

## 9. Running All Apps in Parallel (Turborepo)

```bash
# From monorepo root — starts api + web in parallel:
pnpm dev
```

---

## 10. Running Tests

```bash
# All packages:
pnpm test

# API only (unit + integration):
pnpm --filter api test

# API with coverage report:
pnpm --filter api test:cov

# Web:
pnpm --filter web test

# Mobile (unit tests):
pnpm --filter mobile test

# E2E (Detox — requires iOS Simulator or Android Emulator running):
pnpm --filter mobile e2e:ios
pnpm --filter mobile e2e:android
```

Coverage reports visible in `apps/api/coverage/lcov-report/index.html`.

---

## 11. Linting and Formatting

```bash
# Check all:
pnpm lint

# Fix auto-fixable issues:
pnpm lint:fix

# Format with Prettier:
pnpm format
```

All lint rules and Prettier config are in `packages/config/`. The API enforces zero lint warnings (Constitution II).

---

## Common Troubleshooting

| Problem | Solution |
|---|---|
| `docker compose up` fails — port 5432 in use | Stop local PostgreSQL: `brew services stop postgresql` (macOS) |
| `pnpm db:migrate` fails — TimescaleDB extension not found | Ensure using the `timescale/timescaledb` Docker image (check `docker-compose.yml`) |
| iOS build fails — CocoaPods version mismatch | Run `pod install --repo-update` in `apps/mobile/ios/` |
| Android build fails — SDK not found | Set `ANDROID_HOME` in your shell profile and run `sdkmanager --install` |
| HealthKit permission dialog never shows | Run on a physical device, not Simulator |
| Strava OAuth redirect fails in local dev | Add `http://localhost:3001/api/v1/sources/strava/callback` to your Strava app's Allowed Domains |

---

## Key Commands Summary

| Task | Command |
|---|---|
| Start all infra | `docker compose up -d` |
| Start API | `pnpm --filter api dev` |
| Start web | `pnpm --filter web dev` |
| Start iOS | `pnpm --filter mobile ios` |
| Start Android | `pnpm --filter mobile android` |
| Run migrations | `pnpm --filter api db:migrate` |
| Run tests | `pnpm test` |
| Generate API client | `pnpm --filter api-client generate` |
| Lint + format | `pnpm lint:fix && pnpm format` |
