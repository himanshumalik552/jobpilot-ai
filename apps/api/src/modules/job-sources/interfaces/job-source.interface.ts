export interface RawJobPosting {
  externalId: string;
  source: string;
  title: string;
  company: string;
  location: string;
  isRemote?: boolean;
  salaryText?: string | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  currency?: string | null;
  description: string;
  applyUrl: string;
  postedAt: Date;
  supportsAssistedApply: boolean;
  rawPayload?: Record<string, unknown>;
}

export interface JobSourceQuery {
  keywords?: string[];
  locations?: string[];
  postedWithinDays?: number;
  limit?: number;
}

export interface JobSource {
  readonly sourceName: string;
  isConfigured(): boolean;
  fetchJobs(query: JobSourceQuery): Promise<RawJobPosting[]>;
}
