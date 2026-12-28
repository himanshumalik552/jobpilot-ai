import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvConfig } from '../../../config/env.validation';
import type {
  JobSource,
  JobSourceQuery,
  RawJobPosting,
} from '../interfaces/job-source.interface';
import { detectRemote, parseAtsBoardConfig, safeDate } from '../utils/normalize.util';

interface WorkableJob {
  id: number | string;
  shortcode?: string;
  title: string;
  remote?: boolean;
  published?: string;
  location?: { city?: string; country?: string };
}

@Injectable()
export class WorkableJobSource implements JobSource {
  readonly sourceName = 'workable';

  constructor(private readonly config: ConfigService<EnvConfig, true>) {}

  isConfigured(): boolean {
    return this.getBoardTokens().length > 0;
  }

  getBoardTokens(): string[] {
    return parseAtsBoardConfig(this.config.get('PUBLIC_ATS_BOARDS', { infer: true }))
      .filter((entry) => entry.type === 'workable')
      .map((entry) => entry.identifier);
  }

  async fetchJobs(_query: JobSourceQuery): Promise<RawJobPosting[]> {
    const results: RawJobPosting[] = [];
    for (const token of this.getBoardTokens()) {
      results.push(...(await this.fetchBoard(token)));
    }
    return results;
  }

  async fetchBoard(account: string, companyName?: string): Promise<RawJobPosting[]> {
    const url = `https://apply.workable.com/api/v3/accounts/${encodeURIComponent(account)}/jobs`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(12_000),
      body: JSON.stringify({ query: '', location: [], department: [], worktype: [], remote: [] }),
    });
    if (!res.ok) {
      throw new Error(`Workable board "${account}" returned ${res.status}`);
    }
    const data = (await res.json()) as { results?: WorkableJob[] };
    const displayCompany = companyName ?? account;
    return (data.results ?? []).map((job) => {
      const location =
        [job.location?.city, job.location?.country].filter(Boolean).join(', ') ||
        (job.remote ? 'Remote' : 'Unspecified');
      const applyUrl = job.shortcode
        ? `https://apply.workable.com/${encodeURIComponent(account)}/j/${encodeURIComponent(job.shortcode)}/`
        : `https://apply.workable.com/${encodeURIComponent(account)}/`;
      return {
        externalId: `${account}:${job.shortcode ?? job.id}`,
        source: this.sourceName,
        title: job.title,
        company: displayCompany,
        location,
        isRemote: Boolean(job.remote) || detectRemote(location, job.title),
        salaryText: null,
        description: `${job.title} at ${displayCompany} (${location}). Open the official Workable posting for full description.`,
        applyUrl,
        postedAt: safeDate(job.published),
        supportsAssistedApply: true,
      };
    });
  }
}
