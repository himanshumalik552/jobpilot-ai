import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Res,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import type { Response } from 'express';
import type { Repository } from 'typeorm';
import { CurrentUser, type AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { StorageService } from '../../common/storage/storage.service';
import { Application } from '../applications/entities/application.entity';
import { REFRESH_COOKIE_NAME } from '../auth/auth.service';
import { FollowedCompany } from '../companies/entities/followed-company.entity';
import { Notification } from '../notifications/entities/notification.entity';
import { Profile } from '../profiles/entities/profile.entity';
import { ResumeVersion } from '../resume-versions/entities/resume-version.entity';
import { Resume } from '../resumes/entities/resume.entity';
import { DataExportResponseDto, DeleteAccountDto } from './dto/privacy.dto';
import { User } from './entities/user.entity';

@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(
    @InjectRepository(User) private readonly usersRepo: Repository<User>,
    @InjectRepository(Profile) private readonly profilesRepo: Repository<Profile>,
    @InjectRepository(Resume) private readonly resumesRepo: Repository<Resume>,
    @InjectRepository(ResumeVersion) private readonly versionsRepo: Repository<ResumeVersion>,
    @InjectRepository(Application) private readonly appsRepo: Repository<Application>,
    @InjectRepository(FollowedCompany) private readonly followsRepo: Repository<FollowedCompany>,
    @InjectRepository(Notification) private readonly notificationsRepo: Repository<Notification>,
    private readonly storageService: StorageService,
  ) {}

  @Get('me/export')
  @ApiOperation({ summary: 'Export all personal data owned by the current user as JSON' })
  @ApiOkResponse({ type: DataExportResponseDto })
  async exportMyData(@CurrentUser() current: AuthenticatedUser): Promise<DataExportResponseDto> {
    const userId = current.id;
    const [user, profile, resumes, versions, applications, follows, notifications] =
      await Promise.all([
        this.usersRepo.findOne({ where: { id: userId } }),
        this.profilesRepo.findOne({ where: { userId } }),
        this.resumesRepo.find({ where: { userId } }),
        this.versionsRepo.find({ where: { userId } }),
        this.appsRepo.find({ where: { userId } }),
        this.followsRepo.find({ where: { userId }, relations: { company: true } }),
        this.notificationsRepo.find({ where: { userId } }),
      ]);

    return {
      exportedAt: new Date().toISOString(),
      user: user
        ? {
            id: user.id,
            email: user.email,
            fullName: user.fullName,
            authProvider: user.authProvider,
            emailVerified: user.emailVerified,
            createdAt: user.createdAt,
          }
        : {},
      profile: profile
        ? {
            headline: profile.headline,
            phone: profile.phone,
            location: profile.location,
            summary: profile.summary,
            writingTone: profile.writingTone,
            digestEnabled: profile.digestEnabled,
            preferences: profile.preferences,
          }
        : null,
      resumes: resumes.map((r) => ({
        id: r.id,
        title: r.title,
        fileName: r.fileName,
        parseStatus: r.parseStatus,
        parsedData: r.parsedData,
        createdAt: r.createdAt,
      })),
      resumeVersions: versions.map((v) => ({
        id: v.id,
        label: v.label,
        jobTitle: v.jobTitle,
        company: v.company,
        atsReport: v.atsReport,
        coverLetter: v.coverLetter,
        commonAnswers: v.commonAnswers,
        tailoredData: v.tailoredData,
        createdAt: v.createdAt,
      })),
      applications: applications.map((a) => ({
        id: a.id,
        company: a.company,
        roleTitle: a.roleTitle,
        status: a.status,
        notes: a.notes,
        followUpAt: a.followUpAt,
        appliedAt: a.appliedAt,
        applyUrl: a.applyUrl,
      })),
      followedCompanies: follows.map((f) => ({
        company: f.company?.name,
        careersUrl: f.company?.careersUrl,
        alertsEnabled: f.alertsEnabled,
      })),
      notifications: notifications.map((n) => ({
        type: n.type,
        title: n.title,
        body: n.body,
        isRead: n.isRead,
        createdAt: n.createdAt,
      })),
    };
  }

  @Delete('me')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Permanently delete the user account, stored resumes, and all data' })
  @ApiNoContentResponse()
  async deleteAccount(
    @CurrentUser() current: AuthenticatedUser,
    @Body() dto: DeleteAccountDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    if (dto.confirmEmail.trim().toLowerCase() !== current.email.trim().toLowerCase()) {
      throw new BadRequestException('Confirmation email does not match your account email.');
    }

    const resumes = await this.resumesRepo.find({ where: { userId: current.id } });
    for (const resume of resumes) {
      await this.storageService.deleteObject(resume.storageKey);
    }

    // Foreign keys cascade-delete profile, refresh tokens, resumes, versions, applications, follows, notifications.
    await this.usersRepo.delete({ id: current.id });
    res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/auth' });
  }
}
