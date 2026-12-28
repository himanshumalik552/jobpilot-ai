import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { Job } from '../jobs/entities/job.entity';
import { ProfilesService } from '../profiles/profiles.service';
import { ResumeVersionsService } from '../resume-versions/resume-versions.service';
import { ResumesService } from '../resumes/resumes.service';
import { UsersService } from '../users/users.service';
import type {
  ApplicationResponseDto,
  ApplicationStatsDto,
  AssistedApplyReviewDto,
  ConfirmAssistedApplyDto,
  CreateApplicationDto,
  PrepareAssistedApplyDto,
  UpdateApplicationDto,
} from './dto/application.dto';
import { Application, ApplicationStatus } from './entities/application.entity';

@Injectable()
export class ApplicationsService {
  constructor(
    @InjectRepository(Application)
    private readonly applicationsRepository: Repository<Application>,
    @InjectRepository(Job)
    private readonly jobsRepository: Repository<Job>,
    private readonly usersService: UsersService,
    private readonly profilesService: ProfilesService,
    private readonly resumesService: ResumesService,
    private readonly resumeVersionsService: ResumeVersionsService,
  ) {}

  async listForUser(
    userId: string,
    status?: ApplicationStatus,
  ): Promise<ApplicationResponseDto[]> {
    const rows = await this.applicationsRepository.find({
      where: status ? { userId, status } : { userId },
      order: { updatedAt: 'DESC' },
    });
    return rows.map((row) => this.toDto(row));
  }

  async getStats(userId: string): Promise<ApplicationStatsDto> {
    const rows = await this.applicationsRepository.find({ where: { userId } });
    const stats: ApplicationStatsDto = {
      saved: 0,
      applied: 0,
      interview: 0,
      offer: 0,
      rejected: 0,
      total: rows.length,
    };
    for (const row of rows) {
      stats[row.status] += 1;
    }
    return stats;
  }

  async create(userId: string, dto: CreateApplicationDto): Promise<ApplicationResponseDto> {
    const status = dto.status ?? ApplicationStatus.SAVED;
    const entity = this.applicationsRepository.create({
      userId,
      jobId: dto.jobId ?? null,
      resumeVersionId: dto.resumeVersionId ?? null,
      company: dto.company.trim(),
      roleTitle: dto.roleTitle.trim(),
      location: dto.location?.trim() ?? null,
      applyUrl: dto.applyUrl?.trim() ?? null,
      source: dto.source?.trim() ?? null,
      status,
      notes: dto.notes ?? '',
      followUpAt: dto.followUpAt ? new Date(dto.followUpAt) : null,
      appliedAt: status === ApplicationStatus.APPLIED ? new Date() : null,
    });
    const saved = await this.applicationsRepository.save(entity);
    return this.toDto(saved);
  }

  async update(
    userId: string,
    id: string,
    dto: UpdateApplicationDto,
  ): Promise<ApplicationResponseDto> {
    const entity = await this.applicationsRepository.findOne({ where: { id, userId } });
    if (!entity) throw new NotFoundException('Application not found');

    if (dto.status !== undefined) {
      entity.status = dto.status;
      if (dto.status === ApplicationStatus.APPLIED && !entity.appliedAt) {
        entity.appliedAt = new Date();
      }
    }
    if (dto.resumeVersionId !== undefined) entity.resumeVersionId = dto.resumeVersionId;
    if (dto.notes !== undefined) entity.notes = dto.notes;
    if (dto.followUpAt !== undefined) {
      entity.followUpAt = dto.followUpAt ? new Date(dto.followUpAt) : null;
    }

    const saved = await this.applicationsRepository.save(entity);
    return this.toDto(saved);
  }

  async remove(userId: string, id: string): Promise<void> {
    const entity = await this.applicationsRepository.findOne({ where: { id, userId } });
    if (!entity) throw new NotFoundException('Application not found');
    await this.applicationsRepository.remove(entity);
  }

