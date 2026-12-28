import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvConfig } from '../../../config/env.validation';
import type {
  JobSource,
  JobSourceQuery,
  RawJobPosting,
} from '../interfaces/job-source.interface';
import { detectRemote, safeDate, stripHtml } from '../utils/normalize.util';

interface JSearchJob {
  job_id?: string;
  job_title?: string;
  employer_name?: string;
  job_city?: string;
  job_country?: string;
  job_is_remote?: boolean;
  job_description?: string;
  job_apply_link?: string;
  job_posted_at_datetime_utc?: string;
  job_min_salary?: number | null;
  job_max_salary?: number | null;
  job_salary_currency?: string | null;
}

@Injectable()
export class JSearchJobSource implements JobSource {
  readonly sourceName = 'jsearch';

  constructor(private readonly config: ConfigService<EnvConfig, true>) {}

  isConfigured(): boolean {
    return Boolean(this.config.get('JSEARCH_RAPIDAPI_KEY', { infer: true }));
  }

  async fetchJobs(query: JobSourceQuery): Promise<RawJobPosting[]> {
    const apiKey = this.config.get('JSEARCH_RAPIDAPI_KEY', { infer: true });
    const host = this.config.get('JSEARCH_RAPIDAPI_HOST', { infer: true });
    if (!apiKey) return [];

    const searchText = [
      query.keywords?.join(' ') || 'software engineer',
      query.locations?.[0] ? `in ${query.locations[0]}` : '',
    ]
      .filter(Boolean)
      .join(' ');

    const datePosted =
      (query.postedWithinDays ?? 1) <= 1
        ? 'today'
        : (query.postedWithinDays ?? 7) <= 3
          ? '3days'
          : 'week';

    const url = new URL(`https://${host}/search`);
    url.searchParams.set('query', searchText);
    url.searchParams.set('page', '1');
    url.searchParams.set('num_pages', '1');
    url.searchParams.set('date_posted', datePosted);

    const res = await fetch(url.toString(), {
      headers: {
        'x-rapidapi-key': apiKey,
        'x-rapidapi-host': host,
      },
      signal: AbortSignal.timeout(12_000),
    });

    if (!res.ok) {
      throw new Error(`JSearch API returned ${res.status}`);
    }

    const data = (await res.json()) as { data?: JSearchJob[] };
    return (data.data ?? []).map((item, idx) => {
      const location =
        [item.job_city, item.job_country].filter(Boolean).join(', ') ||
        (item.job_is_remote ? 'Remote' : 'Unspecified');
      const title = item.job_title ?? 'Untitled role';
      const description = stripHtml(item.job_description ?? '');
      const salaryText =
        item.job_min_salary || item.job_max_salary
          ? `${item.job_salary_currency ?? ''} ${item.job_min_salary ?? ''}${item.job_max_salary ? ` - ${item.job_max_salary}` : ''}`.trim()
          : null;
      return {
        externalId: item.job_id ?? `jsearch-${idx}`,
        source: this.sourceName,
        title,
        company: item.employer_name ?? 'Unknown Company',
        location,
        isRemote: Boolean(item.job_is_remote) || detectRemote(location, title, description),
        salaryText,
        salaryMin: item.job_min_salary ?? null,
        salaryMax: item.job_max_salary ?? null,
        currency: item.job_salary_currency ?? null,
        description,
        applyUrl: item.job_apply_link ?? '',
        postedAt: safeDate(item.job_posted_at_datetime_utc),
        supportsAssistedApply: false,
      };
    });
  }
}
