import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvConfig } from '../../../config/env.validation';
import type {
  JobSource,
  JobSourceQuery,
  RawJobPosting,
} from '../interfaces/job-source.interface';
import { detectRemote, parseAtsBoardConfig, safeDate, stripHtml } from '../utils/normalize.util';

interface AshbyJob {
  id: string;
  title: string;
  location?: string;
  isRemote?: boolean;
  publishedAt?: string;
  jobUrl?: string;
  descriptionPlain?: string;
  descriptionHtml?: string;
}

@Injectable()
export class AshbyJobSource implements JobSource {
  readonly sourceName = 'ashby';

  constructor(private readonly config: ConfigService<EnvConfig, true>) {}

  isConfigured(): boolean {
    return this.getBoardTokens().length > 0;
  }

  getBoardTokens(): string[] {
    return parseAtsBoardConfig(this.config.get('PUBLIC_ATS_BOARDS', { infer: true }))
      .filter((entry) => entry.type === 'ashby')
      .map((entry) => entry.identifier);
  }

  async fetchJobs(_query: JobSourceQuery): Promise<RawJobPosting[]> {
    const results: RawJobPosting[] = [];
    for (const token of this.getBoardTokens()) {
      results.push(...(await this.fetchBoard(token)));
    }
    return results;
  }

  async fetchBoard(companySlug: string, companyName?: string): Promise<RawJobPosting[]> {
    const url = `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(companySlug)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(12_000) });
    if (!res.ok) {
      throw new Error(`Ashby board "${companySlug}" returned ${res.status}`);
    }
    const data = (await res.json()) as { jobs?: AshbyJob[] };
    const displayCompany = companyName ?? companySlug;
    return (data.jobs ?? []).map((job) => {
      const location = job.location ?? (job.isRemote ? 'Remote' : 'Unspecified');
      const description = job.descriptionPlain ?? stripHtml(job.descriptionHtml ?? '');
      return {
        externalId: `${companySlug}:${job.id}`,
        source: this.sourceName,
        title: job.title,
        company: displayCompany,
        location,
        isRemote: Boolean(job.isRemote) || detectRemote(location, job.title, description),
        salaryText: null,
        description,
        applyUrl: job.jobUrl ?? `https://jobs.ashbyhq.com/${encodeURIComponent(companySlug)}`,
        postedAt: safeDate(job.publishedAt),
        supportsAssistedApply: true,
      };
    });
  }
}
