import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AuthProvider } from '../../users/entities/user.entity';

export class AuthUserDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'priya@example.com' })
  email: string;

  @ApiProperty({ example: 'Priya Sharma' })
  fullName: string;

  @ApiPropertyOptional({ example: 'https://lh3.googleusercontent.com/...' })
  avatarUrl: string | null;

  @ApiProperty({ enum: AuthProvider, example: AuthProvider.LOCAL })
  authProvider: AuthProvider;

  @ApiProperty({ example: false })
  emailVerified: boolean;

  @ApiProperty({ example: '2026-12-28T03:30:00.000Z' })
  createdAt: string;
}

export class AuthResponseDto {
  @ApiProperty({ description: 'Short-lived JWT access token' })
  accessToken: string;

  @ApiProperty({ description: 'Rotating refresh token (also set in HttpOnly cookie)' })
  refreshToken: string;

  @ApiProperty({ type: AuthUserDto })
  user: AuthUserDto;
}

export class MessageResponseDto {
  @ApiProperty({ example: 'Signed out successfully' })
  message: string;
}

export class AuthConfigResponseDto {
  @ApiPropertyOptional({
    nullable: true,
    description: 'Public Google OAuth2 Client ID (null when Google sign-in is disabled)',
  })
  googleClientId: string | null;
}
