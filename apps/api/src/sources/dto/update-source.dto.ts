import { IsBoolean, IsOptional } from 'class-validator';

export class UpdateSourceDto {
  @IsOptional()
  @IsBoolean()
  is_primary_activities?: boolean;

  @IsOptional()
  @IsBoolean()
  is_primary_metrics?: boolean;
}
