# API Contract: Fitness Hub REST API

**Version**: v1  
**Base URL**: `/api/v1`  
**Auth**: Bearer JWT on all endpoints except `/auth/*` and `/health`  
**Format**: JSON request/response bodies  
**OpenAPI spec**: Auto-generated from NestJS `@nestjs/swagger` decorators at `/api/docs`

---

## Conventions

- All timestamps: ISO 8601 UTC (`2026-04-06T14:30:00Z`)
- All IDs: UUID v4 strings
- Pagination: Cursor-based — response includes `nextCursor: string | null`; client sends `?cursor={cursor}&limit={n}` (default limit 20)
- Errors: `{ "statusCode": 4xx|5xx, "error": "...", "message": "..." }`
- Units default to user's `preferred_units` preference; override with `?units=metric|imperial`

---

## Authentication — `/auth`

### POST /auth/register
Create a new account with email and password.

**Request**:
```json
{
  "email": "user@example.com",
  "password": "string (min 8 chars, 1 upper, 1 number)",
  "display_name": "string"
}
```
**Response 201**:
```json
{
  "user": { "id": "uuid", "email": "...", "display_name": "..." },
  "access_token": "JWT",
  "refresh_token": "JWT"
}
```

---

### POST /auth/login
Authenticate with email and password.

**Request**: `{ "email": "...", "password": "..." }`  
**Response 200**: Same shape as `/auth/register` 201 response.

---

### POST /auth/refresh
Exchange a refresh token for a new access token.

**Request**: `{ "refresh_token": "JWT" }`  
**Response 200**: `{ "access_token": "JWT", "refresh_token": "JWT" }`

---

### POST /auth/social
Social sign-in (Sign in with Apple or Google).

**Request**: `{ "provider": "apple" | "google", "id_token": "string" }`  
**Response 200**: Same shape as `/auth/register` 201.

---

### POST /auth/logout
Revoke the current refresh token.

**Request**: `{ "refresh_token": "JWT" }`  
**Response 204**: No content.

---

## Users — `/users`

### GET /users/me
Get the authenticated user's profile.

**Response 200**:
```json
{
  "id": "uuid",
  "email": "...",
  "display_name": "...",
  "username": "...",
  "bio": "...",
  "avatar_url": "...",
  "privacy": "public" | "private",
  "analytics_mode": "beginner" | "advanced",
  "preferred_units": "metric" | "imperial",
  "ftp_watts": 250,
  "max_hr_bpm": 190,
  "rest_hr_bpm": 52,
  "created_at": "..."
}
```

---

### PATCH /users/me
Update authenticated user's profile fields (partial update; only supplied fields changed).

**Request** (all fields optional):
```json
{
  "display_name": "...",
  "username": "...",
  "bio": "...",
  "privacy": "public" | "private",
  "analytics_mode": "beginner" | "advanced",
  "preferred_units": "metric" | "imperial",
  "ftp_watts": 250,
  "max_hr_bpm": 190,
  "rest_hr_bpm": 52
}
```
**Response 200**: Updated user object.

---

### POST /users/me/avatar
Upload a profile avatar image.

**Request**: `multipart/form-data`, field `file` (JPEG or PNG, max 5 MB).  
**Response 200**: `{ "avatar_url": "https://..." }`

---

### GET /users/:id
Get a public user profile. Returns limited fields if the requester does not follow a private account.

**Response 200**:
```json
{
  "id": "uuid",
  "display_name": "...",
  "username": "...",
  "bio": "...",
  "avatar_url": "...",
  "privacy": "public" | "private",
  "follower_count": 142,
  "following_count": 89,
  "is_following": true,
  "follow_status": "accepted" | "pending" | "none"
}
```

---

### GET /users/search?q={query}
Search for users by display name or username.

**Query params**: `q` (required), `limit` (default 20), `cursor`  
**Response 200**: `{ "results": [ UserPublic... ], "nextCursor": "..." | null }`

---

## Connected Sources — `/sources`

### GET /sources
List all connected health sources for the authenticated user.

**Response 200**:
```json
{
  "sources": [
    {
      "id": "uuid",
      "provider": "strava" | "apple_health" | "health_connect" | "fit_file",
      "sync_status": "idle" | "syncing" | "error" | "awaiting_auth",
      "last_synced_at": "...",
      "is_primary_activities": true,
      "is_primary_metrics": false
    }
  ]
}
```

---

### POST /sources/strava/connect
Initiate Strava OAuth flow. Returns an authorization URL.

**Response 200**: `{ "authorization_url": "https://www.strava.com/oauth/authorize?..." }`

---

### GET /sources/strava/callback
OAuth redirect handler. Called by Strava after user authorization.

