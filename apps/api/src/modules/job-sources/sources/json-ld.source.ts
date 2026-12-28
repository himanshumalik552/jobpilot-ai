import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import robotsParser from 'robots-parser';
import { isForbiddenScrapeHost, safeFetch } from '../../../common/utils/url-safety';
import type { EnvConfig } from '../../../config/env.validation';
import type {
  JobSource,
  JobSourceQuery,
  RawJobPosting,
} from '../interfaces/job-source.interface';
import { detectRemote, safeDate, stripHtml } from '../utils/normalize.util';

const USER_AGENT = 'JobPilotAIBot/1.0 (+https://jobpilot.local)';

@Injectable()
export class JsonLdJobSource implements JobSource {
  readonly sourceName = 'json_ld';
  private readonly logger = new Logger(JsonLdJobSource.name);

  constructor(private readonly config: ConfigService<EnvConfig, true>) {}

  isConfigured(): boolean {
    return this.getUrls().length > 0;
  }

  getUrls(): string[] {
    return this.config
      .get('JSON_LD_CAREER_URLS', { infer: true })
      .split(',')
      .map((u) => u.trim())
      .filter(Boolean);
  }

  async fetchJobs(_query: JobSourceQuery): Promise<RawJobPosting[]> {
    const results: RawJobPosting[] = [];
    for (const url of this.getUrls()) {
      try {
        results.push(...(await this.fetchCareerPage(url)));
      } catch (err) {
        this.logger.warn(`JSON-LD fetch skipped for ${url}: ${(err as Error).message}`);
      }
    }
    return results;
  }

  async isAllowedByRobots(pageUrl: string): Promise<boolean> {
    const parsed = new URL(pageUrl);
    if (isForbiddenScrapeHost(parsed.hostname)) {
      return false;
    }
    const robotsUrl = `${parsed.origin}/robots.txt`;
    try {
      const res = await safeFetch(robotsUrl, {
        headers: { 'User-Agent': USER_AGENT },
        timeoutMs: 6_000,
      });
      if (!res.ok) {
        // Missing robots.txt (404) permits standard crawl of published JSON-LD.
        return res.status === 404;
      }
      const txt = await res.text();
      const robots = robotsParser(robotsUrl, txt);
      return robots.isAllowed(pageUrl, USER_AGENT) !== false;
    } catch {
      return false;
    }
  }

  async fetchCareerPage(pageUrl: string, fallbackCompany?: string): Promise<RawJobPosting[]> {
    const allowed = await this.isAllowedByRobots(pageUrl);
    if (!allowed) {
      throw new Error(`Disallowed by robots.txt or platform policy: ${pageUrl}`);
    }

    const res = await safeFetch(pageUrl, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' },
      timeoutMs: 10_000,
    });
    if (!res.ok) {
      throw new Error(`Career page returned ${res.status}`);
    }

    const html = await res.text();
    return this.extractJobPostingsFromHtml(html, pageUrl, fallbackCompany);
  }

  extractJobPostingsFromHtml(
    html: string,
    sourceUrl: string,
    fallbackCompany?: string,
  ): RawJobPosting[] {
    const scriptRegex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
    const postings: RawJobPosting[] = [];
    let match: RegExpExecArray | null;

    while ((match = scriptRegex.exec(html)) !== null) {
      try {
        const parsed = JSON.parse(match[1].trim()) as unknown;
        const nodes = this.flattenJsonLd(parsed);
        for (const node of nodes) {
          const typeVal = node['@type'];
          const isJobPosting =
            typeVal === 'JobPosting' ||
            (Array.isArray(typeVal) && typeVal.includes('JobPosting'));
          if (!isJobPosting) continue;

          const title = String(node.title ?? '').trim();
          if (!title) continue;

          const hiringOrg = node.hiringOrganization as Record<string, unknown> | undefined;
          const company = String(hiringOrg?.name ?? fallbackCompany ?? new URL(sourceUrl).hostname);
          const loc = this.extractLocation(node.jobLocation);
          const description = stripHtml(String(node.description ?? ''));
          const applyUrl = String(node.url ?? sourceUrl);
          const identifier = node.identifier as Record<string, unknown> | string | undefined;
          const extId =
            typeof identifier === 'object' && identifier?.value
              ? String(identifier.value)
              : typeof identifier === 'string'
                ? identifier
                : `${new URL(sourceUrl).hostname}:${title}`;

          postings.push({
            externalId: extId.slice(0, 240),
            source: this.sourceName,
            title,
            company,
            location: loc,
            isRemote:
              node.jobLocationType === 'TELECOMMUTE' || detectRemote(loc, title, description),
            salaryText: null,
            description,
            applyUrl,
            postedAt: safeDate(node.datePosted as string | undefined),
            supportsAssistedApply: false,
          });
        }
      } catch {
        // Ignore malformed JSON-LD script blocks cleanly.
      }
    }

    return postings;
  }

  private flattenJsonLd(input: unknown): Array<Record<string, unknown>> {
    if (!input) return [];
    if (Array.isArray(input)) {
      return input.flatMap((item) => this.flattenJsonLd(item));
    }
    if (typeof input === 'object') {
      const obj = input as Record<string, unknown>;
      if (Array.isArray(obj['@graph'])) {
        return obj['@graph'].flatMap((item) => this.flattenJsonLd(item));
      }
      return [obj];
    }
    return [];
  }

  private extractLocation(jobLocation: unknown): string {
    const locObj = Array.isArray(jobLocation) ? jobLocation[0] : jobLocation;
    if (!locObj || typeof locObj !== 'object') return 'Unspecified';
    const address = (locObj as Record<string, unknown>).address;
    if (!address || typeof address !== 'object') return 'Unspecified';
    const addr = address as Record<string, unknown>;
    return (
      [addr.addressLocality, addr.addressRegion, addr.addressCountry].filter(Boolean).join(', ') ||
      'Unspecified'
    );
  }
}
