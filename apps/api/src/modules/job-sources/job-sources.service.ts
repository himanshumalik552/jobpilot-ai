import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { JobSourceLog, JobSourceLogStatus } from './entities/job-source-log.entity';
import type { JobSource, JobSourceQuery, RawJobPosting } from './interfaces/job-source.interface';
import { AdzunaJobSource } from './sources/adzuna.source';
import { AshbyJobSource } from './sources/ashby.source';
import { GreenhouseJobSource } from './sources/greenhouse.source';
import { JoobleJobSource } from './sources/jooble.source';
import { JSearchJobSource } from './sources/jsearch.source';
import { JsonLdJobSource } from './sources/json-ld.source';
import { LeverJobSource } from './sources/lever.source';
import { SmartRecruitersJobSource } from './sources/smartrecruiters.source';
import { WorkableJobSource } from './sources/workable.source';

export interface SourceFetchOutcome {
  source: string;
  status: JobSourceLogStatus;
  jobs: RawJobPosting[];
  durationMs: number;
  errorMessage: string | null;
}

@Injectable()
export class JobSourcesService {
  private readonly logger = new Logger(JobSourcesService.name);
  private readonly sources: JobSource[];

  constructor(
    adzuna: AdzunaJobSource,
    jooble: JoobleJobSource,
    jsearch: JSearchJobSource,
    public readonly greenhouse: GreenhouseJobSource,
    public readonly lever: LeverJobSource,
    public readonly workable: WorkableJobSource,
    public readonly ashby: AshbyJobSource,
    public readonly smartrecruiters: SmartRecruitersJobSource,
    public readonly jsonLd: JsonLdJobSource,
    @InjectRepository(JobSourceLog)
    private readonly logRepository: Repository<JobSourceLog>,
  ) {
    this.sources = [
      adzuna,
      jooble,
      jsearch,
      greenhouse,
      lever,
      workable,
      ashby,
      smartrecruiters,
      jsonLd,
    ];
  }

  getSourceStatuses() {
    return this.sources.map((source) => ({
      source: source.sourceName,
      configured: source.isConfigured(),
    }));
  }

  async getRecentLogs(limit = 30): Promise<JobSourceLog[]> {
    return this.logRepository.find({
      order: { ranAt: 'DESC' },
      take: limit,
    });
  }

  async fetchAll(query: JobSourceQuery): Promise<SourceFetchOutcome[]> {
    const outcomes: SourceFetchOutcome[] = [];
    for (const source of this.sources) {
      const startedAt = Date.now();
      if (!source.isConfigured()) {
        outcomes.push({
          source: source.sourceName,
          status: JobSourceLogStatus.SKIPPED,
          jobs: [],
          durationMs: 0,
          errorMessage: 'Source credentials or board identifiers not configured',
        });
        continue;
      }

      try {
        const jobs = await source.fetchJobs(query);
        outcomes.push({
          source: source.sourceName,
          status: JobSourceLogStatus.SUCCESS,
          jobs,
          durationMs: Date.now() - startedAt,
          errorMessage: null,
        });
      } catch (err) {
        const message = (err as Error).message ?? 'Unknown fetch error';
        this.logger.warn(`Job source ${source.sourceName} failed: ${message}`);
        outcomes.push({
          source: source.sourceName,
          status: JobSourceLogStatus.ERROR,
          jobs: [],
          durationMs: Date.now() - startedAt,
          errorMessage: message.slice(0, 500),
        });
      }
    }
    return outcomes;
  }

  async recordLog(params: {
    source: string;
    status: JobSourceLogStatus;
    fetchedCount: number;
    insertedCount: number;
    deduplicatedCount: number;
    durationMs: number;
    errorMessage?: string | null;
  }): Promise<void> {
    const log = this.logRepository.create({
      source: params.source,
      status: params.status,
      fetchedCount: params.fetchedCount,
      insertedCount: params.insertedCount,
      deduplicatedCount: params.deduplicatedCount,
      durationMs: params.durationMs,
      errorMessage: params.errorMessage ?? null,
    });
    await this.logRepository.save(log);
  }
}