**Query params**: `code`, `state`  
**Response**: Redirects to frontend deep-link with `?connected=strava`.

---

### POST /sources/fit-file
Upload a Garmin FIT file for import.

**Request**: `multipart/form-data`, field `file` (.fit extension, max 50 MB).  
**Response 202**: `{ "job_id": "uuid", "message": "Import queued" }` — processed asynchronously.

---

### DELETE /sources/:id
Disconnect a health source. Retains previously synced data.

**Response 204**: No content.

---

### PATCH /sources/:id
Update source preferences (primary flags).

**Request**: `{ "is_primary_activities": true, "is_primary_metrics": false }`  
**Response 200**: Updated source object.

---

### POST /sources/:id/sync
Trigger a manual incremental sync for a connected source.

**Response 202**: `{ "job_id": "uuid", "message": "Sync queued" }`

---

## Activities — `/activities`

### GET /activities
List activities for the authenticated user.

**Query params**: `type`, `start_date`, `end_date`, `cursor`, `limit`  
**Response 200**:
```json
{
  "activities": [
    {
      "id": "uuid",
      "type": "run",
      "name": "Morning Run",
      "started_at": "...",
      "duration_seconds": 3600,
      "distance_meters": 10000,
      "avg_heart_rate_bpm": 148,
      "tss": 82.4,
      "has_gps_route": true,
      "has_power_data": false
    }
  ],
  "nextCursor": "..."
}
```

---

### GET /activities/:id
Get full detail for a single activity including lap splits and zone breakdown.

**Response 200**:
```json
{
  "id": "uuid",
  "type": "run",
  "name": "...",
  "started_at": "...",
  "ended_at": "...",
  "duration_seconds": 3600,
  "moving_time_seconds": 3540,
  "distance_meters": 10000,
  "elevation_gain_meters": 85,
  "calories_active": 620,
  "avg_heart_rate_bpm": 148,
  "max_heart_rate_bpm": 172,
  "avg_power_watts": null,
  "avg_pace_sec_per_km": 360,
  "tss": 82.4,
  "notes": "...",
  "hr_zone_seconds": { "z1": 120, "z2": 900, "z3": 1800, "z4": 600, "z5": 120 },
  "laps": [
    { "lap_number": 1, "distance_meters": 1000, "duration_seconds": 360, "avg_hr": 145 }
  ],
  "has_gps_route": true
}
```

---

### GET /activities/:id/route
Get the GPS route for an activity as GeoJSON.

**Response 200**: GeoJSON `LineString` feature with elevation properties.

---

### PATCH /activities/:id
Update user-editable fields (name, notes).

**Request**: `{ "name": "...", "notes": "..." }`  
**Response 200**: Updated activity summary.

---

## Health Metrics — `/metrics`

### GET /metrics/:category
Query time-series health metrics for the authenticated user.

**Path params**: `category` — one of the HealthMetric category values  
**Query params**: `start_date` (required), `end_date` (required), `aggregation` (`raw` | `daily` | `weekly`, default `daily`)

**Response 200**:
```json
{
  "category": "step_count",
  "unit": "steps",
  "aggregation": "daily",
  "data": [
    { "time": "2026-04-01", "value": 8432 },
    { "time": "2026-04-02", "value": 11205 }
  ]
}
```

---

### GET /metrics/summary/today
Get today's key health metric summary for the dashboard.

**Response 200**:
```json
{
  "date": "2026-04-06",
  "steps": { "value": 6821, "goal": 10000, "pct": 68 },
  "active_calories": { "value": 410 },
  "resting_hr": { "value": 52 },
  "last_sleep": { "date": "2026-04-06", "duration_minutes": 434, "quality_label": "Good" },
  "active_minutes_week": { "value": 185, "goal": 150 }
}
```

---

## Analytics — `/analytics`

### GET /analytics/trends
Get trend data for a health or fitness category over time.

**Query params**: `category` (required), `period` (`7d` | `30d` | `90d`, default `30d`)  
**Response 200**:
```json
{
  "category": "step_count",
  "period": "30d",
  "summary_label": "You averaged 9,200 steps/day — 15% more than last month",
  "data": [ { "period_start": "2026-03-01", "value": 9200, "comparison_pct": 15 } ]
}
```

---

### GET /analytics/pmc
Get Performance Management Chart (CTL/ATL/TSB) data.

**Query params**: `start_date`, `end_date` (default: last 90 days)  
**Response 200**:
```json
{
  "data": [
    {
      "date": "2026-04-06",
      "ctl": 62.3,
      "atl": 71.8,
      "tsb": -9.5,
      "daily_tss": 88.0,
      "status_label": "Fatigued"
    }
  ]
}
```