  async prepareAssistedApply(
    userId: string,
    dto: PrepareAssistedApplyDto,
  ): Promise<AssistedApplyReviewDto> {
    const job = await this.jobsRepository.findOne({ where: { id: dto.jobId } });
    if (!job) throw new NotFoundException('Job not found');

    const [user, profile, primaryResume] = await Promise.all([
      this.usersService.findById(userId),
      this.profilesService.ensureProfileForUser(userId),
      this.resumesService.getPrimaryForUser(userId),
    ]);

    const version = dto.resumeVersionId
      ? await this.resumeVersionsService.getByIdForUser(userId, dto.resumeVersionId)
      : null;

    const contact = version?.tailoredData?.contact ?? primaryResume?.parsedData?.contact ?? {};
    const notice = job.supportsAssistedApply
      ? 'Review every prefilled field and attach your tailored PDF/DOCX on the official ATS form. JobPilot AI never submits automatically.'
      : 'This site does not expose a public apply API. Use the Copy Pack to paste your prepared materials and tap Apply on the destination page.';

    return {
      jobId: job.id,
      company: job.company,
      roleTitle: job.title,
      source: job.source,
      applyUrl: job.applyUrl,
      supportsAssistedApply: job.supportsAssistedApply,
      requiresUserConfirmation: true,
      fullName: contact.fullName || user?.fullName || '',
      email: contact.email || user?.email || '',
      phone: contact.phone || profile.phone || '',
      location: contact.location || profile.location || '',
      summary: version?.tailoredData?.summary || primaryResume?.parsedData?.summary || profile.summary || '',
      resumeVersionId: version?.id ?? null,
      resumeVersionLabel: version?.label ?? null,
      coverLetter: version?.coverLetter ?? null,
      answers: version?.commonAnswers ?? [],
      notice,
    };
  }

  async confirmAssistedApply(
    userId: string,
    dto: ConfirmAssistedApplyDto,
  ): Promise<ApplicationResponseDto> {
    if (dto.confirmed !== true) {
      throw new BadRequestException(
        'Explicit user confirmation is required before recording an application.',
      );
    }

    const job = await this.jobsRepository.findOne({ where: { id: dto.jobId } });
    if (!job) throw new NotFoundException('Job not found');

    const existing = await this.applicationsRepository.findOne({
      where: { userId, jobId: job.id },
    });

    if (existing) {
      existing.status = ApplicationStatus.APPLIED;
      existing.appliedAt = existing.appliedAt ?? new Date();
      if (dto.resumeVersionId) existing.resumeVersionId = dto.resumeVersionId;
      if (dto.notes !== undefined) existing.notes = dto.notes;
      return this.toDto(await this.applicationsRepository.save(existing));
    }

    const entity = this.applicationsRepository.create({
      userId,
      jobId: job.id,
      resumeVersionId: dto.resumeVersionId ?? null,
      company: job.company,
      roleTitle: job.title,
      location: job.location,
      applyUrl: job.applyUrl,
      source: job.source,
      status: ApplicationStatus.APPLIED,
      notes: dto.notes ?? 'Reviewed and submitted via Assisted Apply review screen.',
      appliedAt: new Date(),
    });
    return this.toDto(await this.applicationsRepository.save(entity));
  }

  private toDto(entity: Application): ApplicationResponseDto {
    return {
      id: entity.id,
      jobId: entity.jobId,
      resumeVersionId: entity.resumeVersionId,
      company: entity.company,
      roleTitle: entity.roleTitle,
      location: entity.location,
      applyUrl: entity.applyUrl,
      source: entity.source,
      status: entity.status,
      notes: entity.notes,
      followUpAt: entity.followUpAt ? entity.followUpAt.toISOString() : null,
      appliedAt: entity.appliedAt ? entity.appliedAt.toISOString() : null,
      createdAt: entity.createdAt.toISOString(),
      updatedAt: entity.updatedAt.toISOString(),
    };
  }
}
