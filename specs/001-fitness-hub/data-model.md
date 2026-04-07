# Data Model: Fitness Hub

**Phase**: 1 — Design  
**Date**: 2026-04-06  
**Research**: [research.md](./research.md)

All entities are described in terms of fields and relationships — not implementation schema. Technology-specific annotations (indexes, partitioning) are included where they are architectural decisions, not incidental implementation details.

---

## Entities

### User

Represents a registered member of the platform.

| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary identifier |
| email | string | Unique, used for authentication |
| display_name | string | Public-facing name |
| username | string | Unique handle (used for search and @mentions) |
| bio | string | Optional free-text profile description |
| avatar_url | string | URL to profile image (stored in object storage) |
| privacy | enum | `public` \| `private` (private = follow requests require approval) |
| analytics_mode | enum | `beginner` \| `advanced` |
| preferred_units | enum | `metric` \| `imperial` |
| ftp_watts | int | Functional Threshold Power; user-set or auto-estimated; nullable |
| max_hr_bpm | int | Max heart rate; used in hrTSS calculation; nullable |
| rest_hr_bpm | int | Resting heart rate; used in hrTSS calculation; nullable |
| created_at | timestamp | Account creation time |
| updated_at | timestamp | Last profile update |

**Relationships**:
- Has many `ConnectedSource`
- Has many `Activity` (as owner)
- Has many `HealthMetric`
- Has one `PmcDaily` per calendar date
- Has many `TrainingPlanSubscription`
- Has many `FollowRelationship` (as follower and as followee)
- Has many `FeedPost`
- Has many `Notification`

---

### ConnectedSource

Represents an authorization link between a User and an external health data platform.

| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary identifier |
| user_id | UUID | FK → User |
| provider | enum | `strava` \| `apple_health` \| `health_connect` \| `fit_file` |
| external_user_id | string | Provider's user identifier; nullable for file-based sources |
| access_token_encrypted | string | OAuth access token (encrypted at rest) |
| refresh_token_encrypted | string | OAuth refresh token (encrypted at rest); nullable |
| token_expires_at | timestamp | When access token expires; nullable for HealthKit (token-free) |
| scope | string | OAuth scopes granted |
| last_synced_at | timestamp | Most recent successful sync completion; nullable |
| sync_status | enum | `idle` \| `syncing` \| `error` \| `awaiting_auth` |
| sync_error_message | string | Last error description; nullable |
| is_primary_activities | bool | Treat as primary source for Activity type resolution |
| is_primary_metrics | bool | Treat as primary source for HealthMetric type resolution |
| created_at | timestamp | When source was connected |

**Relationships**:
- Belongs to `User`
- Has many `Activity` (originating source reference)

---

### Activity

A single recorded workout or health session, normalized from any connected source.

| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary identifier |
| user_id | UUID | FK → User |
| source_id | UUID | FK → ConnectedSource (primary source after deduplication) |
| external_id | string | Provider's activity ID; used for deduplication |
| type | enum | `run` \| `ride` \| `swim` \| `walk` \| `hike` \| `strength` \| `yoga` \| `other` |
| name | string | User-visible activity name (from device or auto-generated) |
| started_at | timestamp | Activity start time (local + timezone offset) |
| ended_at | timestamp | Activity end time |
| duration_seconds | int | Elapsed time |
| moving_time_seconds | int | Active moving time (excludes pauses); nullable |
| distance_meters | float | Total distance; nullable |
| elevation_gain_meters | float | Total ascent; nullable |
| calories_active | int | Active calories burned; nullable |
| avg_heart_rate_bpm | int | Average heart rate across session; nullable |
| max_heart_rate_bpm | int | Peak heart rate; nullable |
| avg_power_watts | int | Average power (cycling/running); nullable |
| normalized_power_watts | int | Normalized power (weighted average); nullable |
| avg_cadence_rpm | int | Average cadence; nullable |
| avg_pace_sec_per_km | float | Average pace; nullable; relevant for run/walk |
| tss | float | Computed Training Stress Score for this activity; nullable until computed |
| has_gps_route | bool | Whether a GPS route is stored in activity_gps_route |
| has_power_data | bool | Whether power curve data was computed |
| notes | text | Optional user-added notes |
| is_manual | bool | True if manually created (no device data) |
| created_at | timestamp | Record creation time |

