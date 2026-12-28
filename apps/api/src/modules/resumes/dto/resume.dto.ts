import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { ResumeParseStatus } from '../entities/resume.entity';

export class ResumeContactDto {
  @ApiPropertyOptional() @IsOptional() @IsString() fullName?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() email?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() phone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() location?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() linkedinUrl?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() portfolioUrl?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() githubUrl?: string;
}

export class ResumeExperienceItemDto {
  @ApiProperty() @IsString() company: string;
  @ApiProperty() @IsString() title: string;
  @ApiPropertyOptional() @IsOptional() @IsString() location?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() startDate?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() endDate?: string;
  @ApiProperty({ type: [String] }) @IsArray() @IsString({ each: true }) bullets: string[];
}

export class ResumeEducationItemDto {
  @ApiProperty() @IsString() institution: string;
  @ApiProperty() @IsString() degree: string;
  @ApiPropertyOptional() @IsOptional() @IsString() field?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() startDate?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() endDate?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() grade?: string;
}

export class ResumeProjectItemDto {
  @ApiProperty() @IsString() name: string;
  @ApiProperty() @IsString() description: string;
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  technologies?: string[];
  @ApiPropertyOptional() @IsOptional() @IsString() url?: string;
}

export class ResumeCertificationItemDto {
  @ApiProperty() @IsString() name: string;
  @ApiPropertyOptional() @IsOptional() @IsString() issuer?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() date?: string;
}

export class ParsedResumeDataDto {
  @ApiProperty({ type: ResumeContactDto })
  @ValidateNested()
  @Type(() => ResumeContactDto)
  contact: ResumeContactDto;

  @ApiProperty() @IsString() summary: string;

  @ApiProperty({ type: [String] }) @IsArray() @IsString({ each: true }) skills: string[];

  @ApiProperty({ type: [ResumeExperienceItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ResumeExperienceItemDto)
  experience: ResumeExperienceItemDto[];

  @ApiProperty({ type: [ResumeEducationItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ResumeEducationItemDto)
  education: ResumeEducationItemDto[];

  @ApiProperty({ type: [ResumeProjectItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ResumeProjectItemDto)
  projects: ResumeProjectItemDto[];

  @ApiProperty({ type: [ResumeCertificationItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ResumeCertificationItemDto)
  certifications: ResumeCertificationItemDto[];
}

export class UpdateResumeDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(180) title?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isPrimary?: boolean;

  @ApiPropertyOptional({ type: ParsedResumeDataDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => ParsedResumeDataDto)
  parsedData?: ParsedResumeDataDto;
}

export class ResumeResponseDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() title: string;
  @ApiProperty() isPrimary: boolean;
  @ApiProperty() fileName: string;
  @ApiProperty() mimeType: string;
  @ApiProperty() fileSize: number;
  @ApiProperty({ enum: ResumeParseStatus }) parseStatus: ResumeParseStatus;
  @ApiProperty({ type: ParsedResumeDataDto }) parsedData: ParsedResumeDataDto;
  @ApiProperty() rawText: string;
  @ApiProperty() createdAt: string;
  @ApiProperty() updatedAt: string;
}
