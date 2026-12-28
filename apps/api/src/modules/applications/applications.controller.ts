import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser, type AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { ApplicationsService } from './applications.service';
import {
  ApplicationResponseDto,
  ApplicationStatsDto,
  AssistedApplyReviewDto,
  ConfirmAssistedApplyDto,
  CreateApplicationDto,
  PrepareAssistedApplyDto,
  UpdateApplicationDto,
} from './dto/application.dto';
import { ApplicationStatus } from './entities/application.entity';

@ApiTags('applications')
@ApiBearerAuth()
@Controller('applications')
export class ApplicationsController {
  constructor(private readonly service: ApplicationsService) {}

  @Get()
  @ApiOperation({ summary: 'List tracked job applications for the current user' })
  @ApiQuery({ name: 'status', enum: ApplicationStatus, required: false })
  @ApiOkResponse({ type: [ApplicationResponseDto] })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('status') status?: ApplicationStatus,
  ): Promise<ApplicationResponseDto[]> {
    return this.service.listForUser(user.id, status);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Return counts per application stage' })
  @ApiOkResponse({ type: ApplicationStatsDto })
  stats(@CurrentUser() user: AuthenticatedUser): Promise<ApplicationStatsDto> {
    return this.service.getStats(user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Add a job to the application tracker' })
  @ApiCreatedResponse({ type: ApplicationResponseDto })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateApplicationDto,
  ): Promise<ApplicationResponseDto> {
    return this.service.create(user.id, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update status, notes, resume version, or follow-up reminder' })
  @ApiOkResponse({ type: ApplicationResponseDto })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateApplicationDto,
  ): Promise<ApplicationResponseDto> {
    return this.service.update(user.id, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete an application from the tracker' })
  @ApiNoContentResponse()
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.service.remove(user.id, id);
  }

  @Post('assisted-apply/prepare')
  @ApiOperation({ summary: 'Prepare prefilled fields and attached resume for human review' })
  @ApiOkResponse({ type: AssistedApplyReviewDto })
  prepare(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: PrepareAssistedApplyDto,
  ): Promise<AssistedApplyReviewDto> {
    return this.service.prepareAssistedApply(user.id, dto);
  }

  @Post('assisted-apply/confirm')
  @ApiOperation({
    summary: 'Record an application as Applied after explicit user confirmation on review screen',
  })
  @ApiOkResponse({ type: ApplicationResponseDto })
  confirm(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ConfirmAssistedApplyDto,
  ): Promise<ApplicationResponseDto> {
    return this.service.confirmAssistedApply(user.id, dto);
  }
}
