import { IsDateString, IsIn, IsOptional, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateSubscriptionDto {
  @ApiProperty({ description: 'ID of the training plan to subscribe to' })
  @IsUUID()
  plan_id: string;

  @ApiProperty({ description: 'Calendar start date for the plan (YYYY-MM-DD)' })
  @IsDateString()
  start_date: string;
}

export class UpdateLogStatusDto {
  @ApiProperty({ enum: ['completed', 'skipped', 'missed', 'rescheduled'] })
  @IsIn(['completed', 'skipped', 'missed', 'rescheduled'])
  status: 'completed' | 'skipped' | 'missed' | 'rescheduled';

  @ApiPropertyOptional()
  @IsOptional()
  notes?: string;
}

export class GetPlansQueryDto {
  @ApiPropertyOptional({ enum: ['run', 'cycle', 'swim', 'triathlon', 'strength', 'multi'] })
  @IsOptional()
  @IsIn(['run', 'cycle', 'swim', 'triathlon', 'strength', 'multi'])
  sport_type?: string;

  @ApiPropertyOptional({ enum: ['beginner', 'intermediate', 'advanced'] })
  @IsOptional()
  @IsIn(['beginner', 'intermediate', 'advanced'])
  fitness_level?: string;
}
