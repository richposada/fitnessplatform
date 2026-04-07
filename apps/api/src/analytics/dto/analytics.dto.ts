import { IsIn, IsISO8601, IsOptional, IsString, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

export const VALID_CATEGORIES = [
  'step_count',
  'heart_rate',
  'resting_heart_rate',
  'active_calories',
  'sleep_duration',
  'sleep_deep_minutes',
  'sleep_light_minutes',
  'sleep_rem_minutes',
  'hrv',
  'oxygen_saturation',
  'weight',
  'body_fat',
] as const;

export type MetricCategory = (typeof VALID_CATEGORIES)[number];

export const VALID_PERIODS = ['7d', '30d', '90d', '365d'] as const;
export type TrendPeriod = (typeof VALID_PERIODS)[number];

export const VALID_AGGREGATIONS = ['raw', 'daily', 'weekly'] as const;
export type AggregationLevel = (typeof VALID_AGGREGATIONS)[number];

export class GetTrendsDto {
  @IsString()
  @IsIn(VALID_CATEGORIES)
  category!: MetricCategory;

  @IsString()
  @IsIn(VALID_PERIODS)
  period!: TrendPeriod;
}

export class GetPmcDto {
  @IsOptional()
  @Type(() => Number)
  @Min(1)
  @Max(365)
  days?: number;
}

export class GetMetricsRangeDto {
  @IsISO8601()
  from!: string;

  @IsISO8601()
  to!: string;

  @IsOptional()
  @IsString()
  @IsIn(VALID_AGGREGATIONS)
  aggregation?: AggregationLevel;
}
