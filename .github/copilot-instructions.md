# fitnessplatform Development Guidelines

Auto-generated from all feature plans. Last updated: 2026-04-06

## Active Technologies
- TypeScript 5.4+ (all packages); Swift bridging for HealthKit native modules; Kotlin bridging for Health Connect native modules + NestJS 10, Next.js 14, React Native 0.73 (bare), `react-native-health` 1.19.x, `react-native-health-connect` 3.5.x, Turborepo, pnpm workspaces, BullMQ v5 (`@nestjs/bullmq`), Socket.IO 4, Firebase Admin SDK v12+, `@nestjs/swagger`, `orval` (client codegen) (001-fitness-hub)
- PostgreSQL 16 + TimescaleDB 2.x (hypertables for time-series health data) + PostGIS (GPS routes as `geometry(LINESTRING, 4326)`); Redis 7 (sessions, feed cache, leaderboard sorted sets, BullMQ queue, Socket.IO pub/sub) (001-fitness-hub)

- TypeScript 5.4+ (all packages); Swift bridging for HealthKit native modules; Kotlin bridging for Health Connect native modules + NestJS 10, Next.js 14, React Native 0.73 (bare), `react-native-health` 1.19.x, `react-native-health-connect` 3.5.x, Turborepo, pnpm workspaces, Bull 5, Socket.IO 4, Firebase Admin SDK, `@nestjs/swagger`, `orval` (client codegen) (001-fitness-hub)

## Project Structure

```text
backend/
frontend/
tests/
```

## Commands

npm test; npm run lint

## Code Style

TypeScript 5.4+ (all packages); Swift bridging for HealthKit native modules; Kotlin bridging for Health Connect native modules: Follow standard conventions

## Recent Changes
- 001-fitness-hub: Added TypeScript 5.4+ (all packages); Swift bridging for HealthKit native modules; Kotlin bridging for Health Connect native modules + NestJS 10, Next.js 14, React Native 0.73 (bare), `react-native-health` 1.19.x, `react-native-health-connect` 3.5.x, Turborepo, pnpm workspaces, BullMQ v5 (`@nestjs/bullmq`), Socket.IO 4, Firebase Admin SDK v12+, `@nestjs/swagger`, `orval` (client codegen)

- 001-fitness-hub: Added TypeScript 5.4+ (all packages); Swift bridging for HealthKit native modules; Kotlin bridging for Health Connect native modules + NestJS 10, Next.js 14, React Native 0.73 (bare), `react-native-health` 1.19.x, `react-native-health-connect` 3.5.x, Turborepo, pnpm workspaces, Bull 5, Socket.IO 4, Firebase Admin SDK, `@nestjs/swagger`, `orval` (client codegen)

<!-- MANUAL ADDITIONS START -->
<!-- MANUAL ADDITIONS END -->
