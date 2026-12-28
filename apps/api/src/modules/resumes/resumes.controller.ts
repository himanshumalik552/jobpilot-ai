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
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentUser, type AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { ResumeResponseDto, UpdateResumeDto } from './dto/resume.dto';
import { ResumesService } from './resumes.service';

@ApiTags('resumes')
@ApiBearerAuth()
@Controller('resumes')
export class ResumesController {
  constructor(private readonly resumesService: ResumesService) {}

  @Get()
  @ApiOperation({ summary: 'List all resumes owned by the current user' })
  @ApiOkResponse({ type: [ResumeResponseDto] })
  list(@CurrentUser() user: AuthenticatedUser): Promise<ResumeResponseDto[]> {
    return this.resumesService.listForUser(user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single resume and its editable parsed fields' })
  @ApiOkResponse({ type: ResumeResponseDto })
  getOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ResumeResponseDto> {
    return this.resumesService.getDtoByIdForUser(user.id, id);
  }

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' },
        title: { type: 'string' },
      },
    },
  })
  @ApiOperation({ summary: 'Upload a PDF or DOCX resume and parse into structured fields' })
  @ApiCreatedResponse({ type: ResumeResponseDto })
  upload(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: Express.Multer.File,
    @Body('title') title?: string,
  ): Promise<ResumeResponseDto> {
    return this.resumesService.uploadResume(user.id, file, title);
  }

  @Post(':id/parse')
  @ApiOperation({ summary: 'Re-run AI (or fallback) parsing on an uploaded resume' })
  @ApiOkResponse({ type: ResumeResponseDto })
  reparse(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ResumeResponseDto> {
    return this.resumesService.reparseResume(user.id, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update resume title, primary flag, or any parsed field' })
  @ApiOkResponse({ type: ResumeResponseDto })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateResumeDto,
  ): Promise<ResumeResponseDto> {
    return this.resumesService.updateResume(user.id, id, dto);
  }

  @Get(':id/download')
  @ApiOperation({ summary: 'Download the original uploaded PDF/DOCX resume file' })
  async download(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() res: Response,
  ): Promise<void> {
    const file = await this.resumesService.downloadResumeFile(user.id, id);
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(file.fileName)}"`,
    );
    res.send(file.buffer);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a resume and its stored file' })
  @ApiNoContentResponse()
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.resumesService.deleteResume(user.id, id);
  }
}
