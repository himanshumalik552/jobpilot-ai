import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class GoogleAuthDto {
  @ApiProperty({ description: 'Google OAuth2 ID token returned by Google Identity Services' })
  @IsString()
  @MinLength(20)
  idToken: string;
}
