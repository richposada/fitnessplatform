import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { Decoder, Stream } from '@garmin/fit-javascript-sdk';
import { createHash } from 'crypto';
import { Activity, HealthMetric } from '@fitnessplatform/types';

export interface GpsPoint {
  lat: number;
  lng: number;
  altitude?: number;
  timestamp?: string;
}

export interface FitParseResult {
  activity: Omit<Activity, 'id' | 'created_at'>;
  gpsPoints: GpsPoint[] | null;
  healthMetrics: Omit<HealthMetric, 'source_id'>[];
}

const SPORT_TO_TYPE: Record<number, Activity['type']> = {
  1: 'run',
  2: 'ride',
  5: 'swim',
  11: 'walk',
  17: 'hike',
  20: 'strength',
  0: 'other',
};

/** Garmin semicircle to degrees conversion */
const SEMICIRCLE_FACTOR = 180 / Math.pow(2, 31);

@Injectable()
export class FitParserService {
  private readonly logger = new Logger(FitParserService.name);

  isFitFile(buffer: Buffer): boolean {
    try {
      const stream = Stream.fromBuffer(buffer);
      const decoder = new Decoder(stream);
      return decoder.isFIT() && decoder.checkIntegrity();
    } catch {
      return false;
    }
  }

  async parseBuffer(
    buffer: Buffer,
    userId: string,
    sourceId: string,
  ): Promise<FitParseResult> {
    if (!this.isFitFile(buffer)) {
      throw new BadRequestException('Invalid FIT file');
    }

    const stream = Stream.fromBuffer(buffer);
    const decoder = new Decoder(stream);
    const { messages } = decoder.read();

    const [session] = messages.sessionMesgs ?? [];
    if (!session) {
      throw new BadRequestException('FIT file contains no session data');
    }

    const type: Activity['type'] = SPORT_TO_TYPE[session.sport as number] ?? 'other';
    const startedAt: Date = session.startTime as Date;
    const endedAt: Date = session.timestamp as Date;
    const durationSec = Math.round((session.totalElapsedTime as number) ?? 0);
    const movingTimeSec = session.totalTimerTime ? Math.round(session.totalTimerTime as number) : null;
    const distanceMeters: number | null = (session.totalDistance as number) ?? null;
    const elevationGain: number | null = (session.totalAscent as number) ?? null;
    const calories: number | null = (session.totalCalories as number) ?? null;
    const avgHr: number | null = (session.avgHeartRate as number) ?? null;
    const maxHr: number | null = (session.maxHeartRate as number) ?? null;
    const avgCadence: number | null = (session.avgCadence as number) ?? null;
    const avgSpeed: number | null = (session.enhancedAvgSpeed as number) ?? (session.avgSpeed as number) ?? null;
    const avgPace: number | null = avgSpeed && avgSpeed > 0 ? 1000 / avgSpeed : null;

    // External ID: deterministic hash of user+source+startTime
    const external_id = createHash('sha256')
      .update(`${userId}:${sourceId}:${startedAt.toISOString()}`)
      .digest('hex')
      .slice(0, 32);

    // GPS points
    const records: Record<string, unknown>[] = messages.recordMesgs ?? [];
    const gpsPoints: GpsPoint[] = [];
    const healthMetrics: Omit<HealthMetric, 'source_id'>[] = [];
    let hasPowerData = false;

    for (const record of records) {
      const lat = record.positionLat != null
        ? (record.positionLat as number) * SEMICIRCLE_FACTOR
        : null;
      const lng = record.positionLong != null
        ? (record.positionLong as number) * SEMICIRCLE_FACTOR
        : null;
      const ts: Date | null = (record.timestamp as Date | null) ?? null;

      if (lat !== null && lng !== null) {
        gpsPoints.push({
          lat,
          lng,
          altitude: record.altitude as number | undefined,
          timestamp: ts?.toISOString(),
        });
      }

      if (record.heartRate != null && ts) {
        healthMetrics.push({
          time: ts.toISOString(),
          user_id: userId,
          category: 'heart_rate',
          value: record.heartRate as number,
          unit: 'bpm',
        });
      }

      if (record.power != null) {
        hasPowerData = true;
      }
    }

    const activity: Omit<Activity, 'id' | 'created_at'> = {
      user_id: userId,
      source_id: sourceId,
      external_id,
      type,
      name: `${type.charAt(0).toUpperCase()}${type.slice(1)} — ${startedAt.toLocaleDateString()}`,
      started_at: startedAt.toISOString(),
      ended_at: endedAt?.toISOString() ?? null,
      duration_seconds: durationSec,
      moving_time_seconds: movingTimeSec,
      distance_meters: distanceMeters,
      elevation_gain_meters: elevationGain,
      calories_active: calories,
      avg_heart_rate_bpm: avgHr,
      max_heart_rate_bpm: maxHr,
      avg_power_watts: null, // computed post-normalization
      normalized_power_watts: null,
      avg_cadence_rpm: avgCadence,
      avg_pace_sec_per_km: avgPace,
      tss: null,
      has_gps_route: gpsPoints.length > 0,
      has_power_data: hasPowerData,
      notes: null,
      is_manual: false,
    };

    return {
      activity,
      gpsPoints: gpsPoints.length > 0 ? gpsPoints : null,
      healthMetrics,
    };
  }
}
