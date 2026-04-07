import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ActivityEntity } from '../../activities/entities/activity.entity';
import { ActivityGpsRouteEntity } from '../../activities/entities/activity-gps-route.entity';
import { ActivityDedupService } from '../../activities/activity-dedup.service';
import { ConnectedSourceEntity } from '../entities/connected-source.entity';
import { StravaTokenService } from '../strava/strava-token.service';
import { Activity } from '@fitnessplatform/types';
import { WorkoutMatcherService } from '../../training-plans/workout-matcher.service';

interface IngestStravaActivityJobData {
  stravaActivityId: number;
  stravaAthleteId: number;
  eventTime: number;
}

interface StravaActivityDetail {
  id: number;
  sport_type: string;
  name: string;
  start_date: string;
  elapsed_time: number;
  moving_time: number;
  distance: number;
  total_elevation_gain: number;
  calories: number;
  average_heartrate?: number;
  max_heartrate?: number;
  average_watts?: number;
  weighted_average_watts?: number;
  average_cadence?: number;
  has_heartrate: boolean;
  map?: { polyline: string };
}

interface StravaStream {
  type: string;
  data: number[];
}

const STRAVA_API = 'https://www.strava.com/api/v3';

const SPORT_MAP: Record<string, Activity['type']> = {
  Run: 'run',
  Ride: 'ride',
  VirtualRide: 'ride',
  Swim: 'swim',
  Walk: 'walk',
  Hike: 'hike',
  WeightTraining: 'strength',
  Yoga: 'yoga',
};

@Processor('activity-ingest')
@Injectable()
export class ActivityIngestProcessor extends WorkerHost {
  private readonly logger = new Logger(ActivityIngestProcessor.name);

  constructor(
    @InjectRepository(ActivityEntity)
    private readonly activityRepo: Repository<ActivityEntity>,
    @InjectRepository(ActivityGpsRouteEntity)
    private readonly gpsRepo: Repository<ActivityGpsRouteEntity>,
    @InjectRepository(ConnectedSourceEntity)
    private readonly sourceRepo: Repository<ConnectedSourceEntity>,
    private readonly dedupService: ActivityDedupService,
    private readonly tokenService: StravaTokenService,
    private readonly workoutMatcher: WorkoutMatcherService,
  ) {
    super();
  }

  async process(job: Job<IngestStravaActivityJobData>): Promise<void> {
    const { stravaActivityId, stravaAthleteId } = job.data;
    this.logger.debug(`Processing Strava activity ${stravaActivityId} for athlete ${stravaAthleteId}`);

    // Find the source by strava athlete ID
    const source = await this.sourceRepo.findOne({
      where: { external_user_id: String(stravaAthleteId), provider: 'strava' },
    });

    if (!source) {
      this.logger.warn(`No source found for Strava athlete ${stravaAthleteId}`);
      return;
    }

    const accessToken = await this.tokenService.getValidAccessToken(source.user_id, source.id);

    // Fetch activity detail + streams
    const [activityDetail, streams] = await Promise.all([
      this.fetchActivity(stravaActivityId, accessToken),
      this.fetchStreams(stravaActivityId, accessToken),
    ]);

    if (!activityDetail) {
      this.logger.warn(`Strava activity ${stravaActivityId} not found`);
      return;
    }

    // Normalize to platform Activity shape
    const normalized = this.normalizeActivity(activityDetail, source);

    // Dedup check: look for existing activity within ±2min / ±5% duration
    const windowStart = new Date(new Date(normalized.started_at).getTime() - 2 * 60 * 1000);
    const windowEnd = new Date(new Date(normalized.started_at).getTime() + 2 * 60 * 1000);

    const candidates = await this.activityRepo
      .createQueryBuilder('a')
      .where('a.user_id = :userId', { userId: source.user_id })
      .andWhere('a.type = :type', { type: normalized.type })
      .andWhere('a.started_at BETWEEN :start AND :end', { start: windowStart, end: windowEnd })
      .getMany();

    if (candidates.length > 0) {
      const candidateActivities = candidates.map((c): Activity => ({
        id: c.id,
        user_id: c.user_id,
        source_id: c.source_id ?? '',
        external_id: c.external_id ?? '',
        type: c.type,
        name: c.name,
        started_at: c.started_at.toISOString(),
        ended_at: c.ended_at?.toISOString() ?? null,
        duration_seconds: c.duration_seconds,
        moving_time_seconds: c.moving_time_seconds,
        distance_meters: c.distance_meters,
        elevation_gain_meters: c.elevation_gain_meters,
        calories_active: c.calories_active,
        avg_heart_rate_bpm: c.avg_heart_rate_bpm,
        max_heart_rate_bpm: c.max_heart_rate_bpm,
        avg_power_watts: c.avg_power_watts,
        normalized_power_watts: c.normalized_power_watts,
        avg_cadence_rpm: c.avg_cadence_rpm,
        avg_pace_sec_per_km: c.avg_pace_sec_per_km,
        tss: c.tss,
        has_gps_route: c.has_gps_route,
        has_power_data: c.has_power_data,
        notes: c.notes,
        is_manual: c.is_manual,
        created_at: c.created_at.toISOString(),
      }));

      const incomingActivity: Activity = {
        id: '',
        created_at: new Date().toISOString(),
        ...normalized,
      };

      const allActivities = [incomingActivity, ...candidateActivities];
      const deduped = this.dedupService.deduplicateList(allActivities);

      // If the canonical is an existing activity (not the incoming one), skip insertion
      if (deduped[0]?.id && deduped[0].id !== '') {
        this.logger.debug(`Activity ${stravaActivityId} is a duplicate of ${deduped[0].id} — skipping`);
        return;
      }
    }

    // Save the activity
    const saved = await this.activityRepo.save(
      this.activityRepo.create({
        ...normalized,
        user_id: source.user_id,
        source_id: source.id,
      }),
    );

    // Store GPS route if stream has latlng data
    const latlngStream = streams.find((s) => s.type === 'latlng');
    if (latlngStream && latlngStream.data.length > 0) {
      await this.storeGpsRoute(saved.id, source.user_id, latlngStream.data as unknown as [number, number][]);
      await this.activityRepo.update(saved.id, { has_gps_route: true });
    }

    // Match against active training plan subscriptions
    try {
      await this.workoutMatcher.matchActivity(saved);
    } catch (err) {
      this.logger.warn(`WorkoutMatcher failed for ${saved.id}: ${(err as Error).message}`);
    }

    this.logger.log(`Ingested Strava activity ${stravaActivityId} → ${saved.id}`);
  }

