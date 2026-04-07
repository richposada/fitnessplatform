import * as bcrypt from 'bcrypt';
import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserEntity } from '../users/entities/user.entity';
import { LoginDto, RefreshTokenDto, RegisterDto } from './dto/auth.dto';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse extends TokenPair {
  user: Omit<UserEntity, 'passwordHash' | 'refreshTokenHash' | 'mfaSecret'>;
}

@Injectable()
export class AuthService {
  private readonly SALT_ROUNDS = 12;
  private readonly REFRESH_SALT_ROUNDS = 10;

  constructor(
    @InjectRepository(UserEntity)
    private readonly usersRepo: Repository<UserEntity>,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResponse> {
    const existing = await this.usersRepo.findOne({ where: { email: dto.email } });
    if (existing) {
      throw new ConflictException('Email already registered');
    }

    const usernameTaken = await this.usersRepo.findOne({ where: { username: dto.username } });
    if (usernameTaken) {
      throw new ConflictException('Username already taken');
    }

    const passwordHash = await bcrypt.hash(dto.password, this.SALT_ROUNDS);

    const user = this.usersRepo.create({
      email: dto.email,
      displayName: dto.displayName,
      username: dto.username,
      passwordHash,
    });

    const saved = await this.usersRepo.save(user);
    const tokens = await this.issueTokens(saved);
    await this.storeRefreshTokenHash(saved.id, tokens.refreshToken);

    return { ...tokens, user: this.sanitize(saved) };
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const user = await this.usersRepo.findOne({
      where: { email: dto.email },
      select: [
        'id',
        'email',
        'displayName',
        'username',
        'bio',
        'avatarUrl',
        'privacy',
        'analyticsMode',
        'preferredUnits',
        'ftpWatts',
        'maxHrBpm',
        'restHrBpm',
        'mfaEnabled',
        'createdAt',
        'updatedAt',
        'passwordHash',
      ],
    });

    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const tokens = await this.issueTokens(user);
    await this.storeRefreshTokenHash(user.id, tokens.refreshToken);

    return { ...tokens, user: this.sanitize(user) };
  }

  async refresh(dto: RefreshTokenDto): Promise<TokenPair> {
    let payload: { sub: string };
    try {
      payload = this.jwtService.verify<{ sub: string }>(dto.refreshToken, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const user = await this.usersRepo.findOne({
      where: { id: payload.sub },
      select: ['id', 'email', 'refreshTokenHash'],
    });

    if (!user || !user.refreshTokenHash) {
      throw new UnauthorizedException('Session expired');
    }

    const isValid = await bcrypt.compare(dto.refreshToken, user.refreshTokenHash);
    if (!isValid) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const tokens = await this.issueTokens(user);
    await this.storeRefreshTokenHash(user.id, tokens.refreshToken);

    return tokens;
  }

  async logout(userId: string): Promise<void> {
    await this.usersRepo.update(userId, { refreshTokenHash: null });
  }

  private async issueTokens(user: Pick<UserEntity, 'id' | 'email'>): Promise<TokenPair> {
    const payload = { sub: user.id, email: user.email };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.config.getOrThrow<string>('JWT_SECRET'),
        expiresIn: this.config.get<string>('JWT_EXPIRES_IN', '15m'),
      }),
      this.jwtService.signAsync(payload, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
        expiresIn: this.config.get<string>('JWT_REFRESH_EXPIRES_IN', '7d'),
      }),
    ]);

    return { accessToken, refreshToken };
  }

  private async storeRefreshTokenHash(userId: string, refreshToken: string): Promise<void> {
    const hash = await bcrypt.hash(refreshToken, this.REFRESH_SALT_ROUNDS);
    await this.usersRepo.update(userId, { refreshTokenHash: hash });
  }

  private sanitize(
    user: UserEntity,
  ): Omit<UserEntity, 'passwordHash' | 'refreshTokenHash' | 'mfaSecret'> {
    const { passwordHash: _p, refreshTokenHash: _r, mfaSecret: _m, ...safe } = user as UserEntity & {
      passwordHash: string;
      refreshTokenHash: string | null;
      mfaSecret: string | null;
    };
    return safe;
  }
}
