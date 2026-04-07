import { Injectable } from '@nestjs/common';
import { Activity } from '@fitnessplatform/types';

const TWO_MINUTES_MS = 2 * 60 * 1000;
const DURATION_TOLERANCE = 0.05; // 5%

const METRIC_FIELDS: (keyof Activity)[] = [
  'distance_meters',
  'elevation_gain_meters',
  'calories_active',
  'avg_heart_rate_bpm',
  'max_heart_rate_bpm',
  'avg_power_watts',
  'normalized_power_watts',
  'avg_cadence_rpm',
  'avg_pace_sec_per_km',
  'tss',
  'moving_time_seconds',
];

@Injectable()
export class ActivityDedupService {
  /**
   * Returns true if two activities are duplicates:
   * - Same user
   * - Same activity type
   * - |startedAt diff| ≤ 2 minutes
   * - |duration diff| / max(durationA, durationB) ≤ 5%
   */
  isDuplicate(a: Activity, b: Activity): boolean {
    if (a.user_id !== b.user_id) return false;
    if (a.type !== b.type) return false;

    const startDiffMs = Math.abs(
      new Date(a.started_at).getTime() - new Date(b.started_at).getTime(),
    );
    if (startDiffMs > TWO_MINUTES_MS) return false;

    const maxDuration = Math.max(a.duration_seconds, b.duration_seconds);
    if (maxDuration === 0) return true; // both zero — treat as duplicate
    const durationDiff = Math.abs(a.duration_seconds - b.duration_seconds);
    if (durationDiff / maxDuration > DURATION_TOLERANCE) return false;

    return true;
  }

  /**
   * Returns the activity with more non-null metric fields.
   * Ties resolve to the first argument.
   */
  selectRicher(a: Activity, b: Activity): Activity {
    const countNonNull = (act: Activity): number =>
      METRIC_FIELDS.filter((f) => act[f] !== null && act[f] !== undefined).length;

    return countNonNull(b) > countNonNull(a) ? b : a;
  }

  /**
   * De-duplicates a list of activities for the same user.
   * Returns canonical records — one per unique workout.
   *
   * O(n²) — acceptable for typical batch sizes (< 500 activities per sync).
   */
  deduplicateList(activities: Activity[]): Activity[] {
    if (activities.length <= 1) return [...activities];

    const canonical: Activity[] = [];
    const merged = new Set<number>();

    for (let i = 0; i < activities.length; i++) {
      if (merged.has(i)) continue;

      let richest = activities[i]!;

      for (let j = i + 1; j < activities.length; j++) {
        if (merged.has(j)) continue;
        if (this.isDuplicate(richest, activities[j]!)) {
          richest = this.selectRicher(richest, activities[j]!);
          merged.add(j);
        }
      }

      canonical.push(richest);
    }

    return canonical;
  }
}
