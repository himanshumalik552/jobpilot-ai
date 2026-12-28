import { createHash } from 'crypto';

export function stripHtml(input: string | undefined | null): string {
  if (!input) return '';
  return input
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeTextKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function buildJobDedupeKey(company: string, title: string, location: string): string {
  const composite = `${normalizeTextKey(company)}|${normalizeTextKey(title)}|${normalizeTextKey(location)}`;
  return createHash('sha256').update(composite).digest('hex');
}

export function safeDate(value: string | number | Date | undefined | null): Date {
  if (!value) return new Date();
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

export function parseAtsBoardConfig(raw: string): Array<{ type: string; identifier: string }> {
  if (!raw?.trim()) return [];
  return raw
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const idx = entry.indexOf(':');
      if (idx === -1) return null;
      const type = entry.slice(0, idx).trim().toLowerCase();
      const identifier = entry.slice(idx + 1).trim();
      return type && identifier ? { type, identifier } : null;
    })
    .filter((item): item is { type: string; identifier: string } => item !== null);
}

export function detectRemote(location: string, title = '', description = ''): boolean {
  const hay = `${location} ${title} ${description.slice(0, 400)}`.toLowerCase();
  return /\b(remote|work from home|wfh|distributed|anywhere)\b/.test(hay);
}
