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
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser, type AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import {
  ResumeVersionResponseDto,
  TailorResumeDto,
  UpdateChangesDto,
  UpdateResumeVersionDto,
} from './dto/resume-version.dto';
import { ResumeVersionsService } from './resume-versions.service';

@ApiTags('resume-versions')
@ApiBearerAuth()
@Controller('resume-versions')
export class ResumeVersionsController {
  constructor(private readonly service: ResumeVersionsService) {}

  @Get()
  @ApiOperation({ summary: 'List all saved tailored resume versions' })
  @ApiOkResponse({ type: [ResumeVersionResponseDto] })
  list(@CurrentUser() user: AuthenticatedUser): Promise<ResumeVersionResponseDto[]> {
    return this.service.listForUser(user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single saved tailored resume version' })
  @ApiOkResponse({ type: ResumeVersionResponseDto })
  getOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ResumeVersionResponseDto> {
    return this.service.getDtoByIdForUser(user.id, id);
  }

  @Post('tailor')
  @ApiOperation({ summary: 'Create a tailored resume version for a job description' })
  @ApiCreatedResponse({ type: ResumeVersionResponseDto })
  tailor(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: TailorResumeDto,
  ): Promise<ResumeVersionResponseDto> {
    return this.service.tailorForJob(user.id, dto);
  }

  @Patch(':id/changes')
  @ApiOperation({ summary: 'Accept or reject individual tailoring suggestions' })
  @ApiOkResponse({ type: ResumeVersionResponseDto })
  updateChanges(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateChangesDto,
  ): Promise<ResumeVersionResponseDto> {
    return this.service.updateChanges(user.id, id, dto);
  }

  @Post(':id/ats-check')
  @ApiOperation({ summary: 'Run an ATS compatibility and keyword check' })
  @ApiOkResponse({ type: ResumeVersionResponseDto })
  atsCheck(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ResumeVersionResponseDto> {
    return this.service.runAtsCheck(user.id, id);
  }

  @Post(':id/cover-letter')
  @ApiOperation({ summary: 'Generate cover letter and common application answers in your tone' })
  @ApiOkResponse({ type: ResumeVersionResponseDto })
  coverLetter(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ResumeVersionResponseDto> {
    return this.service.generateCoverLetter(user.id, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edit version label, cover letter, or application answers' })
  @ApiOkResponse({ type: ResumeVersionResponseDto })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateResumeVersionDto,
  ): Promise<ResumeVersionResponseDto> {
    return this.service.updateMeta(user.id, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a saved resume version' })
  @ApiNoContentResponse()
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.service.deleteVersion(user.id, id);
  }
}