**Deduplication rule**: Two activities are duplicates if `user_id`, `type`, `started_at` (within ±2 minutes), and `duration_seconds` (within ±5%) match across different sources. The richer source (more non-null fields) is retained as canonical.

**Relationships**:
- Belongs to `User`
- Has one `ActivityGpsRoute` (optional)
- Has many `PowerCurvePoint`
- May be linked to zero or one `PlannedWorkout` (when plan matching occurs)

---

### ActivityGpsRoute

GPS coordinates for an Activity. Stored as a geospatial geometry. Routes > 10,000 points are stored in object storage with a URL reference.

| Field | Type | Notes |
|---|---|---|
| activity_id | UUID | FK → Activity (1:1) |
| user_id | UUID | FK → User (for fast user-scoped spatial queries) |
| geometry | LINESTRING | WGS-84 coordinate sequence (PostGIS type) |
| point_count | int | Number of coordinate points in the route |
| storage_url | string | If point_count > 10,000, full GeoJSON is here; nullable otherwise |
| bounding_box | POLYGON | Spatial index bounding box (PostGIS) |

---

### HealthMetric

A time-series data point for any scalar or composite health measurement. This is the primary entity stored in TimescaleDB hypertables, partitioned by time.

| Field | Type | Notes |
|---|---|---|
| time | timestamp | Measurement timestamp (hypertable partition key) |
| user_id | UUID | FK → User |
| source_id | UUID | FK → ConnectedSource |
| category | enum | See Category values below |
| value | float | Numeric value |
| unit | string | e.g., `bpm`, `steps`, `minutes`, `kg`, `ms` |

**Category values**:
| Category | Unit | Description |
|---|---|---|
| `step_count` | steps | Steps in interval |
| `resting_heart_rate` | bpm | Daily resting HR |
| `heart_rate` | bpm | Instantaneous HR (during activity or HRV assessment) |
| `hrv_sdnn` | ms | HRV (SDNN) nightly measurement |
| `sleep_duration` | minutes | Total sleep in session |
| `sleep_deep_minutes` | minutes | Deep sleep stage |
| `sleep_light_minutes` | minutes | Light sleep stage |
| `sleep_rem_minutes` | minutes | REM sleep stage |
| `active_calories` | kcal | Active calories in interval |
| `total_calories` | kcal | Total calories in interval |
| `vo2_max` | ml/kg/min | VO2 max estimate |
| `weight` | kg | Body weight |
| `spo2` | % | Blood oxygen |
| `active_minutes` | minutes | WHO-guideline activity minutes |

**Note**: HealthMetric rows form hypertables in TimescaleDB, partitioned by `time`, compressed with chunk interval = 1 week. Range queries (`WHERE user_id = X AND time BETWEEN A AND B`) are the primary access pattern.

---

### PmcDaily

Pre-computed daily Performance Management Chart values for a user. Computed by nightly background job.

| Field | Type | Notes |
|---|---|---|
| user_id | UUID | FK → User |
| date | date | Calendar date |
| ctl | float | Chronic Training Load (42-day EWMA) |
| atl | float | Acute Training Load (7-day EWMA) |
| tsb | float | Training Stress Balance (CTL − ATL) |
| daily_tss | float | Total TSS for this date |
| computed_at | timestamp | When this row was last computed |

**Primary key**: `(user_id, date)`

---

### PowerCurvePoint

Pre-computed mean maximal power for a specific duration, from a specific activity.

| Field | Type | Notes |
|---|---|---|
| user_id | UUID | FK → User |
| activity_id | UUID | FK → Activity |
| activity_date | date | Denormalized for fast date-range queries |
| duration_seconds | int | Window size: 1, 5, 10, 30, 60, 180, 300, 600, 1200, 3600, 5400 |
| mean_maximal_power_w | int | Best average power for this duration in this activity |

