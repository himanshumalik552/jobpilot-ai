import {
  ConflictException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { createHash, randomUUID } from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import { IsNull, type Repository } from 'typeorm';
import type { EnvConfig } from '../../config/env.validation';
import { ProfilesService } from '../profiles/profiles.service';
import type { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import type { AuthResponseDto, AuthUserDto } from './dto/auth-response.dto';
import type { LoginDto } from './dto/login.dto';
import type { RegisterDto } from './dto/register.dto';
import { RefreshToken } from './entities/refresh-token.entity';

const BCRYPT_ROUNDS = 12;
export const REFRESH_COOKIE_NAME = 'jobpilot_refresh';

interface RequestMeta {
  userAgent?: string | null;
  ipAddress?: string | null;
}

interface RefreshTokenPayload {
  sub: string;
  jti: string;
  type: 'refresh';
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly googleClient: OAuth2Client | null;

  constructor(
    private readonly usersService: UsersService,
    private readonly profilesService: ProfilesService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService<EnvConfig, true>,
    @InjectRepository(RefreshToken)
    private readonly refreshTokensRepository: Repository<RefreshToken>,
  ) {
    const googleClientId = this.config.get('GOOGLE_CLIENT_ID', { infer: true });
    this.googleClient = googleClientId ? new OAuth2Client(googleClientId) : null;
  }

  async register(dto: RegisterDto, meta: RequestMeta): Promise<AuthResponseDto> {
    const existing = await this.usersService.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const user = await this.usersService.createLocalUser({
      email: dto.email,
      passwordHash,
      fullName: dto.fullName,
    });
    await this.profilesService.ensureProfileForUser(user.id);

    return this.issueTokens(user, meta);
  }

  async login(dto: LoginDto, meta: RequestMeta): Promise<AuthResponseDto> {
    const user = await this.usersService.findByEmailWithSecrets(dto.email);
    if (!user || !user.passwordHash || !user.isActive) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    await this.profilesService.ensureProfileForUser(user.id);
    return this.issueTokens(user, meta);
  }

  async loginWithGoogle(idToken: string, meta: RequestMeta): Promise<AuthResponseDto> {
    const googleClientId = this.config.get('GOOGLE_CLIENT_ID', { infer: true });
    if (!googleClientId || !this.googleClient) {
      throw new ServiceUnavailableException(
        'Google sign-in is not configured on this server yet (missing GOOGLE_CLIENT_ID).',
      );
    }

    let payload;
    try {
      const ticket = await this.googleClient.verifyIdToken({
        idToken,
        audience: googleClientId,
      });
      payload = ticket.getPayload();
    } catch {
      throw new UnauthorizedException('Invalid Google ID token');
    }

    if (!payload?.sub || !payload.email || !payload.email_verified) {
      throw new UnauthorizedException('Google account email could not be verified');
    }

    let user = await this.usersService.findByGoogleSub(payload.sub);
    if (!user) {
      const byEmail = await this.usersService.findByEmailWithSecrets(payload.email);
      if (byEmail) {
        user = await this.usersService.linkGoogleAccount(byEmail, payload.sub, payload.picture);
      } else {
        user = await this.usersService.createGoogleUser({
          email: payload.email,
          fullName: payload.name ?? payload.email.split('@')[0],
          googleSub: payload.sub,
          avatarUrl: payload.picture ?? null,
          emailVerified: true,
        });
      }
    }

    if (!user.isActive) {
      throw new UnauthorizedException('Account is disabled');
    }

    await this.profilesService.ensureProfileForUser(user.id);
    return this.issueTokens(user, meta);
  }

  async refresh(rawToken: string | undefined, meta: RequestMeta): Promise<AuthResponseDto> {
    if (!rawToken) {
      throw new UnauthorizedException('Missing refresh token');
    }

    let decoded: RefreshTokenPayload;
    try {
      decoded = await this.jwtService.verifyAsync<RefreshTokenPayload>(rawToken, {
        secret: this.config.get('JWT_REFRESH_SECRET', { infer: true }),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    if (decoded.type !== 'refresh' || !decoded.sub) {
      throw new UnauthorizedException('Invalid refresh token payload');
    }

    const tokenHash = this.hashToken(rawToken);
    const stored = await this.refreshTokensRepository.findOne({ where: { tokenHash } });
    if (!stored) {
      throw new UnauthorizedException('Refresh session not found');
    }

    if (stored.revokedAt) {
      // Reuse of a rotated/revoked token invalidates all active sessions for safety.
      this.logger.warn(`Refresh token reuse detected for user ${stored.userId}`);
      await this.revokeAllForUser(stored.userId);
      throw new UnauthorizedException('Session revoked for security; please sign in again');
    }

    if (stored.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException('Refresh token has expired');
    }

    const user = await this.usersService.findById(decoded.sub);
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Account is unavailable');
    }

    const issued = await this.issueTokens(user, meta);
    const newHash = this.hashToken(issued.refreshToken);
    const replacement = await this.refreshTokensRepository.findOne({
      where: { tokenHash: newHash },
    });

    stored.revokedAt = new Date();
    stored.replacedByTokenId = replacement?.id ?? null;
    await this.refreshTokensRepository.save(stored);

    return issued;
  }

  async logout(rawToken: string | undefined): Promise<void> {
    if (!rawToken) return;
    const tokenHash = this.hashToken(rawToken);
    const stored = await this.refreshTokensRepository.findOne({ where: { tokenHash } });
    if (stored && !stored.revokedAt) {
      stored.revokedAt = new Date();
      await this.refreshTokensRepository.save(stored);
    }
  }

  async getMe(userId: string): Promise<AuthUserDto> {
    const user = await this.usersService.findById(userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Account is unavailable');
    }
    return this.toUserDto(user);
  }

  getPublicConfig(): { googleClientId: string | null } {
    return {
      googleClientId: this.config.get('GOOGLE_CLIENT_ID', { infer: true }) ?? null,
    };
  }

  getRefreshCookieOptions() {
    const secure = this.config.get('COOKIE_SECURE', { infer: true });
    const maxAgeMs = this.parseDurationMs(
      this.config.get('JWT_REFRESH_EXPIRES_IN', { infer: true }),
      7 * 24 * 60 * 60 * 1000,
    );
    return {
      httpOnly: true,
      sameSite: 'lax' as const,
      secure,
      path: '/api/auth',
      maxAge: maxAgeMs,
    };
  }

  private async issueTokens(user: User, meta: RequestMeta): Promise<AuthResponseDto> {
    const accessExpiresIn = this.config.get('JWT_ACCESS_EXPIRES_IN', { infer: true });
    const refreshExpiresIn = this.config.get('JWT_REFRESH_EXPIRES_IN', { infer: true });

    const accessToken = await this.jwtService.signAsync(
      { sub: user.id, email: user.email, type: 'access' },
      {
        secret: this.config.get('JWT_ACCESS_SECRET', { infer: true }),
        expiresIn: accessExpiresIn as any,
      },
    );

    const refreshToken = await this.jwtService.signAsync(
      { sub: user.id, jti: randomUUID(), type: 'refresh' },
      {
        secret: this.config.get('JWT_REFRESH_SECRET', { infer: true }),
        expiresIn: refreshExpiresIn as any,
      },
    );

    const expiresAt = new Date(
      Date.now() + this.parseDurationMs(refreshExpiresIn, 7 * 24 * 60 * 60 * 1000),
    );
    const tokenEntity = this.refreshTokensRepository.create({
      userId: user.id,
      tokenHash: this.hashToken(refreshToken),
      userAgent: meta.userAgent?.slice(0, 512) ?? null,
      ipAddress: meta.ipAddress?.slice(0, 64) ?? null,
      expiresAt,
    });
    await this.refreshTokensRepository.save(tokenEntity);

    return {
      accessToken,
      refreshToken,
      user: this.toUserDto(user),
    };
  }

  private async revokeAllForUser(userId: string): Promise<void> {
    await this.refreshTokensRepository.update(
      { userId, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private toUserDto(user: User): AuthUserDto {
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      avatarUrl: user.avatarUrl,
      authProvider: user.authProvider,
      emailVerified: user.emailVerified,
      createdAt: user.createdAt.toISOString(),
    };
  }

  private parseDurationMs(value: string, fallbackMs: number): number {
    const match = /^(\d+)([smhd])$/.exec(value.trim());
    if (!match) return fallbackMs;
    const amount = Number(match[1]);
    const unit = match[2];
    const multipliers: Record<string, number> = {
      s: 1000,
      m: 60 * 1000,
      h: 60 * 60 * 1000,
      d: 24 * 60 * 60 * 1000,
    };
    return amount * (multipliers[unit] ?? 1000);
  }
}