---

### GET /analytics/power-curve
Get the 90-day rolling Mean Maximal Power curve.

**Query params**: `start_date`, `end_date` (default: last 90 days)  
**Response 200**:
```json
{
  "data": [
    { "duration_seconds": 5, "mean_maximal_power_w": 821 },
    { "duration_seconds": 60, "mean_maximal_power_w": 412 },
    { "duration_seconds": 1200, "mean_maximal_power_w": 248 }
  ],
  "ftp_estimate_w": 248
}
```

---

### GET /analytics/heart-rate
Get heart rate analysis including estimated lactate threshold and HRV trend.

**Response 200**:
```json
{
  "estimated_lt_hr_bpm": 162,
  "hrv_7day_avg_ms": 48.2,
  "hrv_status_label": "Good",
  "resting_hr_30day": [
    { "date": "2026-03-07", "value": 52 }
  ]
}
```

---

## Training Plans — `/plans` and `/subscriptions`

### GET /plans
List the Plan Library with optional filters.

**Query params**: `sport_type`, `fitness_level`, `goal_keyword`, `cursor`, `limit`  
**Response 200**:
```json
{
  "plans": [
    {
      "id": "uuid",
      "name": "Couch to 5K",
      "sport_type": "run",
      "fitness_level": "beginner",
      "goal": "5K completion",
      "duration_weeks": 9,
      "weekly_hours_avg": 2.5,
      "is_library": true
    }
  ],
  "nextCursor": "..."
}
```

---

### GET /plans/:id
Get full plan detail including all PlannedWorkouts.

**Response 200**: Plan object + `planned_workouts: PlannedWorkout[]` sorted by `day_offset`.

---

### POST /subscriptions
Subscribe the authenticated user to a training plan.

**Request**:
```json
{
  "plan_id": "uuid",
  "start_date": "2026-04-07"
}
```
**Response 201**: `TrainingPlanSubscription` object.

---

### GET /subscriptions/active
Get the user's currently active plan subscription with calendar projection.

**Response 200**: Subscription + `calendar: CalendarEntry[]` for the next 4 weeks.

---

### GET /subscriptions/:id/calendar
Get the training calendar for a subscription.

**Query params**: `start_date`, `end_date`  
**Response 200**:
```json
{
  "subscription_id": "uuid",
  "entries": [
    {
      "date": "2026-04-07",
      "planned_workout": { "id": "...", "name": "Easy Run", "target_duration_minutes": 30, "target_intensity_zone": 2 },
      "completed_log": { "status": "completed", "activity_id": "...", "compliance_pct": 95 }
    }
  ]
}
```

---

### PATCH /subscriptions/:id/calendar/:logId
Update a CompletedWorkoutLog (manual skip, reschedule, or complete).

**Request**: `{ "status": "skipped" | "rescheduled" | "completed", "notes": "..." }`  
**Response 200**: Updated log object.

---

### GET /subscriptions/:id/progress
Get plan completion statistics.

**Response 200**:
```json
{
  "overall_completion_pct": 62.5,
  "weeks": [
    { "week_number": 1, "planned": 4, "completed": 4, "skipped": 0, "compliance_pct": 100 }
  ]
}
```

---

### DELETE /subscriptions/:id
Cancel a subscription.

**Response 204**: No content.

---

## Social — `/social`

### GET /social/feed
Get the personalized activity feed (posts from followed users).

**Query params**: `cursor`, `limit`  
**Response 200**:
```json
{
  "posts": [
    {
      "id": "uuid",
      "author": { "id": "...", "display_name": "...", "avatar_url": "..." },
      "activity": { "type": "run", "distance_meters": 10000, "duration_seconds": 3600 },
      "caption": "Great morning run!",
      "reaction_count": 14,
      "comment_count": 3,
      "user_reaction_emoji": "👏",
      "created_at": "..."
    }
  ],
  "nextCursor": "..."
}
```

---

### POST /social/posts
Share a completed activity to the feed.

**Request**:
```json
{
  "activity_id": "uuid",
  "caption": "string (optional)",
  "visibility": "public" | "followers_only"
}
```
**Response 201**: New `FeedPost` object.

---

### GET /social/posts/:id
Get a single post with comments.

**Response 200**: Post object + `comments: Comment[]` (first 20).

---

### POST /social/posts/:id/reactions
Add or toggle a reaction emoji on a post.

**Request**: `{ "emoji": "👏" }`  
**Response 200**: `{ "reaction_count": 15, "user_reaction_emoji": "👏" | null }`

---

### POST /social/posts/:id/comments
Add a comment to a post.

**Request**: `{ "body": "Great effort!" }`  
**Response 201**: New `Comment` object.

