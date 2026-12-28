import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsISO8601, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { ApplicationStatus } from '../entities/application.entity';

export class CreateApplicationDto {
  @ApiPropertyOptional({ format: 'uuid' }) @IsOptional() @IsUUID() jobId?: string;
  @ApiPropertyOptional({ format: 'uuid' }) @IsOptional() @IsUUID() resumeVersionId?: string;
  @ApiProperty() @IsString() @MaxLength(200) company: string;
  @ApiProperty() @IsString() @MaxLength(255) roleTitle: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(255) location?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(1024) applyUrl?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(80) source?: string;
  @ApiPropertyOptional({ enum: ApplicationStatus })
  @IsOptional()
  @IsEnum(ApplicationStatus)
  status?: ApplicationStatus;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;
  @ApiPropertyOptional() @IsOptional() @IsISO8601() followUpAt?: string | null;
}

export class UpdateApplicationDto {
  @ApiPropertyOptional({ enum: ApplicationStatus })
  @IsOptional()
  @IsEnum(ApplicationStatus)
  status?: ApplicationStatus;
  @ApiPropertyOptional({ format: 'uuid' }) @IsOptional() @IsUUID() resumeVersionId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;
  @ApiPropertyOptional() @IsOptional() @IsISO8601() followUpAt?: string | null;
}

export class ApplicationResponseDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiPropertyOptional({ format: 'uuid', nullable: true }) jobId: string | null;
  @ApiPropertyOptional({ format: 'uuid', nullable: true }) resumeVersionId: string | null;
  @ApiProperty() company: string;
  @ApiProperty() roleTitle: string;
  @ApiPropertyOptional({ nullable: true }) location: string | null;
  @ApiPropertyOptional({ nullable: true }) applyUrl: string | null;
  @ApiPropertyOptional({ nullable: true }) source: string | null;
  @ApiProperty({ enum: ApplicationStatus }) status: ApplicationStatus;
  @ApiProperty() notes: string;
  @ApiPropertyOptional({ nullable: true }) followUpAt: string | null;
  @ApiPropertyOptional({ nullable: true }) appliedAt: string | null;
  @ApiProperty() createdAt: string;
  @ApiProperty() updatedAt: string;
}

export class ApplicationStatsDto {
  @ApiProperty() saved: number;
  @ApiProperty() applied: number;
  @ApiProperty() interview: number;
  @ApiProperty() offer: number;
  @ApiProperty() rejected: number;
  @ApiProperty() total: number;
}

export class PrepareAssistedApplyDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() jobId: string;
  @ApiPropertyOptional({ format: 'uuid' }) @IsOptional() @IsUUID() resumeVersionId?: string;
}

export class PrefilledAnswerDto {
  @ApiProperty() question: string;
  @ApiProperty() answer: string;
}

export class AssistedApplyReviewDto {
  @ApiProperty({ format: 'uuid' }) jobId: string;
  @ApiProperty() company: string;
  @ApiProperty() roleTitle: string;
  @ApiProperty() source: string;
  @ApiProperty() applyUrl: string;
  @ApiProperty() supportsAssistedApply: boolean;
  @ApiProperty() requiresUserConfirmation: boolean;
  @ApiProperty() fullName: string;
  @ApiProperty() email: string;
  @ApiProperty() phone: string;
  @ApiProperty() location: string;
  @ApiProperty() summary: string;
  @ApiPropertyOptional({ format: 'uuid', nullable: true }) resumeVersionId: string | null;
  @ApiPropertyOptional({ nullable: true }) resumeVersionLabel: string | null;
  @ApiPropertyOptional({ nullable: true }) coverLetter: string | null;
  @ApiProperty({ type: [PrefilledAnswerDto] }) answers: PrefilledAnswerDto[];
  @ApiProperty() notice: string;
}

export class ConfirmAssistedApplyDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() jobId: string;
  @ApiPropertyOptional({ format: 'uuid' }) @IsOptional() @IsUUID() resumeVersionId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;
  @ApiProperty({ description: 'Must be explicitly true to record submission' })
  @IsBoolean()
  confirmed: boolean;
}
