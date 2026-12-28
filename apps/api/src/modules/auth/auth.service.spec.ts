import { ConflictException, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import type { EnvConfig } from '../../config/env.validation';
import { ProfilesService } from '../profiles/profiles.service';
import { AuthProvider, type User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';
import { RefreshToken } from './entities/refresh-token.entity';

describe('AuthService', () => {
  let service: AuthService;
  let usersService: jest.Mocked<UsersService>;
  let profilesService: jest.Mocked<ProfilesService>;
  let jwtService: jest.Mocked<JwtService>;
  let refreshRepo: {
    create: jest.Mock;
    save: jest.Mock;
    findOne: jest.Mock;
    update: jest.Mock;
  };

  const mockUser: User = {
    id: '11111111-1111-4111-8111-111111111111',
    email: 'priya@example.com',
    passwordHash: null,
    fullName: 'Priya Sharma',
    avatarUrl: null,
    authProvider: AuthProvider.LOCAL,
    googleSub: null,
    emailVerified: false,
    isActive: true,
    createdAt: new Date('2026-12-28T00:00:00.000Z'),
    updatedAt: new Date('2026-12-28T00:00:00.000Z'),
  };

  beforeEach(async () => {
    refreshRepo = {
      create: jest.fn((value) => ({ id: 'rt-1', ...value }) as RefreshToken),
      save: jest.fn(async (entity) => entity as RefreshToken),
      findOne: jest.fn(),
      update: jest.fn(),
    };

    const configValues: Partial<EnvConfig> = {
      JWT_ACCESS_SECRET: 'test-access-secret-value-at-least-32-chars',
      JWT_REFRESH_SECRET: 'test-refresh-secret-value-at-least-32-chars',
      JWT_ACCESS_EXPIRES_IN: '15m',
      JWT_REFRESH_EXPIRES_IN: '7d',
      COOKIE_SECURE: false,
      GOOGLE_CLIENT_ID: undefined,
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UsersService,
          useValue: {
            findById: jest.fn(),
            findByEmail: jest.fn(),
            findByEmailWithSecrets: jest.fn(),
            findByGoogleSub: jest.fn(),
            createLocalUser: jest.fn(),
            createGoogleUser: jest.fn(),
            linkGoogleAccount: jest.fn(),
          },
        },
        {
          provide: ProfilesService,
          useValue: { ensureProfileForUser: jest.fn() },
        },
        {
          provide: JwtService,
          useValue: {
            signAsync: jest.fn(async (payload: { type: string }) =>
              payload.type === 'access' ? 'access.jwt.token' : 'refresh.jwt.token',
            ),
            verifyAsync: jest.fn(),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: keyof EnvConfig) => configValues[key]),
          },
        },
        {
          provide: getRepositoryToken(RefreshToken),
          useValue: refreshRepo,
        },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
    usersService = moduleRef.get(UsersService);
    profilesService = moduleRef.get(ProfilesService);
    jwtService = moduleRef.get(JwtService);
  });

  it('registers a new user, ensures a profile, and returns token pair', async () => {
    usersService.findByEmail.mockResolvedValue(null);
    usersService.createLocalUser.mockResolvedValue(mockUser);

    const result = await service.register(
      {
        fullName: 'Priya Sharma',
        email: 'priya@example.com',
        password: 'StrongPassword!1',
      },
      { userAgent: 'jest', ipAddress: '127.0.0.1' },
    );

    expect(usersService.createLocalUser).toHaveBeenCalledTimes(1);
    expect(profilesService.ensureProfileForUser).toHaveBeenCalledWith(mockUser.id);
    expect(refreshRepo.save).toHaveBeenCalledTimes(1);
    expect(result.accessToken).toBe('access.jwt.token');
    expect(result.refreshToken).toBe('refresh.jwt.token');
    expect(result.user.email).toBe('priya@example.com');
  });

  it('rejects duplicate email registration with ConflictException', async () => {
    usersService.findByEmail.mockResolvedValue(mockUser);

    await expect(
      service.register(
        {
          fullName: 'Priya Sharma',
          email: 'priya@example.com',
          password: 'StrongPassword!1',
        },
        {},
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('verifies password on login and rejects invalid password', async () => {
    const hash = await bcrypt.hash('CorrectHorse!1', 4);
    usersService.findByEmailWithSecrets.mockResolvedValue({ ...mockUser, passwordHash: hash });

    const ok = await service.login(
      { email: 'priya@example.com', password: 'CorrectHorse!1' },
      {},
    );
    expect(ok.user.id).toBe(mockUser.id);

    await expect(
      service.login({ email: 'priya@example.com', password: 'WrongPassword' }, {}),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('returns ServiceUnavailableException when Google OAuth is not configured', async () => {
    await expect(service.loginWithGoogle('dummy-google-token-value', {})).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it('revokes all sessions if a revoked refresh token is reused', async () => {
    jwtService.verifyAsync.mockResolvedValue({
      sub: mockUser.id,
      jti: 'jti-1',
      type: 'refresh',
    });
    (refreshRepo.findOne as jest.Mock).mockResolvedValue({
      id: 'rt-old',
      userId: mockUser.id,
      tokenHash: 'hash',
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: new Date(Date.now() - 10_000),
    });

    await expect(service.refresh('reused-refresh-token', {})).rejects.toThrow(
      UnauthorizedException,
    );
    expect(refreshRepo.update).toHaveBeenCalledTimes(1);
  });
});
