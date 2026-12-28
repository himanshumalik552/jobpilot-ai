import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThanOrEqual, type Repository } from 'typeorm';
import type { RawJobPosting } from '../job-sources/interfaces/job-source.interface';
import { JobSourcesService } from '../job-sources/job-sources.service';
import { buildJobDedupeKey } from '../job-sources/utils/normalize.util';
import { ProfilesService } from '../profiles/profiles.service';
import { ResumesService } from '../resumes/resumes.service';
import type {
  ExternalBoardLinkDto,
  JobItemDto,
  JobsFeedResponseDto,
  ListJobsQueryDto,
  RefreshJobsResponseDto,
  RefreshSourceSummaryDto,
  SourcesStatusResponseDto,
} from './dto/job.dto';
import { Job, JobPlatformCategory } from './entities/job.entity';
import { computeMatchScore } from './match-score.util';

@Injectable()
export class JobsService {
  constructor(
    @InjectRepository(Job)
    private readonly jobsRepository: Repository<Job>,
    private readonly jobSourcesService: JobSourcesService,
    private readonly profilesService: ProfilesService,
    private readonly resumesService: ResumesService,
  ) {}

  async listFeed(userId: string, query: ListJobsQueryDto): Promise<JobsFeedResponseDto> {
    const postedWithinDays = query.postedWithinDays ?? 1;
    const page = query.page ?? 1;
    const limit = query.limit ?? 25;
    const cutoff = new Date(Date.now() - postedWithinDays * 24 * 60 * 60 * 1000);

    const [profile, primaryResume] = await Promise.all([
      this.profilesService.ensureProfileForUser(userId),
      this.resumesService.getPrimaryForUser(userId),
    ]);

    const qb = this.jobsRepository
      .createQueryBuilder('job')
      .where('job.postedAt >= :cutoff', { cutoff })
      .orderBy('job.postedAt', 'DESC');

    if (query.remoteOnly) {
      qb.andWhere('job.isRemote = true');
    }
    if (query.source?.trim()) {
      qb.andWhere('job.source = :source', { source: query.source.trim().toLowerCase() });
    }
    if (query.search?.trim()) {
      qb.andWhere(
        '(job.title ILIKE :q OR job.company ILIKE :q OR job.description ILIKE :q OR job.location ILIKE :q)',
        { q: `%${query.search.trim()}%` },
      );
    }

    const candidates = await qb.take(300).getMany();
    const scored = candidates
      .map((job) => this.toJobItemDto(job, profile, primaryResume?.parsedData ?? null))
      .filter((item) => (query.minScore !== undefined ? item.matchScore >= query.minScore : true))
      .sort((a, b) => {
        if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
        return new Date(b.postedAt).getTime() - new Date(a.postedAt).getTime();
      });

    const total = scored.length;
    const start = (page - 1) * limit;
    const items = scored.slice(start, start + limit);

    const searchTerm =
      query.search?.trim() || profile.preferences?.targetRoles?.[0] || 'software engineer';

    return {
      items,
      total,
      page,
      limit,
      postedWithinDays,
      externalLinks: this.buildExternalBoardLinks(searchTerm),
    };
  }

  async getJobDetail(userId: string, id: string): Promise<JobItemDto> {
    const job = await this.jobsRepository.findOne({ where: { id } });
    if (!job) {
      throw new NotFoundException('Job not found');
    }
    const [profile, primaryResume] = await Promise.all([
      this.profilesService.ensureProfileForUser(userId),
      this.resumesService.getPrimaryForUser(userId),
    ]);
    return this.toJobItemDto(job, profile, primaryResume?.parsedData ?? null);
  }

  async getSourcesStatus(): Promise<SourcesStatusResponseDto> {
    const recentLogs = await this.jobSourcesService.getRecentLogs(30);
    return {
      sources: this.jobSourcesService.getSourceStatuses(),
      recentLogs: recentLogs.map((log) => ({
        id: log.id,
        source: log.source,
        status: log.status,
        fetchedCount: log.fetchedCount,
        insertedCount: log.insertedCount,
        deduplicatedCount: log.deduplicatedCount,
        durationMs: log.durationMs,
        errorMessage: log.errorMessage,
        ranAt: log.ranAt.toISOString(),
      })),
    };
  }

