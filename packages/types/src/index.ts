// ─── Enums ────────────────────────────────────────────────────────────────────

export type UserPrivacy = 'public' | 'private';
export type AnalyticsMode = 'beginner' | 'advanced';
export type PreferredUnits = 'metric' | 'imperial';

export type SourceProvider = 'strava' | 'apple_health' | 'health_connect' | 'fit_file';
export type SyncStatus = 'idle' | 'syncing' | 'error' | 'awaiting_auth';

export type ActivityType = 'run' | 'ride' | 'swim' | 'walk' | 'hike' | 'strength' | 'yoga' | 'other';

export type HealthMetricCategory =
  | 'step_count'
  | 'resting_heart_rate'
  | 'heart_rate'
  | 'hrv_sdnn'
  | 'sleep_duration'
  | 'sleep_deep_minutes'
  | 'sleep_light_minutes'
  | 'sleep_rem_minutes'
  | 'active_calories'
  | 'total_calories'
  | 'vo2_max'
  | 'weight'
  | 'spo2'
  | 'active_minutes';

export type SportType = 'run' | 'cycle' | 'swim' | 'triathlon' | 'strength' | 'multi';
export type FitnessLevel = 'beginner' | 'intermediate' | 'advanced';

export type SubscriptionStatus = 'active' | 'paused' | 'completed' | 'cancelled';
export type WorkoutLogStatus = 'completed' | 'skipped' | 'missed' | 'rescheduled';

export type FollowStatus = 'accepted' | 'pending';
export type PostVisibility = 'public' | 'followers_only';

export type NotificationType =
  | 'reaction'
  | 'comment'
  | 'follow_request'
  | 'follow_accepted'
  | 'plan_reminder'
  | 'sync_error'
  | 'goal_achieved'
  | 'leaderboard';

export type ReportReason = 'spam' | 'inappropriate' | 'harassment' | 'misinformation' | 'other';
export type ReportStatus = 'pending' | 'reviewed' | 'actioned' | 'dismissed';

// ─── Entities ─────────────────────────────────────────────────────────────────

export interface User {
  id: string;
  email: string;
  display_name: string;
  username: string;
  bio: string | null;
  avatar_url: string | null;
  privacy: UserPrivacy;
  analytics_mode: AnalyticsMode;
  preferred_units: PreferredUnits;
  ftp_watts: number | null;
  max_hr_bpm: number | null;
  rest_hr_bpm: number | null;
  created_at: Date;
  updated_at: Date;
}

export interface ConnectedSource {
  id: string;
  user_id: string;
  provider: SourceProvider;
  external_user_id: string | null;
  access_token_encrypted: string;
  refresh_token_encrypted: string | null;
  token_expires_at: Date | null;
  scope: string;
  last_synced_at: Date | null;
  sync_status: SyncStatus;
  sync_error_message: string | null;
  is_primary_activities: boolean;
  is_primary_metrics: boolean;
  created_at: Date;
}

export interface Activity {
  id: string;
  user_id: string;
  source_id: string;
  external_id: string;
  type: ActivityType;
  name: string;
  started_at: Date;
  ended_at: Date;
  duration_seconds: number;
  moving_time_seconds: number | null;
  distance_meters: number | null;
  elevation_gain_meters: number | null;
  calories_active: number | null;
  avg_heart_rate_bpm: number | null;
  max_heart_rate_bpm: number | null;
  avg_power_watts: number | null;
  normalized_power_watts: number | null;
  avg_cadence_rpm: number | null;
  avg_pace_sec_per_km: number | null;
  tss: number | null;
  has_gps_route: boolean;
  has_power_data: boolean;
  notes: string | null;
  is_manual: boolean;
  created_at: Date;
}

export interface ActivityGpsRoute {
  activity_id: string;
  user_id: string;
  geometry: GeoJsonLineString;
  point_count: number;
  storage_url: string | null;
  bounding_box: GeoJsonPolygon | null;
}

export interface GeoJsonLineString {
  type: 'LineString';
  coordinates: [number, number][];
}

export interface GeoJsonPolygon {
  type: 'Polygon';
  coordinates: [number, number][][];
}

export interface HealthMetric {
  time: Date;
  user_id: string;
  source_id: string;
  category: HealthMetricCategory;
  value: number;
  unit: string;
}

