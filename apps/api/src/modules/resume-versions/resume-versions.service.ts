import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { AiService } from '../ai/ai.service';
import { Job } from '../jobs/entities/job.entity';
import { ProfilesService } from '../profiles/profiles.service';
import { ResumesService } from '../resumes/resumes.service';
import {
  applyAcceptedChanges,
  buildFallbackCoverLetterAndAnswers,
  buildRuleBasedTailorChanges,
  evaluateAtsScore,
} from './ats-checker.util';
import type {
  ResumeVersionResponseDto,
  TailorResumeDto,
  UpdateChangesDto,
  UpdateResumeVersionDto,
} from './dto/resume-version.dto';
import { ResumeVersion, type TailorChangeItem } from './entities/resume-version.entity';

@Injectable()
export class ResumeVersionsService {
  private readonly logger = new Logger(ResumeVersionsService.name);

  constructor(
    @InjectRepository(ResumeVersion)
    private readonly versionsRepository: Repository<ResumeVersion>,
    @InjectRepository(Job)
    private readonly jobsRepository: Repository<Job>,
    private readonly resumesService: ResumesService,
    private readonly profilesService: ProfilesService,
    private readonly aiService: AiService,
  ) {}

  async listForUser(userId: string): Promise<ResumeVersionResponseDto[]> {
    const rows = await this.versionsRepository.find({
      where: { userId },
      order: { updatedAt: 'DESC' },
    });
    return rows.map((row) => this.toDto(row));
  }

  async getByIdForUser(userId: string, id: string): Promise<ResumeVersion> {
    const row = await this.versionsRepository.findOne({ where: { id, userId } });
    if (!row) {
      throw new NotFoundException('Resume version not found');
    }
    return row;
  }

  async getDtoByIdForUser(userId: string, id: string): Promise<ResumeVersionResponseDto> {
    return this.toDto(await this.getByIdForUser(userId, id));
  }

  async tailorForJob(userId: string, dto: TailorResumeDto): Promise<ResumeVersionResponseDto> {
    const baseResume = await this.resumesService.getByIdForUser(userId, dto.resumeId);
    let jobTitle = dto.jobTitle?.trim() ?? '';
    let company = dto.company?.trim() ?? '';
    let jobDescription = dto.jobDescription?.trim() ?? '';
    let jobId: string | null = null;

    if (dto.jobId) {
      const job = await this.jobsRepository.findOne({ where: { id: dto.jobId } });
      if (!job) throw new NotFoundException('Referenced job not found');
      jobId = job.id;
      jobTitle = jobTitle || job.title;
      company = company || job.company;
      jobDescription = jobDescription || job.description;
    }

    if (!jobDescription) {
      throw new BadRequestException('Provide a jobId or paste a jobDescription to tailor against');
    }

    let changes: TailorChangeItem[] = [];
    let tailorMode = 'rule-based';

    if (this.aiService.isConfigured()) {
      try {
        const result = await this.aiService.tailorResume({
          resume: baseResume.parsedData,
          jobTitle: jobTitle || 'Target Role',
          company: company || 'Target Company',
          jobDescription,
        });
        changes = result.changes.map((c) => ({ ...c, status: 'pending' }));
        tailorMode = 'ai';
      } catch (err) {
        this.logger.warn(`AI tailoring failed; using rule-based fallback: ${(err as Error).message}`);
        changes = buildRuleBasedTailorChanges(baseResume.parsedData, jobTitle, jobDescription);
      }
    } else {
      changes = buildRuleBasedTailorChanges(baseResume.parsedData, jobTitle, jobDescription);
    }

    const atsReport = evaluateAtsScore(baseResume.parsedData, jobDescription);
    const label =
      dto.label?.trim() ||
      [jobTitle, company].filter(Boolean).join(' @ ').slice(0, 200) ||
      `${baseResume.title} (Tailored)`;

    const version = this.versionsRepository.create({
      userId,
      baseResumeId: baseResume.id,
      jobId,
      label,
      jobTitle: jobTitle || null,
      company: company || null,
      jobDescription,
      tailoredData: baseResume.parsedData,
      changes,
      atsReport,
      commonAnswers: [],
      tailorMode,
    });

    const saved = await this.versionsRepository.save(version);
    return this.toDto(saved);
  }

