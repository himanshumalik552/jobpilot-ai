import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { JobPlatformCategory } from '../entities/job.entity';

export class ListJobsQueryDto {
  @ApiPropertyOptional({
    description: 'Filter jobs posted within the last N days (default 1 = 24 hours)',
    enum: [1, 3, 7],
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsIn([1, 3, 7])
  postedWithinDays?: number = 1;

  @ApiPropertyOptional({ description: 'Search keyword in title, company, or description' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ description: 'Only return remote roles' })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  remoteOnly?: boolean;

  @ApiPropertyOptional({ description: 'Filter by source name (e.g. adzuna, greenhouse, lever)' })
  @IsOptional()
  @IsString()
  source?: string;

  @ApiPropertyOptional({ description: 'Minimum match score (0-100)' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100)
  minScore?: number;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 25;
}

export class ExternalBoardLinkDto {
  @ApiProperty() platform: string;
  @ApiProperty() url: string;
  @ApiProperty() note: string;
}

export class JobItemDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() externalId: string;
  @ApiProperty() source: string;
  @ApiProperty() title: string;
  @ApiProperty() company: string;
  @ApiProperty() location: string;
  @ApiProperty() isRemote: boolean;
  @ApiPropertyOptional({ nullable: true }) salaryText: string | null;
  @ApiProperty() description: string;
  @ApiProperty() applyUrl: string;
  @ApiProperty() postedAt: string;
  @ApiProperty() supportsAssistedApply: boolean;
  @ApiProperty({ enum: JobPlatformCategory }) platformCategory: JobPlatformCategory;
  @ApiProperty({ example: 78 }) matchScore: number;
  @ApiProperty({ type: [String] }) matchedKeywords: string[];
  @ApiProperty({ type: [String] }) missingKeywords: string[];
  @ApiProperty({ type: [String] }) matchReasons: string[];
}

export class JobsFeedResponseDto {
  @ApiProperty({ type: [JobItemDto] }) items: JobItemDto[];
  @ApiProperty() total: number;
  @ApiProperty() page: number;
  @ApiProperty() limit: number;
  @ApiProperty() postedWithinDays: number;
  @ApiProperty({ type: [ExternalBoardLinkDto] }) externalLinks: ExternalBoardLinkDto[];
}

export class RefreshSourceSummaryDto {
  @ApiProperty() source: string;
  @ApiProperty() status: string;
  @ApiProperty() fetchedCount: number;
  @ApiProperty() insertedCount: number;
  @ApiProperty() deduplicatedCount: number;
  @ApiProperty() durationMs: number;
  @ApiPropertyOptional({ nullable: true }) errorMessage: string | null;
}

export class RefreshJobsResponseDto {
  @ApiProperty() totalFetched: number;
  @ApiProperty() totalInserted: number;
  @ApiProperty() totalDeduplicated: number;
  @ApiProperty({ type: [RefreshSourceSummaryDto] }) summaries: RefreshSourceSummaryDto[];
}

export class JobSourceStatusItemDto {
  @ApiProperty() source: string;
  @ApiProperty() configured: boolean;
}

export class JobSourceLogDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() source: string;
  @ApiProperty() status: string;
  @ApiProperty() fetchedCount: number;
  @ApiProperty() insertedCount: number;
  @ApiProperty() deduplicatedCount: number;
  @ApiProperty() durationMs: number;
  @ApiPropertyOptional({ nullable: true }) errorMessage: string | null;
  @ApiProperty() ranAt: string;
}

export class SourcesStatusResponseDto {
  @ApiProperty({ type: [JobSourceStatusItemDto] }) sources: JobSourceStatusItemDto[];
  @ApiProperty({ type: [JobSourceLogDto] }) recentLogs: JobSourceLogDto[];
}
