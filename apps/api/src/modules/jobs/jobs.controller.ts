import { Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import {
  JobItemDto,
  JobsFeedResponseDto,
  ListJobsQueryDto,
  RefreshJobsResponseDto,
  SourcesStatusResponseDto,
} from './dto/job.dto';
import { JobsService } from './jobs.service';

@ApiTags('jobs')
@ApiBearerAuth()
@Controller('jobs')
export class JobsController {
  constructor(private readonly jobsService: JobsService) {}

  @Get()
  @ApiOperation({ summary: 'List fresh deduplicated jobs scored against your profile and resume' })
  @ApiOkResponse({ type: JobsFeedResponseDto })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListJobsQueryDto,
  ): Promise<JobsFeedResponseDto> {
    return this.jobsService.listFeed(user.id, query);
  }

  @Get('sources/status')
  @ApiOperation({ summary: 'Inspect configured legal job sources and recent ingestion logs' })
  @ApiOkResponse({ type: SourcesStatusResponseDto })
  sourcesStatus(): Promise<SourcesStatusResponseDto> {
    return this.jobsService.getSourcesStatus();
  }

  @Post('refresh')
  @ApiOperation({ summary: 'Fetch and deduplicate jobs across all configured legal sources' })
  @ApiOkResponse({ type: RefreshJobsResponseDto })
  refresh(): Promise<RefreshJobsResponseDto> {
    return this.jobsService.refreshFromAllSources();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get job details and match breakdown' })
  @ApiOkResponse({ type: JobItemDto })
  getOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<JobItemDto> {
    return this.jobsService.getJobDetail(user.id, id);
  }
}