  async updateChanges(
    userId: string,
    id: string,
    dto: UpdateChangesDto,
  ): Promise<ResumeVersionResponseDto> {
    const version = await this.getByIdForUser(userId, id);
    const decisionMap = new Map(dto.decisions.map((d) => [d.id, d.status]));
    const updatedChanges: TailorChangeItem[] = (version.changes ?? []).map((change) => ({
      ...change,
      status: decisionMap.get(change.id) ?? change.status,
    }));

    const baseResume = version.baseResumeId
      ? await this.resumesService.getByIdForUser(userId, version.baseResumeId).catch(() => null)
      : null;

    const sourceData = baseResume?.parsedData ?? version.tailoredData;
    const tailoredData = applyAcceptedChanges(sourceData, updatedChanges);
    const atsReport = evaluateAtsScore(tailoredData, version.jobDescription);

    version.changes = updatedChanges;
    version.tailoredData = tailoredData;
    version.atsReport = atsReport;
    const saved = await this.versionsRepository.save(version);
    return this.toDto(saved);
  }

  async runAtsCheck(userId: string, id: string): Promise<ResumeVersionResponseDto> {
    const version = await this.getByIdForUser(userId, id);
    version.atsReport = evaluateAtsScore(version.tailoredData, version.jobDescription);
    const saved = await this.versionsRepository.save(version);
    return this.toDto(saved);
  }

  async generateCoverLetter(userId: string, id: string): Promise<ResumeVersionResponseDto> {
    const version = await this.getByIdForUser(userId, id);
    const profile = await this.profilesService.ensureProfileForUser(userId);
    const salaryExpectation = profile.preferences?.minSalary
      ? `${profile.preferences.currency ?? 'INR'} ${profile.preferences.minSalary}${profile.preferences.maxSalary ? ` - ${profile.preferences.maxSalary}` : ''}`
      : null;

    let generated;
    if (this.aiService.isConfigured()) {
      try {
        generated = await this.aiService.generateCoverLetterAndAnswers({
          resume: version.tailoredData,
          jobTitle: version.jobTitle ?? 'Open Role',
          company: version.company ?? 'the company',
          jobDescription: version.jobDescription,
          tone: profile.writingTone || 'professional',
          noticePeriodDays: profile.preferences?.noticePeriodDays ?? null,
          salaryExpectation,
        });
      } catch (err) {
        this.logger.warn(`Cover letter AI failed; using fallback: ${(err as Error).message}`);
      }
    }

    if (!generated) {
      generated = buildFallbackCoverLetterAndAnswers({
        resume: version.tailoredData,
        jobTitle: version.jobTitle ?? 'Open Role',
        company: version.company ?? 'the company',
        tone: profile.writingTone || 'professional',
        noticePeriodDays: profile.preferences?.noticePeriodDays ?? null,
        salaryExpectation,
      });
    }

    version.coverLetter = generated.coverLetter;
    version.commonAnswers = generated.commonAnswers;
    const saved = await this.versionsRepository.save(version);
    return this.toDto(saved);
  }

  async updateMeta(
    userId: string,
    id: string,
    dto: UpdateResumeVersionDto,
  ): Promise<ResumeVersionResponseDto> {
    const version = await this.getByIdForUser(userId, id);
    if (dto.label !== undefined) version.label = dto.label.trim();
    if (dto.coverLetter !== undefined) version.coverLetter = dto.coverLetter;
    if (dto.commonAnswers !== undefined) version.commonAnswers = dto.commonAnswers;
    const saved = await this.versionsRepository.save(version);
    return this.toDto(saved);
  }

  async deleteVersion(userId: string, id: string): Promise<void> {
    const version = await this.getByIdForUser(userId, id);
    await this.versionsRepository.remove(version);
  }

  private toDto(row: ResumeVersion): ResumeVersionResponseDto {
    const data = row.tailoredData;
    return {
      id: row.id,
      baseResumeId: row.baseResumeId,
      jobId: row.jobId,
      label: row.label,
      jobTitle: row.jobTitle,
      company: row.company,
      jobDescription: row.jobDescription,
      tailoredData: {
        contact: data?.contact ?? {},
        summary: data?.summary ?? '',
        skills: data?.skills ?? [],
        experience: data?.experience ?? [],
        education: data?.education ?? [],
        projects: data?.projects ?? [],
        certifications: data?.certifications ?? [],
      },
      changes: row.changes ?? [],
      atsReport: row.atsReport ?? null,
      coverLetter: row.coverLetter ?? null,
      commonAnswers: row.commonAnswers ?? [],
      tailorMode: row.tailorMode,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
