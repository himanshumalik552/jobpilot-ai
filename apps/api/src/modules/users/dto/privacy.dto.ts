import { ApiProperty } from '@nestjs/swagger';
import { IsEmail } from 'class-validator';

export class DeleteAccountDto {
  @ApiProperty({ description: 'Must match the authenticated user email to confirm permanent deletion' })
  @IsEmail()
  confirmEmail: string;
}

export class DataExportResponseDto {
  @ApiProperty() exportedAt: string;
  @ApiProperty({ type: Object }) user: Record<string, unknown>;
  @ApiProperty({ type: Object, nullable: true }) profile: Record<string, unknown> | null;
  @ApiProperty({ type: [Object] }) resumes: Array<Record<string, unknown>>;
  @ApiProperty({ type: [Object] }) resumeVersions: Array<Record<string, unknown>>;
  @ApiProperty({ type: [Object] }) applications: Array<Record<string, unknown>>;
  @ApiProperty({ type: [Object] }) followedCompanies: Array<Record<string, unknown>>;
  @ApiProperty({ type: [Object] }) notifications: Array<Record<string, unknown>>;
}