**Primary key**: `(user_id, activity_id, duration_seconds)`  
**Query pattern**: Select max per `duration_seconds` across a 90-day rolling window for the power curve chart.

---

### TrainingPlan

A named, multi-week schedule of planned workouts. Can be a built-in Library plan (read-only) or a user-created Custom plan.

| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary identifier |
| owner_user_id | UUID | FK → User; null for Library plans |
| name | string | Plan name |
| description | text | Summary description |
| sport_type | enum | `run` \| `cycle` \| `swim` \| `triathlon` \| `strength` \| `multi` |
| fitness_level | enum | `beginner` \| `intermediate` \| `advanced` |
| goal | string | e.g., "5K completion", "Marathon", "General Fitness" |
| duration_weeks | int | Total plan length |
| weekly_hours_avg | float | Average weekly training volume |
| is_library | bool | True for built-in plans; false for user-created |
| is_archived | bool | Soft-delete for user plans |
| created_at | timestamp | Creation time |

**Relationships**:
- Has many `PlannedWorkout`
- Has many `TrainingPlanSubscription`

---

### PlannedWorkout

A single scheduled workout within a TrainingPlan, expressed as a day-offset from the plan start date.

| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary identifier |
| plan_id | UUID | FK → TrainingPlan |
| day_offset | int | 0-based day from plan start (0 = day 1) |
| name | string | Workout name |
| description | text | Instructions and notes |
| workout_type | enum | Matches Activity.type values |
| target_duration_minutes | int | Planned duration; nullable |
| target_distance_meters | int | Planned distance; nullable |
| target_intensity_zone | int | Target HR/power zone (1–5); nullable |
| target_avg_pace_sec_per_km | float | For run workouts; nullable |
| target_avg_power_watts | int | For cycling workouts; nullable |

**Relationships**:
- Belongs to `TrainingPlan`
- Has zero or one matching `CompletedWorkoutLog` (via subscription)

---

### TrainingPlanSubscription

Records a User's subscription to a TrainingPlan with a specific start date.

| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary identifier |
| user_id | UUID | FK → User |
| plan_id | UUID | FK → TrainingPlan |
| start_date | date | Calendar date for day_offset = 0 |
| status | enum | `active` \| `paused` \| `completed` \| `cancelled` |
| completion_pct | float | 0–100; computed from CompletedWorkoutLog entries |
| created_at | timestamp | Subscription created timestamp |

**Relationships**:
- Belongs to `User`
- Belongs to `TrainingPlan`
- Has many `CompletedWorkoutLog`

---

### CompletedWorkoutLog

Records whether a specific PlannedWorkout was completed, skipped, or missed.

| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary identifier |
| subscription_id | UUID | FK → TrainingPlanSubscription |
| planned_workout_id | UUID | FK → PlannedWorkout |
| activity_id | UUID | FK → Activity; null if skipped/missed |
| scheduled_date | date | Resolved from start_date + day_offset |
| status | enum | `completed` \| `skipped` \| `missed` \| `rescheduled` |
| compliance_pct | float | Actual vs planned score (0–100); auto-computed |
| notes | string | Optional user note on the completion |
| updated_at | timestamp | Last status change |

---

### FollowRelationship

Directed graph edge from one User (follower) to another (followee).

| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary identifier |
| follower_id | UUID | FK → User |
| followee_id | UUID | FK → User |
| status | enum | `accepted` \| `pending` (pending for private accounts) |
| created_at | timestamp | When follow was initiated |

**Unique constraint**: `(follower_id, followee_id)`.

---

### FeedPost

A shared activity visible on the social feed.

| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary identifier |
| author_id | UUID | FK → User |
| activity_id | UUID | FK → Activity; nullable (for text-only posts, future) |
| caption | text | Optional user-written caption |
| visibility | enum | `public` \| `followers_only` |
| reaction_count | int | Denormalized count; updated on each reaction |
| comment_count | int | Denormalized count; updated on each comment |
| is_removed | bool | Soft-delete after moderation |
| created_at | timestamp | Post time |

