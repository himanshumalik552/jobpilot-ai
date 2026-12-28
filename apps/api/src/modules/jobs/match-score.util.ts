import type { Profile } from '../profiles/entities/profile.entity';
import type { ParsedResumeData } from '../resumes/entities/resume.entity';
import type { Job } from './entities/job.entity';

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'that',
  'this',
  'from',
  'will',
  'your',
  'have',
  'you',
  'are',
  'our',
  'who',
  'about',
  'role',
  'team',
  'work',
  'experience',
  'years',
  'required',
  'preferred',
  'strong',
  'skills',
  'ability',
  'build',
  'building',
  'using',
  'into',
  'more',
  'than',
]);

export const TRACKED_TECH_TERMS = [
  'typescript',
  'javascript',
  'react',
  'next.js',
  'angular',
  'vue',
  'node.js',
  'nestjs',
  'express',
  'python',
  'django',
  'fastapi',
  'java',
  'spring',
  'golang',
  'rust',
  'postgresql',
  'postgres',
  'mysql',
  'mongodb',
  'redis',
  'graphql',
  'rest',
  'docker',
  'kubernetes',
  'aws',
  'gcp',
  'azure',
  'terraform',
  'ci/cd',
  'git',
  'jest',
  'vitest',
  'playwright',
  'cypress',
  'typeorm',
  'prisma',
  'material ui',
  'tailwind',
  'vite',
  'sql',
  'microservices',
  'kafka',
  'linux',
];

export interface MatchScoreResult {
  score: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  reasons: string[];
}

export function extractKeywordsFromText(text: string): string[] {
  const lower = text.toLowerCase();
  const foundTech = TRACKED_TECH_TERMS.filter((term) => {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escaped}\\b`, 'i').test(lower);
  });

  if (foundTech.length >= 6) {
    return foundTech;
  }

  const tokens = lower
    .replace(/[^a-z0-9.+#/-]+/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 4 && !STOP_WORDS.has(token));

  const counts = new Map<string, number>();
  for (const token of tokens) {
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }
  const extra = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([word]) => word);

  return Array.from(new Set([...foundTech, ...extra]));
}

export function computeMatchScore(
  job: Pick<Job, 'title' | 'description' | 'location' | 'isRemote' | 'salaryMax'>,
  profile: Profile | null,
  resume: ParsedResumeData | null,
): MatchScoreResult {
  const jobText = `${job.title} ${job.description}`;
  const jobKeywords = extractKeywordsFromText(jobText);

  const candidateCorpus = [
    profile?.headline ?? '',
    profile?.summary ?? '',
    ...(profile?.preferences?.targetRoles ?? []),
    resume?.summary ?? '',
    ...(resume?.skills ?? []),
    ...(resume?.experience?.flatMap((e) => [e.title, ...e.bullets]) ?? []),
    ...(resume?.projects?.map((p) => `${p.name} ${p.description} ${(p.technologies ?? []).join(' ')}`) ??
      []),
  ]
    .join(' ')
    .toLowerCase();

  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];

  for (const kw of jobKeywords) {
    if (candidateCorpus.includes(kw.toLowerCase())) {
      matchedKeywords.push(kw);
    } else {
      missingKeywords.push(kw);
    }
  }

  const reasons: string[] = [];
  let score = 0;

  // Keyword overlap: up to 55 points
  if (jobKeywords.length > 0 && candidateCorpus.trim().length > 0) {
    const ratio = matchedKeywords.length / jobKeywords.length;
    const kwPoints = Math.round(ratio * 55);
    score += kwPoints;
    reasons.push(`Matched ${matchedKeywords.length} of ${jobKeywords.length} role keywords`);
  } else {
    score += 20;
    reasons.push('Upload a resume to unlock precise keyword matching');
  }

  // Role title match: up to 20 points
  const targetRoles = profile?.preferences?.targetRoles ?? [];
  if (targetRoles.length > 0) {
    const titleLower = job.title.toLowerCase();
    const roleHit = targetRoles.some((role) =>
      role
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length > 2)
        .some((w) => titleLower.includes(w)),
    );
    if (roleHit) {
      score += 20;
      reasons.push('Title matches your target role preferences');
    }
  } else {
    score += 10;
  }

  // Location / remote preference: up to 15 points
  const prefLocations = profile?.preferences?.locations ?? [];
  const workModes = profile?.preferences?.workModes ?? [];
  if (job.isRemote && (workModes.length === 0 || workModes.includes('remote'))) {
    score += 15;
    reasons.push('Matches remote preference');
  } else if (
    prefLocations.length > 0 &&
    prefLocations.some((loc) => job.location.toLowerCase().includes(loc.toLowerCase()))
  ) {
    score += 15;
    reasons.push(`Location matches ${job.location}`);
  } else if (prefLocations.length === 0) {
    score += 8;
  }

  // Salary compatibility: up to 10 points
  const minSalary = profile?.preferences?.minSalary ?? null;
  if (!minSalary || !job.salaryMax || Number(job.salaryMax) >= minSalary) {
    score += 10;
  }

  return {
    score: Math.max(0, Math.min(100, score)),
    matchedKeywords: matchedKeywords.slice(0, 20),
    missingKeywords: missingKeywords.slice(0, 20),
    reasons,
  };
}
