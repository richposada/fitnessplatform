import { Injectable, NotFoundException, UnauthorizedException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import Redlock from 'redlock';
import { createCipheriv, createDecipheriv, randomBytes, createHash } from 'crypto';
import { ConnectedSourceEntity } from '../entities/connected-source.entity';

const STRAVA_TOKEN_URL = 'https://www.strava.com/oauth/token';
const LOCK_TTL_MS = 10_000; // 10 seconds
const TOKEN_EXPIRY_BUFFER_SECONDS = 300; // refresh 5 min before actual expiry

interface StravaTokenResponse {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

interface StoreTokensInput {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  external_user_id: string;
  scope: string;
}

@Injectable()
export class StravaTokenService {
  private readonly logger = new Logger(StravaTokenService.name);
  private readonly redlock: Redlock;
  private readonly encryptionKey: Buffer;

  constructor(
    @InjectRepository(ConnectedSourceEntity)
    private readonly sourceRepo: Repository<ConnectedSourceEntity>,
    private readonly config: ConfigService,
  ) {
    // Derive a 32-byte key from the config secret
    const secret = this.config.get<string>('ENCRYPTION_KEY', '');
    this.encryptionKey = Buffer.from(createHash('sha256').update(secret).digest('hex').slice(0, 32));

    // Redlock is initialized lazily via IoRedis in the module
    // For now, create a no-op instance; actual Redis client injected via DI in StravaModule
    this.redlock = null as unknown as Redlock;
  }

  /**
   * Set the Redlock instance. Called by StravaModule after Redis client is created.
   */
  setRedlock(redlock: Redlock): void {
    (this as { redlock: Redlock }).redlock = redlock;
  }

  async getValidAccessToken(userId: string, sourceId: string): Promise<string> {
    const source = await this.sourceRepo.findOne({ where: { id: sourceId, user_id: userId } });
    if (!source) {
      throw new NotFoundException(`Source ${sourceId} not found`);
    }

    const nowSecs = Math.floor(Date.now() / 1000);
    const expiry = source.token_expires_at ? Math.floor(source.token_expires_at.getTime() / 1000) : 0;
    const isExpired = expiry - nowSecs < TOKEN_EXPIRY_BUFFER_SECONDS;

    if (!isExpired) {
      return this.decrypt(source.access_token_encrypted!);
    }

    // Token needs refresh — use distributed lock to prevent concurrent refresh storms
    return this.refreshWithLock(source);
  }

  private async refreshWithLock(source: ConnectedSourceEntity): Promise<string> {
    const lockKey = `strava:token:refresh:${source.id}`;

    // If redlock is not available (unit tests or missing Redis), refresh without lock
    if (!this.redlock) {
      return this.performRefresh(source);
    }

    const lock = await this.redlock.acquire([lockKey], LOCK_TTL_MS);
    try {
      // Re-read after acquiring lock — another process may have refreshed already
      const fresh = await this.sourceRepo.findOne({ where: { id: source.id } });
      if (!fresh) throw new NotFoundException(`Source ${source.id} not found`);

      const nowSecs = Math.floor(Date.now() / 1000);
      const expiry = fresh.token_expires_at ? Math.floor(fresh.token_expires_at.getTime() / 1000) : 0;
      if (expiry - nowSecs >= TOKEN_EXPIRY_BUFFER_SECONDS) {
        // Another process already refreshed
        return this.decrypt(fresh.access_token_encrypted!);
      }

      return this.performRefresh(fresh);
    } finally {
      await lock.release();
    }
  }

  private async performRefresh(source: ConnectedSourceEntity): Promise<string> {
    const clientId = this.config.get<string>('STRAVA_CLIENT_ID');
    const clientSecret = this.config.get<string>('STRAVA_CLIENT_SECRET');

    const response = await fetch(STRAVA_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: this.decrypt(source.refresh_token_encrypted!),
        grant_type: 'refresh_token',
      }),
    });

    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      this.logger.error(`Strava token refresh failed: ${response.status}`, body);
      throw new UnauthorizedException('Strava token refresh failed');
    }

    const data = (await response.json()) as StravaTokenResponse;

    // Atomically store new tokens
    source.access_token_encrypted = this.encrypt(data.access_token);
    source.refresh_token_encrypted = this.encrypt(data.refresh_token);
    source.token_expires_at = new Date(data.expires_at * 1000);
    source.sync_status = 'idle';
    await this.sourceRepo.save(source);

    return data.access_token;
  }

  async storeTokens(sourceId: string, input: StoreTokensInput): Promise<void> {
    await this.sourceRepo.save({
      id: sourceId,
      access_token_encrypted: this.encrypt(input.access_token),
      refresh_token_encrypted: this.encrypt(input.refresh_token),
      token_expires_at: new Date(input.expires_at * 1000),
      external_user_id: input.external_user_id,
      scope: input.scope,
      sync_status: 'idle' as const,
    });
  }

  async revokeTokens(sourceId: string): Promise<void> {
    await this.sourceRepo.save({
      id: sourceId,
      access_token_encrypted: null,
      refresh_token_encrypted: null,
      token_expires_at: null,
      sync_status: 'awaiting_auth' as const,
    });
  }

  private encrypt(plaintext: string): string {
    const iv = randomBytes(16);
    const cipher = createCipheriv('aes-256-cbc', this.encryptionKey, iv);
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    return `${iv.toString('hex')}:${encrypted.toString('hex')}`;
  }

  private decrypt(ciphertext: string): string {
    const [ivHex, encryptedHex] = ciphertext.split(':');
    if (!ivHex || !encryptedHex) {
      throw new Error('Invalid ciphertext format');
    }
    const iv = Buffer.from(ivHex, 'hex');
    const encrypted = Buffer.from(encryptedHex, 'hex');
    const decipher = createDecipheriv('aes-256-cbc', this.encryptionKey, iv);
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
  }
}
