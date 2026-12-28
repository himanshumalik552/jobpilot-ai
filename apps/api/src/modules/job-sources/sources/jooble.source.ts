import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvConfig } from '../../../config/env.validation';
import type {
  JobSource,
  JobSourceQuery,
  RawJobPosting,
} from '../interfaces/job-source.interface';
import { detectRemote, safeDate, stripHtml } from '../utils/normalize.util';

interface JoobleJob {
  id?: string | number;
  title?: string;
  location?: string;
  snippet?: string;
  salary?: string;
  company?: string;
  link?: string;
  updated?: string;
}

@Injectable()
export class JoobleJobSource implements JobSource {
  readonly sourceName = 'jooble';

  constructor(private readonly config: ConfigService<EnvConfig, true>) {}

  isConfigured(): boolean {
    return Boolean(this.config.get('JOOBLE_API_KEY', { infer: true }));
  }

  async fetchJobs(query: JobSourceQuery): Promise<RawJobPosting[]> {
    const apiKey = this.config.get('JOOBLE_API_KEY', { infer: true });
    if (!apiKey) return [];

    const res = await fetch(`https://jooble.org/api/${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(12_000),
      body: JSON.stringify({
        keywords: query.keywords?.join(' ') || 'software engineer',
        location: query.locations?.[0] ?? '',
        ResultOnPage: String(Math.min(query.limit ?? 25, 50)),
      }),
    });

    if (!res.ok) {
      throw new Error(`Jooble API returned ${res.status}`);
    }

    const data = (await res.json()) as { jobs?: JoobleJob[] };
    return (data.jobs ?? []).map((item, idx) => {
      const location = item.location ?? 'Unspecified';
      const title = stripHtml(item.title ?? 'Untitled role');
      const description = stripHtml(item.snippet ?? '');
      return {
        externalId: String(item.id ?? item.link ?? `jooble-${idx}`),
        source: this.sourceName,
        title,
        company: item.company ?? 'Unknown Company',
        location,
        isRemote: detectRemote(location, title, description),
        salaryText: item.salary || null,
        description,
        applyUrl: item.link ?? '',
        postedAt: safeDate(item.updated),
        supportsAssistedApply: false,
      };
    });
  }
}
