import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class JobPreferencesDto {
  @ApiPropertyOptional({ type: [String], example: ['Full Stack Engineer', 'Backend Engineer'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  targetRoles?: string[];

  @ApiPropertyOptional({ type: [String], example: ['Bengaluru', 'Remote'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  locations?: string[];

  @ApiPropertyOptional({ type: [String], enum: ['remote', 'hybrid', 'onsite'] })
  @IsOptional()
  @IsArray()
  @IsIn(['remote', 'hybrid', 'onsite'], { each: true })
  workModes?: Array<'remote' | 'hybrid' | 'onsite'>;

  @ApiPropertyOptional({ example: 1800000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  minSalary?: number | null;

  @ApiPropertyOptional({ example: 3200000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  maxSalary?: number | null;

  @ApiPropertyOptional({ example: 'INR' })
  @IsOptional()
  @IsString()
  @MaxLength(12)
  currency?: string;

  @ApiPropertyOptional({ example: 30 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(365)
  noticePeriodDays?: number | null;

  @ApiPropertyOptional({ example: 'mid' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  experienceLevel?: string | null;
}

export class UpdateProfileDto {
  @ApiPropertyOptional({ example: 'Senior Full-Stack Engineer (React, NestJS, Postgres)' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  headline?: string | null;

  @ApiPropertyOptional({ example: '+91-9876543210' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string | null;

  @ApiPropertyOptional({ example: 'Bengaluru, India' })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  location?: string | null;

  @ApiPropertyOptional({ example: 'Full-stack engineer focused on reliable APIs and clean UX.' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  summary?: string | null;

  @ApiPropertyOptional({
    example: 'professional',
    enum: ['professional', 'concise', 'warm', 'confident'],
  })
  @IsOptional()
  @IsIn(['professional', 'concise', 'warm', 'confident'])
  writingTone?: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  digestEnabled?: boolean;

  @ApiPropertyOptional({ type: JobPreferencesDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => JobPreferencesDto)
  preferences?: JobPreferencesDto;
}

export class ProfileResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  userId: string;

  @ApiPropertyOptional({ nullable: true })
  headline: string | null;

  @ApiPropertyOptional({ nullable: true })
  phone: string | null;

  @ApiPropertyOptional({ nullable: true })
  location: string | null;

  @ApiPropertyOptional({ nullable: true })
  summary: string | null;

  @ApiProperty({ example: 'professional' })
  writingTone: string;

  @ApiProperty({ example: true })
  digestEnabled: boolean;

  @ApiProperty({ type: JobPreferencesDto })
  preferences: JobPreferencesDto;

  @ApiProperty()
  updatedAt: string;
}