---

### POST /social/posts/:id/report
Report a post for moderation.

**Request**: `{ "reason": "spam" | "inappropriate" | "harassment" | "misinformation" | "other", "notes": "..." }`  
**Response 201**: `{ "report_id": "uuid", "message": "Report submitted" }`

---

### GET /social/leaderboard
Get the weekly leaderboard among followed users.

**Query params**: `metric` (`active_minutes` | `distance_meters` | `workout_count`, default `active_minutes`), `week` (ISO week start date, default current week)

**Response 200**:
```json
{
  "week_start": "2026-03-30",
  "metric": "active_minutes",
  "entries": [
    { "rank": 1, "user": { "id": "...", "display_name": "...", "avatar_url": "..." }, "value": 320 }
  ],
  "my_rank": 3,
  "my_value": 185
}
```

---

## Follow — `/follow`

### POST /follow/:userId
Follow a user (or send a follow request if their account is private).

**Response 200**: `{ "status": "accepted" | "pending" }`

---

### DELETE /follow/:userId
Unfollow a user (or cancel a pending follow request).

**Response 204**: No content.

---

### GET /follow/:userId/followers
List followers of a user.

**Query params**: `cursor`, `limit`  
**Response 200**: `{ "users": [ UserPublic... ], "nextCursor": "..." }`

---

### GET /follow/:userId/following
List users that a user follows.

**Response 200**: Same shape as followers list.

---

### GET /follow/requests
List pending follow requests for the authenticated user (private accounts only).

**Response 200**: `{ "requests": [ { "id": "...", "from_user": UserPublic, "created_at": "..." } ] }`

---

### POST /follow/requests/:id/accept
Accept a pending follow request.

**Response 200**: `{ "status": "accepted" }`

---

### DELETE /follow/requests/:id
Decline a pending follow request.

**Response 204**: No content.

---

## Notifications — `/notifications`

### GET /notifications
List in-app notifications for the authenticated user.

**Query params**: `unread_only` (bool, default false), `cursor`, `limit`  
**Response 200**:
```json
{
  "notifications": [
    {
      "id": "uuid",
      "type": "reaction",
      "is_read": false,
      "actor": { "id": "...", "display_name": "..." },
      "message": "Alice reacted 👏 to your run",
      "reference_id": "uuid",
      "reference_type": "feed_post",
      "created_at": "..."
    }
  ],
  "unread_count": 5,
  "nextCursor": "..."
}
```

---

### PATCH /notifications/read-all
Mark all notifications as read.

**Response 204**: No content.

---

### PATCH /notifications/:id/read
Mark a single notification as read.

**Response 200**: Updated notification.

---

### GET /notifications/preferences
Get notification preference settings.

**Response 200**:
```json
{
  "push_enabled": true,
  "preferences": {
    "reactions": true,
    "comments": true,
    "follows": true,
    "plan_reminders": true,
    "leaderboard": false,
    "sync_errors": true
  },
  "reminder_time": "07:00"
}
```

---

### PATCH /notifications/preferences
Update notification preferences.

**Request**: Partial object matching GET /notifications/preferences response shape.  
**Response 200**: Updated preferences.

---

### POST /notifications/devices
Register a push notification device token.

**Request**: `{ "token": "FCM/APNs token", "platform": "ios" | "android" | "web" }`  
**Response 201**: `{ "device_id": "uuid" }`

---

### DELETE /notifications/devices/:deviceId
Unregister a device token (on logout or uninstall).

**Response 204**: No content.

---

## System

### GET /health
Health check endpoint (no auth required).

**Response 200**: `{ "status": "ok", "timestamp": "..." }`

---

## WebSocket Events — `wss://{host}/api/v1/ws`

Authentication: JWT passed as `auth.token` in Socket.IO handshake options.

### Emitted by server → client

| Event | Payload | Trigger |
|---|---|---|
| `feed.new_post` | `{ post_id, author_id, type }` | Followed user shares activity |
| `feed.new_reaction` | `{ post_id, user_id, emoji }` | Reaction on user's post |
| `feed.new_comment` | `{ post_id, comment_id, author_id }` | Comment on user's post |
| `follow.new_request` | `{ from_user_id }` | Private account receives follow request |
| `follow.accepted` | `{ by_user_id }` | Follow request accepted |
| `notification.new` | `Notification` object | Any new notification |
| `sync.status_update` | `{ source_id, status, last_synced_at }` | Background sync state change |

### Emitted by client → server

| Event | Payload | Purpose |
|---|---|---|
| `subscribe.feed` | `{}` | Subscribe to feed update events |
| `unsubscribe.feed` | `{}` | Unsubscribe |
