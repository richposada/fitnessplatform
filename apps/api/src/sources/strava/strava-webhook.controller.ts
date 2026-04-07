import {
  Controller,
  Post,
  Get,
  Body,
  Query,
  Headers,
  RawBodyRequest,
  Req,
  HttpCode,
  Logger,
  BadRequestException,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';
import { Request } from 'express';
import { ApiTags, ApiOperation } from '@nestjs/swagger';

interface StravaWebhookEvent {
  aspect_type: 'create' | 'update' | 'delete';
  event_time: number;
  object_id: number;       // activity ID
  object_type: 'activity' | 'athlete';
  owner_id: number;        // athlete's Strava ID
  subscription_id: number;
  updates?: Record<string, string>;
}

@ApiTags('sources')
@Controller('sources/strava')
export class StravaWebhookController {
  private readonly logger = new Logger(StravaWebhookController.name);

  constructor(
    @InjectQueue('activity-ingest') private readonly activityQueue: Queue,
    private readonly config: ConfigService,
  ) {}

  /**
   * Strava webhook validation challenge (GET)
   * Called by Strava during subscription creation to verify ownership.
   */
  @Get('webhook')
  @ApiOperation({ summary: 'Strava webhook validation challenge' })
  validateWebhook(
    @Query('hub.mode') mode: string,
    @Query('hub.verify_token') verifyToken: string,
    @Query('hub.challenge') challenge: string,
  ): { 'hub.challenge': string } {
    const expectedToken = this.config.get<string>('STRAVA_WEBHOOK_VERIFY_TOKEN');

    if (mode !== 'subscribe' || verifyToken !== expectedToken) {
      throw new BadRequestException('Invalid verification token');
    }

    return { 'hub.challenge': challenge };
  }

  /**
   * Strava webhook event receiver (POST)
   * Must acknowledge within 2 seconds — queue job then return 200 immediately.
   */
  @Post('webhook')
  @HttpCode(200)
  @ApiOperation({ summary: 'Receive Strava webhook events' })
  async receiveEvent(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-hub-signature') signature: string | undefined,
    @Body() event: StravaWebhookEvent,
  ): Promise<void> {
    // Validate HMAC signature to ensure request is from Strava
    const clientSecret = this.config.get<string>('STRAVA_CLIENT_SECRET', '');
    if (req.rawBody && signature) {
      const rawBody = req.rawBody;
      const expectedSig = `sha256=${createHmac('sha256', clientSecret).update(rawBody).digest('hex')}`;
      try {
        const sigBuffer = Buffer.from(signature);
        const expectedBuffer = Buffer.from(expectedSig);
        if (sigBuffer.length !== expectedBuffer.length || !timingSafeEqual(sigBuffer, expectedBuffer)) {
          this.logger.warn('Strava webhook HMAC validation failed');
          // Return 200 anyway to avoid Strava retries from a failed signature
          return;
        }
      } catch {
        this.logger.warn('Strava webhook HMAC comparison error');
        return;
      }
    }

    // Only process activity create/update events
    if (event.object_type !== 'activity' || event.aspect_type === 'delete') {
      this.logger.debug(`Ignoring Strava webhook event: ${event.object_type}/${event.aspect_type}`);
      return;
    }

    // Enqueue job immediately — give back 200 to Strava within 2s
    await this.activityQueue.add(
      'ingest-strava-activity',
      {
        stravaActivityId: event.object_id,
        stravaAthleteId: event.owner_id,
        eventTime: event.event_time,
      },
      {
        attempts: 5,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 500,
        removeOnFail: 100,
      },
    );

    this.logger.debug(`Queued Strava activity ingest: activityId=${event.object_id} athleteId=${event.owner_id}`);
  }
}
