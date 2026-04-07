import {
  Controller,
  Post,
  Get,
  Query,
  Req,
  Res,
  UseGuards,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Request, Response } from 'express';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { UserEntity } from '../../users/entities/user.entity';
import { ConnectedSourceEntity } from '../entities/connected-source.entity';
import { StravaTokenService } from './strava-token.service';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';

const STRAVA_AUTH_URL = 'https://www.strava.com/oauth/authorize';
const STRAVA_TOKEN_URL = 'https://www.strava.com/oauth/token';
const STRAVA_REQUIRED_SCOPE = 'read,activity:read_all';

interface StravaOAuthTokenResponse {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  athlete: { id: number };
  scope: string;
}

@ApiTags('sources')
@ApiBearerAuth()
@Controller('sources/strava')
export class StravaOAuthController {
  private readonly logger = new Logger(StravaOAuthController.name);

  constructor(
    private readonly config: ConfigService,
    @InjectRepository(ConnectedSourceEntity)
    private readonly sourceRepo: Repository<ConnectedSourceEntity>,
    private readonly tokenService: StravaTokenService,
  ) {}

  @Post('connect')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Initiate Strava OAuth flow — returns authorization URL' })
  initiateConnect(@CurrentUser() user: UserEntity): { auth_url: string } {
    const clientId = this.config.get<string>('STRAVA_CLIENT_ID');
    const redirectUri = this.config.get<string>('STRAVA_REDIRECT_URI');

    const params = new URLSearchParams({
      client_id: clientId!,
      redirect_uri: redirectUri!,
      response_type: 'code',
      approval_prompt: 'auto',
      scope: STRAVA_REQUIRED_SCOPE,
      state: user.id,
    });

    const auth_url = `${STRAVA_AUTH_URL}?${params.toString()}`;
    return { auth_url };
  }

  @Get('callback')
  @ApiOperation({ summary: 'Strava OAuth callback — exchanges code for tokens' })
  async handleCallback(
    @Query('code') code: string,
    @Query('state') userId: string,
    @Query('error') error: string,
    @Res() res: Response,
  ): Promise<void> {
    const webAppUrl = this.config.get<string>('WEB_APP_URL', 'http://localhost:3000');

    if (error || !code) {
      res.redirect(`${webAppUrl}/sources?error=strava_denied`);
      return;
    }

    if (!userId) {
      throw new BadRequestException('Missing state parameter');
    }

    const clientId = this.config.get<string>('STRAVA_CLIENT_ID');
    const clientSecret = this.config.get<string>('STRAVA_CLIENT_SECRET');

    const response = await fetch(STRAVA_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        grant_type: 'authorization_code',
      }),
    });

    if (!response.ok) {
      this.logger.error(`Strava OAuth token exchange failed: ${response.status}`);
      res.redirect(`${webAppUrl}/sources?error=strava_token_exchange_failed`);
      return;
    }

    const data = (await response.json()) as StravaOAuthTokenResponse;

    // Upsert source record
    let source = await this.sourceRepo.findOne({
      where: { user_id: userId, provider: 'strava' },
    });

    if (!source) {
      source = this.sourceRepo.create({
        user_id: userId,
        provider: 'strava',
        external_user_id: String(data.athlete.id),
        sync_status: 'idle',
        is_primary_activities: true,
        is_primary_metrics: false,
      });
      source = await this.sourceRepo.save(source);
    }

    await this.tokenService.storeTokens(source.id, {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: data.expires_at,
      external_user_id: String(data.athlete.id),
      scope: data.scope || STRAVA_REQUIRED_SCOPE,
    });

    res.redirect(`${webAppUrl}/sources?connected=strava`);
  }
}
