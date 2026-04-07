import { IsOptional, IsIn, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

const ACTIVITY_TYPES = ['run', 'ride', 'swim', 'walk', 'hike', 'strength', 'yoga', 'other'] as const;

export class ListActivitiesDto {
  @IsOptional()
  @IsIn(ACTIVITY_TYPES)
  type?: (typeof ACTIVITY_TYPES)[number];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}

export class UpdateActivityDto {
  @IsOptional()
  name?: string;

  @IsOptional()
  notes?: string;
}
