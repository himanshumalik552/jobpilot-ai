import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { isForbiddenScrapeHost } from '../../common/utils/url-safety';
import type { EnvConfig } from '../../config/env.validation';
import { AiService } from '../ai/ai.service';
import type { RawJobPosting } from '../job-sources/interfaces/job-source.interface';
import { JobSourcesService } from '../job-sources/job-sources.service';
import { JobsService } from '../jobs/jobs.service';
import { NotificationType } from '../notifications/entities/notification.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { detectAtsFromUrl, slugifyCompanyName } from './ats-detector.util';
import type { CompanyResponseDto, DiscoverCompanyResponseDto } from './dto/company.dto';
import { AtsType, Company } from './entities/company.entity';
import { FollowedCompany } from './entities/followed-company.entity';

interface SearchResultItem {
  title: string;
  url: string;
  snippet: string;
}

@Injectable()
export class CompaniesService {
  private readonly logger = new Logger(CompaniesService.name);

  constructor(
    @InjectRepository(Company)
    private readonly companiesRepository: Repository<Company>,
    @InjectRepository(FollowedCompany)
    private readonly followedRepository: Repository<FollowedCompany>,
    private readonly config: ConfigService<EnvConfig, true>,
    private readonly aiService: AiService,
    private readonly jobSourcesService: JobSourcesService,
    private readonly jobsService: JobsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async listCompanies(userId: string): Promise<CompanyResponseDto[]> {
    const [companies, follows] = await Promise.all([
      this.companiesRepository.find({ order: { updatedAt: 'DESC' } }),
      this.followedRepository.find({ where: { userId } }),
    ]);
    const followedSet = new Set(follows.map((f) => f.companyId));
    return Promise.all(companies.map((c) => this.toDto(c, followedSet.has(c.id))));
  }

  async listFollowed(userId: string): Promise<CompanyResponseDto[]> {
    const follows = await this.followedRepository.find({
      where: { userId },
      relations: { company: true },
      order: { createdAt: 'DESC' },
    });
    return Promise.all(follows.map((f) => this.toDto(f.company, true)));
  }

  async discoverCompany(
    userId: string,
    companyName: string,
  ): Promise<DiscoverCompanyResponseDto> {
    const trimmed = companyName.trim();
    const slug = slugifyCompanyName(trimmed);
    let company = await this.companiesRepository.findOne({ where: { slug } });

    let websiteUrl: string | null = company?.websiteUrl ?? null;
    let careersUrl: string | null = company?.careersUrl ?? null;
    let atsType: AtsType = company?.atsType ?? AtsType.UNKNOWN;
    let atsIdentifier: string | null = company?.atsIdentifier ?? null;
    let discoveryMethod = 'direct-ats-probe';
    let postings: RawJobPosting[] = [];

    // 1. Optional web search API + AI careers page & ATS detection
    const searchResults = await this.searchWeb(`${trimmed} careers jobs`);
    if (searchResults.length > 0) {
      discoveryMethod = this.aiService.isConfigured() ? 'web-search+ai' : 'web-search';
      if (this.aiService.isConfigured()) {
        try {
          const detected = await this.aiService.detectCareersPage(trimmed, searchResults);
          websiteUrl = detected.websiteUrl ?? websiteUrl;
          careersUrl = detected.careersUrl ?? careersUrl;
          if (detected.atsType && detected.atsType !== 'unknown') {
            atsType = detected.atsType as AtsType;
            atsIdentifier = detected.atsIdentifier ?? slug;
          }
        } catch (err) {
          this.logger.warn(`AI careers detection failed: ${(err as Error).message}`);
        }
      }

      if (atsType === AtsType.UNKNOWN) {
        for (const item of searchResults) {
          const urlCheck = detectAtsFromUrl(item.url);
          if (urlCheck.atsType !== AtsType.UNKNOWN) {
            atsType = urlCheck.atsType;
            atsIdentifier = urlCheck.atsIdentifier;
            careersUrl = item.url;
            break;
          }
          if (!careersUrl && /careers|jobs/i.test(item.url)) {
            careersUrl = item.url;
          }
        }
      }
    }

    // 2. Try pulling from detected ATS or probing common public ATS APIs by slug
    if (atsType !== AtsType.UNKNOWN && atsIdentifier) {
      postings = await this.pullRolesForAts(atsType, atsIdentifier, trimmed, careersUrl);
    } else {
      const probed = await this.probePublicAtsBoards(slug, trimmed);
      if (probed) {
        atsType = probed.atsType;
        atsIdentifier = probed.atsIdentifier;
        careersUrl = probed.careersUrl;
        postings = probed.postings;
      } else if (careersUrl && !this.isBlockedHost(careersUrl)) {
        try {
          postings = await this.jobSourcesService.jsonLd.fetchCareerPage(careersUrl, trimmed);
          if (postings.length > 0) {
            atsType = AtsType.JSON_LD;
            atsIdentifier = careersUrl;
          }
        } catch {
          // Non-fatal if career page blocks robots.txt or lacks JSON-LD.
        }
      }
    }

    if (!company) {
      company = this.companiesRepository.create({
        name: trimmed,
        slug,
        websiteUrl,
        careersUrl,
        atsType,
        atsIdentifier,
        lastCrawledAt: new Date(),
      });
    } else {
      company.websiteUrl = websiteUrl ?? company.websiteUrl;
      company.careersUrl = careersUrl ?? company.careersUrl;
      company.atsType = atsType !== AtsType.UNKNOWN ? atsType : company.atsType;
      company.atsIdentifier = atsIdentifier ?? company.atsIdentifier;
      company.lastCrawledAt = new Date();
    }
    company = await this.companiesRepository.save(company);

    const { insertedCount } = await this.jobsService.upsertJobs(postings, company.id);
    const isFollowed = Boolean(
      await this.followedRepository.findOne({ where: { userId, companyId: company.id } }),
    );

    return {
      company: await this.toDto(company, isFollowed),
      fetchedRoles: postings.length,
      insertedRoles: insertedCount,
      discoveryMethod,
    };
  }

  async syncCompanyRoles(userId: string, companyId: string): Promise<DiscoverCompanyResponseDto> {
    const company = await this.companiesRepository.findOne({ where: { id: companyId } });
    if (!company) throw new NotFoundException('Company not found');

    const postings = await this.pullRolesForAts(
      company.atsType,
      company.atsIdentifier ?? company.slug,
      company.name,
      company.careersUrl,
    );
    company.lastCrawledAt = new Date();
    await this.companiesRepository.save(company);

    const { insertedCount } = await this.jobsService.upsertJobs(postings, company.id);

    if (insertedCount > 0) {
      const followers = await this.followedRepository.find({
        where: { companyId: company.id, alertsEnabled: true },
      });
      for (const follower of followers) {
        await this.notificationsService.create({
          userId: follower.userId,
          type: NotificationType.COMPANY_ALERT,
          title: `${insertedCount} new role${insertedCount > 1 ? 's' : ''} at ${company.name}`,
          body: `Fresh openings were pulled from ${company.name}'s official career feed.`,
          link: `/jobs?search=${encodeURIComponent(company.name)}`,
        });
      }
    }

    const isFollowed = Boolean(
      await this.followedRepository.findOne({ where: { userId, companyId: company.id } }),
    );
    return {
      company: await this.toDto(company, isFollowed),
      fetchedRoles: postings.length,
      insertedRoles: insertedCount,
      discoveryMethod: company.atsType,
    };
  }

  async followCompany(userId: string, companyId: string): Promise<CompanyResponseDto> {
    const company = await this.companiesRepository.findOne({ where: { id: companyId } });
    if (!company) throw new NotFoundException('Company not found');

    const existing = await this.followedRepository.findOne({
      where: { userId, companyId },
    });
    if (!existing) {
      await this.followedRepository.save(
        this.followedRepository.create({ userId, companyId, alertsEnabled: true }),
      );
    }
    return this.toDto(company, true);
  }

  async unfollowCompany(userId: string, companyId: string): Promise<void> {
    await this.followedRepository.delete({ userId, companyId });
  }

  private async pullRolesForAts(
    atsType: AtsType,
    identifier: string,
    companyName: string,
    careersUrl: string | null,
  ): Promise<RawJobPosting[]> {
    try {
      switch (atsType) {
        case AtsType.GREENHOUSE:
          return await this.jobSourcesService.greenhouse.fetchBoard(identifier, companyName);
        case AtsType.LEVER:
          return await this.jobSourcesService.lever.fetchBoard(identifier, companyName);
        case AtsType.WORKABLE:
          return await this.jobSourcesService.workable.fetchBoard(identifier, companyName);
        case AtsType.ASHBY:
          return await this.jobSourcesService.ashby.fetchBoard(identifier, companyName);
        case AtsType.SMARTRECRUITERS:
          return await this.jobSourcesService.smartrecruiters.fetchBoard(identifier, companyName);
        case AtsType.JSON_LD:
          if (careersUrl && !this.isBlockedHost(careersUrl)) {
            return await this.jobSourcesService.jsonLd.fetchCareerPage(careersUrl, companyName);
          }
          return [];
        default:
          return [];
      }
    } catch (err) {
      this.logger.warn(`Failed pulling ${atsType}/${identifier}: ${(err as Error).message}`);
      return [];
    }
  }

  private async probePublicAtsBoards(
    slug: string,
    companyName: string,
  ): Promise<{
    atsType: AtsType;
    atsIdentifier: string;
    careersUrl: string;
    postings: RawJobPosting[];
  } | null> {
    const candidates: Array<{
      atsType: AtsType;
      careersUrl: string;
      run: () => Promise<RawJobPosting[]>;
    }> = [
      {
        atsType: AtsType.GREENHOUSE,
        careersUrl: `https://boards.greenhouse.io/${slug}`,
        run: () => this.jobSourcesService.greenhouse.fetchBoard(slug, companyName),
      },
      {
        atsType: AtsType.LEVER,
        careersUrl: `https://jobs.lever.co/${slug}`,
        run: () => this.jobSourcesService.lever.fetchBoard(slug, companyName),
      },
      {
        atsType: AtsType.ASHBY,
        careersUrl: `https://jobs.ashbyhq.com/${slug}`,
        run: () => this.jobSourcesService.ashby.fetchBoard(slug, companyName),
      },
      {
        atsType: AtsType.WORKABLE,
        careersUrl: `https://apply.workable.com/${slug}/`,
        run: () => this.jobSourcesService.workable.fetchBoard(slug, companyName),
      },
      {
        atsType: AtsType.SMARTRECRUITERS,
        careersUrl: `https://careers.smartrecruiters.com/${slug}`,
        run: () => this.jobSourcesService.smartrecruiters.fetchBoard(slug, companyName),
      },
    ];

    for (const candidate of candidates) {
      try {
        const postings = await candidate.run();
        if (postings.length > 0) {
          return {
            atsType: candidate.atsType,
            atsIdentifier: slug,
            careersUrl: candidate.careersUrl,
            postings,
          };
        }
      } catch {
        // Expected 404 when company does not use this ATS.
      }
    }
    return null;
  }

  private async searchWeb(query: string): Promise<SearchResultItem[]> {
    const provider = this.config.get('WEB_SEARCH_PROVIDER', { infer: true });
    const braveKey = this.config.get('BRAVE_SEARCH_API_KEY', { infer: true });
    const serperKey = this.config.get('SERPER_API_KEY', { infer: true });

    try {
      if (provider === 'brave' && braveKey) {
        const url = `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=6`;
        const res = await fetch(url, {
          headers: { 'X-Subscription-Token': braveKey },
          signal: AbortSignal.timeout(8_000),
        });
        if (!res.ok) return [];
        const data = (await res.json()) as {
          web?: { results?: Array<{ title: string; url: string; description?: string }> };
        };
        return (data.web?.results ?? [])
          .filter((r) => !this.isBlockedHost(r.url))
          .map((r) => ({ title: r.title, url: r.url, snippet: r.description ?? '' }));
      }
      if (serperKey) {
        const res = await fetch('https://google.serper.dev/search', {
          method: 'POST',
          headers: {
            'X-API-KEY': serperKey,
            'Content-Type': 'application/json',
          },
          signal: AbortSignal.timeout(8_000),
          body: JSON.stringify({ q: query, num: 6 }),
        });
        if (!res.ok) return [];
        const data = (await res.json()) as {
          organic?: Array<{ title: string; link: string; snippet?: string }>;
        };
        return (data.organic ?? [])
          .filter((r) => !this.isBlockedHost(r.link))
          .map((r) => ({ title: r.title, url: r.link, snippet: r.snippet ?? '' }));
      }
    } catch (err) {
      this.logger.warn(`Web search failed: ${(err as Error).message}`);
    }
    return [];
  }

  private isBlockedHost(rawUrl: string): boolean {
    try {
      return isForbiddenScrapeHost(new URL(rawUrl).hostname);
    } catch {
      return true;
    }
  }

  private async toDto(company: Company, isFollowed: boolean): Promise<CompanyResponseDto> {
    const openRolesCount = await this.jobsService.countByCompanyId(company.id);
    return {
      id: company.id,
      name: company.name,
      slug: company.slug,
      websiteUrl: company.websiteUrl,
      careersUrl: company.careersUrl,
      atsType: company.atsType,
      atsIdentifier: company.atsIdentifier,
      openRolesCount,
      isFollowed,
      lastCrawledAt: company.lastCrawledAt ? company.lastCrawledAt.toISOString() : null,
    };
  }
}