  private async fetchActivity(
    activityId: number,
    token: string,
  ): Promise<StravaActivityDetail | null> {
    const res = await fetch(`${STRAVA_API}/activities/${activityId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Strava API ${res.status}`);
    return res.json() as Promise<StravaActivityDetail>;
  }

  private async fetchStreams(activityId: number, token: string): Promise<StravaStream[]> {
    const keys = 'time,heartrate,watts,latlng,altitude';
    const res = await fetch(`${STRAVA_API}/activities/${activityId}/streams?keys=${keys}&key_by_type=false`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return [];
    return res.json() as Promise<StravaStream[]>;
  }

  private normalizeActivity(
    detail: StravaActivityDetail,
    source: ConnectedSourceEntity,
  ): Omit<Activity, 'id' | 'created_at'> {
    const type: Activity['type'] = SPORT_MAP[detail.sport_type] ?? 'other';
    const startedAt = new Date(detail.start_date);
    const endedAt = new Date(startedAt.getTime() + detail.elapsed_time * 1000);

    return {
      user_id: source.user_id,
      source_id: source.id,
      external_id: String(detail.id),
      type,
      name: detail.name,
      started_at: startedAt.toISOString(),
      ended_at: endedAt.toISOString(),
      duration_seconds: detail.elapsed_time,
      moving_time_seconds: detail.moving_time ?? null,
      distance_meters: detail.distance ?? null,
      elevation_gain_meters: detail.total_elevation_gain ?? null,
      calories_active: detail.calories ?? null,
      avg_heart_rate_bpm: detail.average_heartrate ? Math.round(detail.average_heartrate) : null,
      max_heart_rate_bpm: detail.max_heartrate ? Math.round(detail.max_heartrate) : null,
      avg_power_watts: detail.average_watts ? Math.round(detail.average_watts) : null,
      normalized_power_watts: detail.weighted_average_watts ? Math.round(detail.weighted_average_watts) : null,
      avg_cadence_rpm: detail.average_cadence ? Math.round(detail.average_cadence) : null,
      avg_pace_sec_per_km:
        detail.distance && detail.moving_time
          ? (detail.moving_time / detail.distance) * 1000
          : null,
      tss: null,
      has_gps_route: false, // updated after GPS route stored
      has_power_data: detail.average_watts != null,
      notes: null,
      is_manual: false,
    };
  }

  private async storeGpsRoute(
    activityId: string,
    userId: string,
    latlngPairs: [number, number][],
  ): Promise<void> {
    const pointCount = latlngPairs.length;

    if (pointCount > 10_000) {
      // For large routes store reference only (actual storage handled separately)
      await this.gpsRepo.save(
        this.gpsRepo.create({
          activity_id: activityId,
          user_id: userId,
          geometry: null,
          point_count: pointCount,
          bounding_box: null,
        }),
      );
      return;
    }

    // Build WKT LINESTRING from latlng pairs (lat, lng → lng, lat for PostGIS)
    const coords = latlngPairs.map(([lat, lng]) => `${lng} ${lat}`).join(',');
    const wkt = `LINESTRING(${coords})`;

    await this.gpsRepo.save(
      this.gpsRepo.create({
        activity_id: activityId,
        user_id: userId,
        geometry: wkt,
        point_count: pointCount,
        bounding_box: null,
      }),
    );
  }
}
