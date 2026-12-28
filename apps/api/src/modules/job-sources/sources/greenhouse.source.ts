import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvConfig } from '../../../config/env.validation';
import type {
  JobSource,
  JobSourceQuery,
  RawJobPosting,
} from '../interfaces/job-source.interface';
import { detectRemote, parseAtsBoardConfig, safeDate, stripHtml } from '../utils/normalize.util';

interface GreenhouseJob {
  id: number;
  title: string;
  absolute_url: string;
  updated_at?: string;
  location?: { name?: string };
  content?: string;
}

@Injectable()
export class GreenhouseJobSource implements JobSource {
  readonly sourceName = 'greenhouse';

  constructor(private readonly config: ConfigService<EnvConfig, true>) {}

  isConfigured(): boolean {
    return this.getBoardTokens().length > 0;
  }

  getBoardTokens(): string[] {
    return parseAtsBoardConfig(this.config.get('PUBLIC_ATS_BOARDS', { infer: true }))
      .filter((entry) => entry.type === 'greenhouse')
      .map((entry) => entry.identifier);
  }

  async fetchJobs(_query: JobSourceQuery): Promise<RawJobPosting[]> {
    const tokens = this.getBoardTokens();
    const results: RawJobPosting[] = [];
    for (const token of tokens) {
      const jobs = await this.fetchBoard(token);
      results.push(...jobs);
    }
    return results;
  }

  async fetchBoard(boardToken: string, companyName?: string): Promise<RawJobPosting[]> {
    const url = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(boardToken)}/jobs?content=true`;
    const res = await fetch(url, { signal: AbortSignal.timeout(12_000) });
    if (!res.ok) {
      throw new Error(`Greenhouse board "${boardToken}" returned ${res.status}`);
    }
    const data = (await res.json()) as { jobs?: GreenhouseJob[] };
    const displayCompany = companyName ?? boardToken;
    return (data.jobs ?? []).map((job) => {
      const location = job.location?.name ?? 'Unspecified';
      const description = stripHtml(job.content ?? '');
      return {
        externalId: `${boardToken}:${job.id}`,
        source: this.sourceName,
        title: job.title,
        company: displayCompany,
        location,
        isRemote: detectRemote(location, job.title, description),
        salaryText: null,
        description,
        applyUrl: job.absolute_url,
        postedAt: safeDate(job.updated_at),
        supportsAssistedApply: true,
      };
    });
  }
}
