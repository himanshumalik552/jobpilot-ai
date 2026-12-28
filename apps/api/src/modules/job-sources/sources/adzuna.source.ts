import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvConfig } from '../../../config/env.validation';
import type {
  JobSource,
  JobSourceQuery,
  RawJobPosting,
} from '../interfaces/job-source.interface';
import { detectRemote, safeDate, stripHtml } from '../utils/normalize.util';

interface AdzunaJob {
  id: string | number;
  title?: string;
  description?: string;
  created?: string;
  redirect_url?: string;
  salary_min?: number;
  salary_max?: number;
  company?: { display_name?: string };
  location?: { display_name?: string };
}

@Injectable()
export class AdzunaJobSource implements JobSource {
  readonly sourceName = 'adzuna';

  constructor(private readonly config: ConfigService<EnvConfig, true>) {}

  isConfigured(): boolean {
    return Boolean(
      this.config.get('ADZUNA_APP_ID', { infer: true }) &&
        this.config.get('ADZUNA_APP_KEY', { infer: true }),
    );
  }

  async fetchJobs(query: JobSourceQuery): Promise<RawJobPosting[]> {
    const appId = this.config.get('ADZUNA_APP_ID', { infer: true });
    const appKey = this.config.get('ADZUNA_APP_KEY', { infer: true });
    if (!appId || !appKey) return [];

    const country = this.config.get('ADZUNA_COUNTRY', { infer: true }) || 'in';
    const what = query.keywords?.join(' ') || 'software engineer';
    const where = query.locations?.[0] ?? '';
    const maxDays = query.postedWithinDays ?? 7;
    const limit = Math.min(query.limit ?? 25, 50);

    const url = new URL(`https://api.adzuna.com/v1/api/jobs/${encodeURIComponent(country)}/search/1`);
    url.searchParams.set('app_id', appId);
    url.searchParams.set('app_key', appKey);
    url.searchParams.set('results_per_page', String(limit));
    url.searchParams.set('what', what);
    if (where) url.searchParams.set('where', where);
    url.searchParams.set('max_days_old', String(maxDays));
    url.searchParams.set('sort_by', 'date');

    const res = await fetch(url.toString(), { signal: AbortSignal.timeout(12_000) });
    if (!res.ok) {
      throw new Error(`Adzuna API returned ${res.status}`);
    }
    const data = (await res.json()) as { results?: AdzunaJob[] };
    return (data.results ?? []).map((item) => {
      const location = item.location?.display_name ?? 'Unspecified';
      const title = stripHtml(item.title ?? 'Untitled role');
      const description = stripHtml(item.description ?? '');
      const salaryText =
        item.salary_min || item.salary_max
          ? `${item.salary_min ?? ''}${item.salary_max ? ` - ${item.salary_max}` : ''}`.trim()
          : null;
      return {
        externalId: String(item.id),
        source: this.sourceName,
        title,
        company: item.company?.display_name ?? 'Unknown Company',
        location,
        isRemote: detectRemote(location, title, description),
        salaryText,
        salaryMin: item.salary_min ?? null,
        salaryMax: item.salary_max ?? null,
        currency: country === 'in' ? 'INR' : country === 'gb' ? 'GBP' : 'USD',
        description,
        applyUrl: item.redirect_url ?? '',
        postedAt: safeDate(item.created),
        supportsAssistedApply: false,
      };
    });
  }
}