export interface PmcDaily {
  user_id: string;
  date: Date;
  ctl: number;
  atl: number;
  tsb: number;
  daily_tss: number;
  computed_at: Date;
}

export interface PowerCurvePoint {
  user_id: string;
  activity_id: string;
  activity_date: Date;
  duration_seconds: number;
  mean_maximal_power_w: number;
}

export interface TrainingPlan {
  id: string;
  owner_user_id: string | null;
  name: string;
  description: string;
  sport_type: SportType;
  fitness_level: FitnessLevel;
  goal: string;
  duration_weeks: number;
  weekly_hours_avg: number;
  is_library: boolean;
  is_archived: boolean;
  created_at: Date;
}

export interface PlannedWorkout {
  id: string;
  plan_id: string;
  day_offset: number;
  name: string;
  description: string;
  workout_type: ActivityType;
  target_duration_minutes: number | null;
  target_distance_meters: number | null;
  target_intensity_zone: number | null;
  target_avg_pace_sec_per_km: number | null;
  target_avg_power_watts: number | null;
}

export interface TrainingPlanSubscription {
  id: string;
  user_id: string;
  plan_id: string;
  start_date: Date;
  status: SubscriptionStatus;
  completion_pct: number;
  created_at: Date;
}

export interface CompletedWorkoutLog {
  id: string;
  subscription_id: string;
  planned_workout_id: string;
  activity_id: string | null;
  scheduled_date: Date;
  status: WorkoutLogStatus;
  compliance_pct: number | null;
  notes: string | null;
  updated_at: Date;
}

export interface FollowRelationship {
  id: string;
  follower_id: string;
  followee_id: string;
  status: FollowStatus;
  created_at: Date;
}

export interface FeedPost {
  id: string;
  author_id: string;
  activity_id: string | null;
  caption: string | null;
  visibility: PostVisibility;
  reaction_count: number;
  comment_count: number;
  is_removed: boolean;
  created_at: Date;
}

export interface Reaction {
  id: string;
  post_id: string;
  user_id: string;
  emoji: string;
  created_at: Date;
}

export interface Comment {
  id: string;
  post_id: string;
  author_id: string;
  body: string;
  is_removed: boolean;
  created_at: Date;
}

export interface Report {
  id: string;
  reporter_id: string;
  post_id: string;
  reason: ReportReason;
  notes: string | null;
  status: ReportStatus;
  created_at: Date;
}

export interface Notification {
  id: string;
  user_id: string;
  type: NotificationType;
  is_read: boolean;
  actor_id: string | null;
  reference_id: string | null;
  reference_type: string | null;
  message: string;
  created_at: Date;
}

export interface DeviceToken {
  id: string;
  user_id: string;
  token: string;
  platform: 'ios' | 'android';
  created_at: Date;
}

// ─── API DTOs & Response shapes ───────────────────────────────────────────────

export interface PaginatedResponse<T> {
  data: T[];
  cursor: string | null;
  hasMore: boolean;
}

export interface DailySummary {
  date: string;
  steps: number | null;
  active_calories: number | null;
  resting_hr: number | null;
  sleep_minutes: number | null;
  weekly_active_minutes: number | null;
}

export interface PowerCurveResponse {
  durations: number[];
  mmp_watts: (number | null)[];
  ftp_estimate_watts: number | null;
}

export interface PmcChartPoint {
  date: string;
  ctl: number;
  atl: number;
  tsb: number;
  daily_tss: number;
}

// ─── WebSocket Events ─────────────────────────────────────────────────────────

export interface FeedNewPostEvent {
  event: 'feed.new_post';
  data: FeedPost & { author: Pick<User, 'id' | 'display_name' | 'avatar_url'> };
}

export interface FeedNewReactionEvent {
  event: 'feed.new_reaction';
  data: { post_id: string; user_id: string; emoji: string };
}

export interface FeedNewCommentEvent {
  event: 'feed.new_comment';
  data: Comment & { author: Pick<User, 'id' | 'display_name' | 'avatar_url'> };
}

export interface SyncCompleteEvent {
  event: 'sync.complete';
  data: { source_id: string; activities_added: number };
}

export interface SyncErrorEvent {
  event: 'sync.error';
  data: { source_id: string; error_message: string };
}

