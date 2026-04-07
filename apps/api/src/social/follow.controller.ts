import {
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { FollowService } from './follow.service';

@ApiTags('Follow')
@UseGuards(JwtAuthGuard)
@Controller('follow')
export class FollowController {
  constructor(private readonly followService: FollowService) {}

  @Post(':userId')
  @ApiOperation({ summary: 'Follow a user' })
  follow(
    @CurrentUser('sub') requesterId: string,
    @Param('userId', ParseUUIDPipe) targetId: string,
  ) {
    return this.followService.follow(requesterId, targetId);
  }

  @Delete(':userId')
  @ApiOperation({ summary: 'Unfollow a user' })
  unfollow(
    @CurrentUser('sub') requesterId: string,
    @Param('userId', ParseUUIDPipe) targetId: string,
  ) {
    return this.followService.unfollow(requesterId, targetId);
  }

  @Post('requests/:followerId/accept')
  @ApiOperation({ summary: 'Accept a pending follow request' })
  acceptRequest(
    @CurrentUser('sub') userId: string,
    @Param('followerId', ParseUUIDPipe) followerId: string,
  ) {
    return this.followService.acceptRequest(followerId, userId);
  }

  @Get('requests')
  @ApiOperation({ summary: 'Get pending follow requests' })
  getPendingRequests(@CurrentUser('sub') userId: string) {
    return this.followService.getPendingRequests(userId);
  }

  @Get(':userId/followers')
  @ApiOperation({ summary: 'Get followers of a user' })
  getFollowers(@Param('userId', ParseUUIDPipe) userId: string) {
    return this.followService.getFollowers(userId);
  }

  @Get(':userId/following')
  @ApiOperation({ summary: 'Get users a user is following' })
  getFollowing(@Param('userId', ParseUUIDPipe) userId: string) {
    return this.followService.getFollowing(userId);
  }
}
