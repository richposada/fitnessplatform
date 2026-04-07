import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  displayName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  bio?: string;

  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(30)
  username?: string;

  @IsOptional()
  @IsEnum(['public', 'private'])
  privacy?: 'public' | 'private';

  @IsOptional()
  @IsEnum(['beginner', 'advanced'])
  analyticsMode?: 'beginner' | 'advanced';

  @IsOptional()
  @IsEnum(['metric', 'imperial'])
  preferredUnits?: 'metric' | 'imperial';

  @IsOptional()
  @IsInt()
  @Min(1)
  ftpWatts?: number;

  @IsOptional()
  @IsInt()
  @Min(100)
  @Max(220)
  maxHrBpm?: number;

  @IsOptional()
  @IsInt()
  @Min(30)
  @Max(100)
  restHrBpm?: number;
}
