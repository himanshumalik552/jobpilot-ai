import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvConfig } from '../../../config/env.validation';
import type {
  JobSource,
  JobSourceQuery,
  RawJobPosting,
} from '../interfaces/job-source.interface';
import { detectRemote, parseAtsBoardConfig, safeDate } from '../utils/normalize.util';

interface SmartRecruitersPosting {
  id: string;
  name: string;
  releasedDate?: string;
  ref?: string;
  company?: { name?: string };
  location?: { city?: string; country?: string; remote?: boolean };
}

@Injectable()
export class SmartRecruitersJobSource implements JobSource {
  readonly sourceName = 'smartrecruiters';

  constructor(private readonly config: ConfigService<EnvConfig, true>) {}

  isConfigured(): boolean {
    return this.getBoardTokens().length > 0;
  }

  getBoardTokens(): string[] {
    return parseAtsBoardConfig(this.config.get('PUBLIC_ATS_BOARDS', { infer: true }))
      .filter((entry) => entry.type === 'smartrecruiters')
      .map((entry) => entry.identifier);
  }

  async fetchJobs(_query: JobSourceQuery): Promise<RawJobPosting[]> {
    const results: RawJobPosting[] = [];
    for (const token of this.getBoardTokens()) {
      results.push(...(await this.fetchBoard(token)));
    }
    return results;
  }

  async fetchBoard(companyIdentifier: string, companyName?: string): Promise<RawJobPosting[]> {
    const url = `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(companyIdentifier)}/postings?limit=50`;
    const res = await fetch(url, { signal: AbortSignal.timeout(12_000) });
    if (!res.ok) {
      throw new Error(`SmartRecruiters board "${companyIdentifier}" returned ${res.status}`);
    }
    const data = (await res.json()) as { content?: SmartRecruitersPosting[] };
    const displayCompany = companyName ?? companyIdentifier;
    return (data.content ?? []).map((job) => {
      const location =
        [job.location?.city, job.location?.country].filter(Boolean).join(', ') ||
        (job.location?.remote ? 'Remote' : 'Unspecified');
      return {
        externalId: `${companyIdentifier}:${job.id}`,
        source: this.sourceName,
        title: job.name,
        company: job.company?.name ?? displayCompany,
        location,
        isRemote: Boolean(job.location?.remote) || detectRemote(location, job.name),
        salaryText: null,
        description: `${job.name} at ${job.company?.name ?? displayCompany} (${location}).`,
        applyUrl: `https://jobs.smartrecruiters.com/${encodeURIComponent(companyIdentifier)}/${encodeURIComponent(job.id)}`,
        postedAt: safeDate(job.releasedDate),
        supportsAssistedApply: true,
      };
    });
  }
}
