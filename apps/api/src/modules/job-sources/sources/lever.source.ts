import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvConfig } from '../../../config/env.validation';
import type {
  JobSource,
  JobSourceQuery,
  RawJobPosting,
} from '../interfaces/job-source.interface';
import { detectRemote, parseAtsBoardConfig, safeDate, stripHtml } from '../utils/normalize.util';

interface LeverPosting {
  id: string;
  text: string;
  hostedUrl: string;
  createdAt?: number;
  descriptionPlain?: string;
  description?: string;
  categories?: {
    location?: string;
    team?: string;
  };
}

@Injectable()
export class LeverJobSource implements JobSource {
  readonly sourceName = 'lever';

  constructor(private readonly config: ConfigService<EnvConfig, true>) {}

  isConfigured(): boolean {
    return this.getBoardTokens().length > 0;
  }

  getBoardTokens(): string[] {
    return parseAtsBoardConfig(this.config.get('PUBLIC_ATS_BOARDS', { infer: true }))
      .filter((entry) => entry.type === 'lever')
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
    const url = `https://api.lever.co/v0/postings/${encodeURIComponent(companySlug)}?mode=json`;
    const res = await fetch(url, { signal: AbortSignal.timeout(12_000) });
    if (!res.ok) {
      throw new Error(`Lever board "${companySlug}" returned ${res.status}`);
    }
    const postings = (await res.json()) as LeverPosting[];
    const displayCompany = companyName ?? companySlug;
    return postings.map((job) => {
      const location = job.categories?.location ?? 'Unspecified';
      const description = job.descriptionPlain ?? stripHtml(job.description ?? '');
      return {
        externalId: `${companySlug}:${job.id}`,
        source: this.sourceName,
        title: job.text,
        company: displayCompany,
        location,
        isRemote: detectRemote(location, job.text, description),
        salaryText: null,
        description,
        applyUrl: job.hostedUrl,
        postedAt: safeDate(job.createdAt),
        supportsAssistedApply: true,
      };
    });
  }
}