**Relationships**:
- Belongs to `User` (author)
- Belongs to `Activity`
- Has many `Reaction`
- Has many `Comment`
- Has many `Report`

---

### Reaction

| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary identifier |
| post_id | UUID | FK → FeedPost |
| user_id | UUID | FK → User |
| emoji | string | e.g., `👏`, `🔥`, `💪` (limited to approved set) |
| created_at | timestamp | Reaction time |

**Unique constraint**: `(post_id, user_id, emoji)`.

---

### Comment

| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary identifier |
| post_id | UUID | FK → FeedPost |
| author_id | UUID | FK → User |
| body | text | Comment text (max 500 chars) |
| is_removed | bool | Soft-delete |
| created_at | timestamp | Comment time |

---

### Report

Content report for moderation.

| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary identifier |
| reporter_id | UUID | FK → User |
| post_id | UUID | FK → FeedPost |
| reason | enum | `spam` \| `inappropriate` \| `harassment` \| `misinformation` \| `other` |
| notes | string | Optional reporter notes |
| status | enum | `pending` \| `reviewed` \| `actioned` \| `dismissed` |
| created_at | timestamp | Report submission time |

---

### Notification

An in-app or push notification event.

| Field | Type | Notes |
|---|---|---|
| id | UUID | Primary identifier |
| user_id | UUID | FK → User (recipient) |
| type | enum | `reaction` \| `comment` \| `follow_request` \| `follow_accepted` \| `plan_reminder` \| `sync_error` \| `goal_achieved` \| `leaderboard` |
| is_read | bool | Whether user has seen the notification |
| actor_id | UUID | FK → User (who triggered the notification); nullable for system notifications |
| reference_id | UUID | ID of related entity (post, activity, etc.); nullable |
| reference_type | string | Entity type of reference_id; nullable |
| message | string | Pre-rendered notification text |
| created_at | timestamp | Notification creation time |

---

## Entity Relationship Summary

```
User
 ├── ConnectedSource (1:N)
 ├── Activity (1:N)
 │    └── ActivityGpsRoute (1:0..1)
 │    └── PowerCurvePoint (1:N)
 ├── HealthMetric (1:N) [TimescaleDB hypertable]
 ├── PmcDaily (1:N, one per date)
 ├── TrainingPlanSubscription (1:N)
 │    └── TrainingPlan (N:1)
 │         └── PlannedWorkout (1:N)
 │    └── CompletedWorkoutLog (1:N)
 ├── FollowRelationship (N:N self-referential)
 ├── FeedPost (1:N)
 │    └── Reaction (1:N)
 │    └── Comment (1:N)
 │    └── Report (1:N)
 └── Notification (1:N)
```

---

## Validation Rules

| Entity | Field | Rule |
|---|---|---|
| User | email | Valid email format; unique |
| User | username | 3–30 chars; alphanumeric + underscore; unique |
| User | max_hr_bpm | 100–220 if set |
| User | rest_hr_bpm | 30–100 if set |
| Activity | duration_seconds | Must be > 0 |
| Activity | started_at | Must not be in the future |
| HealthMetric | time | Must not be more than 2 years in the future |
| HealthMetric | value | Must be within physiologically plausible range per category |
| Comment | body | 1–500 characters |
| FollowRelationship | follower_id | Must not equal followee_id (no self-follow) |

---

## State Transitions

### Activity.tss
`null` → `computed` (by nightly Bull job after activity ingest)

### TrainingPlanSubscription.status
`active` → `paused` (user action)  
`active` → `completed` (when all PlannedWorkouts logged)  
`active` | `paused` → `cancelled` (user action)  
`paused` → `active` (user action)

### CompletedWorkoutLog.status
`(auto-created as missed after scheduled_date passes)` → `completed` (activity matched by sync)  
`missed` → `skipped` (user action)  
`missed` → `rescheduled` (user moves workout to another date)

### FeedPost.is_removed / Report.status
`pending` → `reviewed` → `actioned` (post soft-deleted) | `dismissed`

### ConnectedSource.sync_status
`idle` → `syncing` → `idle` (success) | `error` (on failure)
