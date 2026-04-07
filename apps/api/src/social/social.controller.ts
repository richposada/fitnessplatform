import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { SocialService } from './social.service';

export class CreatePostDto {
  @IsOptional()
  @IsString()
  activity_id?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  caption?: string;

  @IsOptional()
  is_public?: boolean;
}

export class AddReactionDto {
  @IsString()
  @MaxLength(64)
  emoji_code: string;
}

export class AddCommentDto {
  @IsString()
  @MaxLength(2000)
  content: string;
}

@ApiTags('Social')
@UseGuards(JwtAuthGuard)
@Controller('social')
export class SocialController {
  constructor(private readonly socialService: SocialService) {}

  @Get('feed')
  @ApiOperation({ summary: 'Get social feed' })
  @ApiQuery({ name: 'cursor', required: false })
  @ApiQuery({ name: 'limit', required: false })
  getFeed(
    @CurrentUser('sub') userId: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    return this.socialService.getFeed(userId, cursor, limit ? parseInt(limit, 10) : 20);
  }

  @Post('posts')
  @ApiOperation({ summary: 'Create a post' })
  createPost(
    @CurrentUser('sub') userId: string,
    @Body() dto: CreatePostDto,
  ) {
    return this.socialService.createPost(userId, {
      activity_id: dto.activity_id,
      content: dto.caption,
      is_public: dto.is_public,
    });
  }

  @Post('posts/:id/reactions')
  @ApiOperation({ summary: 'React to a post' })
  addReaction(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) postId: string,
    @Body() dto: AddReactionDto,
  ) {
    return this.socialService.addReaction(postId, userId, dto.emoji_code);
  }

  @Post('posts/:id/comments')
  @ApiOperation({ summary: 'Comment on a post' })
  addComment(
    @CurrentUser('sub') userId: string,
    @Param('id', ParseUUIDPipe) postId: string,
    @Body() dto: AddCommentDto,
  ) {
    return this.socialService.addComment(postId, userId, dto.content);
  }

  @Get('leaderboard')
  @ApiOperation({ summary: 'Get activity leaderboard' })
  @ApiQuery({ name: 'metric', required: false })
  @ApiQuery({ name: 'period', required: false })
  getLeaderboard(
    @Query('metric') metric = 'duration',
    @Query('period') period = 'week',
  ) {
    return this.socialService.getLeaderboard(metric, period);
  }
}
