import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { ParsedResumeDataDto } from '../../resumes/dto/resume.dto';

export class TailorResumeDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  resumeId: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  jobId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  label?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  jobTitle?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  company?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  jobDescription?: string;
}

export class TailorChangeItemDto {
  @ApiProperty() id: string;
  @ApiProperty({ enum: ['summary', 'skills', 'experience', 'projects'] })
  section: 'summary' | 'skills' | 'experience' | 'projects';
  @ApiProperty() field: string;
  @ApiProperty() before: string;
  @ApiProperty() after: string;
  @ApiProperty() reason: string;
  @ApiProperty({ enum: ['pending', 'accepted', 'rejected'] })
  status: 'pending' | 'accepted' | 'rejected';
}

export class ChangeDecisionItemDto {
  @ApiProperty() @IsString() id: string;
  @ApiProperty({ enum: ['pending', 'accepted', 'rejected'] })
  @IsIn(['pending', 'accepted', 'rejected'])
  status: 'pending' | 'accepted' | 'rejected';
}

export class UpdateChangesDto {
  @ApiProperty({ type: [ChangeDecisionItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ChangeDecisionItemDto)
  decisions: ChangeDecisionItemDto[];
}

export class CommonAnswerDto {
  @ApiProperty() @IsString() question: string;
  @ApiProperty() @IsString() answer: string;
}

export class UpdateResumeVersionDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) label?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() coverLetter?: string;
  @ApiPropertyOptional({ type: [CommonAnswerDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CommonAnswerDto)
  commonAnswers?: CommonAnswerDto[];
}

export class AtsReportDto {
  @ApiProperty() overallScore: number;
  @ApiProperty() keywordMatchScore: number;
  @ApiProperty() headingsScore: number;
  @ApiProperty() formattingSafetyScore: number;
  @ApiProperty() lengthScore: number;
  @ApiProperty({ type: [String] }) matchedKeywords: string[];
  @ApiProperty({ type: [String] }) missingKeywords: string[];
  @ApiProperty() wordCount: number;
  @ApiProperty({ type: [String] }) suggestions: string[];
}

export class ResumeVersionResponseDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiPropertyOptional({ format: 'uuid', nullable: true }) baseResumeId: string | null;
  @ApiPropertyOptional({ format: 'uuid', nullable: true }) jobId: string | null;
  @ApiProperty() label: string;
  @ApiPropertyOptional({ nullable: true }) jobTitle: string | null;
  @ApiPropertyOptional({ nullable: true }) company: string | null;
  @ApiProperty() jobDescription: string;
  @ApiProperty({ type: ParsedResumeDataDto }) tailoredData: ParsedResumeDataDto;
  @ApiProperty({ type: [TailorChangeItemDto] }) changes: TailorChangeItemDto[];
  @ApiPropertyOptional({ type: AtsReportDto, nullable: true }) atsReport: AtsReportDto | null;
  @ApiPropertyOptional({ nullable: true }) coverLetter: string | null;
  @ApiProperty({ type: [CommonAnswerDto] }) commonAnswers: CommonAnswerDto[];
  @ApiProperty() tailorMode: string;
  @ApiProperty() createdAt: string;
  @ApiProperty() updatedAt: string;
}
