import { Controller, Get, Param, ParseUUIDPipe, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentUser, type AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { CopyPackResponseDto } from './dto/copy-pack.dto';
import { ExportsService } from './exports.service';

@ApiTags('exports')
@ApiBearerAuth()
@Controller('exports')
export class ExportsController {
  constructor(private readonly exportsService: ExportsService) {}

  @Get('resume-versions/:id/pdf')
  @ApiOperation({ summary: 'Export a tailored resume version as an ATS-safe single-column PDF' })
  async downloadPdf(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() res: Response,
  ): Promise<void> {
    const file = await this.exportsService.exportPdf(user.id, id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${file.fileName}"`);
    res.send(file.buffer);
  }

  @Get('resume-versions/:id/docx')
  @ApiOperation({ summary: 'Export a tailored resume version as an ATS-safe single-column DOCX' })
  async downloadDocx(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() res: Response,
  ): Promise<void> {
    const file = await this.exportsService.exportDocx(user.id, id);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${file.fileName}"`);
    res.send(file.buffer);
  }

  @Get('resume-versions/:id/copy-pack')
  @ApiOperation({
    summary: 'Return copy-pasteable resume text, cover letter, and answers for manual apply sites',
  })
  @ApiOkResponse({ type: CopyPackResponseDto })
  copyPack(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CopyPackResponseDto> {
    return this.exportsService.getCopyPack(user.id, id);
  }
}