  async refreshFromAllSources(params?: {
    keywords?: string[];
    locations?: string[];
    postedWithinDays?: number;
  }): Promise<RefreshJobsResponseDto> {
    const outcomes = await this.jobSourcesService.fetchAll({
      keywords: params?.keywords,
      locations: params?.locations,
      postedWithinDays: params?.postedWithinDays ?? 7,
      limit: 30,
    });

    const summaries: RefreshSourceSummaryDto[] = [];
    let totalFetched = 0;
    let totalInserted = 0;
    let totalDeduplicated = 0;

    for (const outcome of outcomes) {
      const { insertedCount, deduplicatedCount } = await this.upsertJobs(outcome.jobs);
      totalFetched += outcome.jobs.length;
      totalInserted += insertedCount;
      totalDeduplicated += deduplicatedCount;

      await this.jobSourcesService.recordLog({
        source: outcome.source,
        status: outcome.status,
        fetchedCount: outcome.jobs.length,
        insertedCount,
        deduplicatedCount,
        durationMs: outcome.durationMs,
        errorMessage: outcome.errorMessage,
      });

      summaries.push({
        source: outcome.source,
        status: outcome.status,
        fetchedCount: outcome.jobs.length,
        insertedCount,
        deduplicatedCount,
        durationMs: outcome.durationMs,
        errorMessage: outcome.errorMessage,
      });
    }

    return {
      totalFetched,
      totalInserted,
      totalDeduplicated,
      summaries,
    };
  }

  async upsertJobs(
    postings: RawJobPosting[],
    companyId?: string | null,
  ): Promise<{ insertedCount: number; deduplicatedCount: number; insertedJobs: Job[] }> {
    let insertedCount = 0;
    let deduplicatedCount = 0;
    const insertedJobs: Job[] = [];

    for (const raw of postings) {
      if (!raw.title?.trim() || !raw.applyUrl?.trim()) continue;
      const dedupeKey = buildJobDedupeKey(raw.company, raw.title, raw.location);

      const existing = await this.jobsRepository.findOne({
        where: [{ dedupeKey }, { externalId: raw.externalId, source: raw.source }],
      });

      if (existing) {
        deduplicatedCount += 1;
        continue;
      }

      const category = this.resolvePlatformCategory(raw.source);
      const job = this.jobsRepository.create({
        externalId: raw.externalId.slice(0, 255),
        source: raw.source.slice(0, 80),
        dedupeKey,
        companyId: companyId ?? null,
        title: raw.title.slice(0, 255),
        company: raw.company.slice(0, 200),
        location: (raw.location || 'Unspecified').slice(0, 255),
        isRemote: Boolean(raw.isRemote),
        salaryText: raw.salaryText?.slice(0, 180) ?? null,
        salaryMin: raw.salaryMin ?? null,
        salaryMax: raw.salaryMax ?? null,
        currency: raw.currency?.slice(0, 16) ?? null,
        description: raw.description ?? '',
        applyUrl: raw.applyUrl.slice(0, 1024),
        postedAt: raw.postedAt,
        supportsAssistedApply: raw.supportsAssistedApply,
        platformCategory: category,
        rawPayload: raw.rawPayload ?? null,
      });

      const saved = await this.jobsRepository.save(job);
      insertedCount += 1;
      insertedJobs.push(saved);
    }

    return { insertedCount, deduplicatedCount, insertedJobs };
  }

  async findRecentTopJobsForDigest(limit = 5): Promise<Job[]> {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
    return this.jobsRepository.find({
      where: { postedAt: MoreThanOrEqual(cutoff) },
      order: { postedAt: 'DESC' },
      take: limit,
    });
  }

  async countByCompanyId(companyId: string): Promise<number> {
    return this.jobsRepository.count({ where: { companyId } });
  }

  private resolvePlatformCategory(source: string): JobPlatformCategory {
    if (['greenhouse', 'lever', 'workable', 'ashby', 'smartrecruiters'].includes(source)) {
      return JobPlatformCategory.ATS;
    }
    if (source === 'json_ld') return JobPlatformCategory.JSON_LD;
    return JobPlatformCategory.API;
  }

  private buildExternalBoardLinks(query: string): ExternalBoardLinkDto[] {
    const encoded = encodeURIComponent(query);
    return [
      {
        platform: 'LinkedIn',
        url: `https://www.linkedin.com/jobs/search/?keywords=${encoded}&f_TPR=r86400`,
        note: 'No public API — open directly in your browser and use Copy Pack to paste your tailored resume.',
      },
      {
        platform: 'Naukri',
        url: `https://www.naukri.com/${encodeURIComponent(query.toLowerCase().replace(/\s+/g, '-'))}-jobs?jobAge=1`,
        note: 'No public API — open directly in your browser and use Copy Pack to paste your tailored resume.',
      },
    ];
  }

  private toJobItemDto(
    job: Job,
    profile: Awaited<ReturnType<ProfilesService['ensureProfileForUser']>>,
    resumeData: Parameters<typeof computeMatchScore>[2],
  ): JobItemDto {
    const match = computeMatchScore(job, profile, resumeData);
    return {
      id: job.id,
      externalId: job.externalId,
      source: job.source,
      title: job.title,
      company: job.company,
      location: job.location,
      isRemote: job.isRemote,
      salaryText: job.salaryText,
      description: job.description,
      applyUrl: job.applyUrl,
      postedAt: job.postedAt.toISOString(),
      supportsAssistedApply: job.supportsAssistedApply,
      platformCategory: job.platformCategory,
      matchScore: match.score,
      matchedKeywords: match.matchedKeywords,
      missingKeywords: match.missingKeywords,
      matchReasons: match.reasons,
    };
  }
}
