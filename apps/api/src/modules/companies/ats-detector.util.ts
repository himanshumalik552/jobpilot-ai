import { AtsType } from './entities/company.entity';

export interface DetectedAts {
  atsType: AtsType;
  atsIdentifier: string | null;
}

export function slugifyCompanyName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export function detectAtsFromUrl(rawUrl: string | null | undefined): DetectedAts {
  if (!rawUrl) return { atsType: AtsType.UNKNOWN, atsIdentifier: null };
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { atsType: AtsType.UNKNOWN, atsIdentifier: null };
  }

  const host = parsed.hostname.toLowerCase();
  const segments = parsed.pathname.split('/').filter(Boolean);

  if (host.includes('greenhouse.io') && segments[0]) {
    return { atsType: AtsType.GREENHOUSE, atsIdentifier: segments[0] };
  }
  if (host.includes('lever.co') && segments[0]) {
    return { atsType: AtsType.LEVER, atsIdentifier: segments[0] };
  }
  if (host.includes('workable.com') && segments[0]) {
    return { atsType: AtsType.WORKABLE, atsIdentifier: segments[0] };
  }
  if (host.includes('ashbyhq.com') && segments[0]) {
    return { atsType: AtsType.ASHBY, atsIdentifier: segments[0] };
  }
  if (host.includes('smartrecruiters.com') && segments[0]) {
    return { atsType: AtsType.SMARTRECRUITERS, atsIdentifier: segments[0] };
  }

  return { atsType: AtsType.UNKNOWN, atsIdentifier: null };
}
