import type { ParsedResumeData } from './entities/resume.entity';

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
const PHONE_RE = /(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{3,5}\)?[\s-]?)?\d{3,5}[\s-]?\d{4}/;
const LINKEDIN_RE = /https?:\/\/(?:www\.)?linkedin\.com\/in\/[^\s,;)]+/i;
const GITHUB_RE = /https?:\/\/(?:www\.)?github\.com\/[^\s,;)]+/i;

const KNOWN_SKILL_TERMS = [
  'javascript',
  'typescript',
  'react',
  'node.js',
  'nestjs',
  'express',
  'python',
  'java',
  'go',
  'golang',
  'rust',
  'sql',
  'postgresql',
  'mysql',
  'mongodb',
  'redis',
  'docker',
  'kubernetes',
  'aws',
  'gcp',
  'azure',
  'graphql',
  'rest',
  'html',
  'css',
  'tailwind',
  'material ui',
  'vite',
  'next.js',
  'git',
  'ci/cd',
  'terraform',
  'jest',
  'vitest',
  'playwright',
  'cypress',
  'typeorm',
  'prisma',
];

export function fallbackParseResumeText(rawText: string): ParsedResumeData {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const email = rawText.match(EMAIL_RE)?.[0];
  const phone = rawText.match(PHONE_RE)?.[0];
  const linkedinUrl = rawText.match(LINKEDIN_RE)?.[0];
  const githubUrl = rawText.match(GITHUB_RE)?.[0];
  const lower = rawText.toLowerCase();

  // Only keep skills explicitly present in the uploaded text.
  const skills = KNOWN_SKILL_TERMS.filter((term) => {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escaped}\\b`, 'i').test(lower);
  });

  const firstCandidateName =
    lines.find((line) => line.length >= 3 && line.length <= 60 && !line.includes('@') && !/\d{4}/.test(line)) ??
    undefined;

  const summaryLines = lines
    .slice(1, 5)
    .filter((line) => line.length > 25 && !EMAIL_RE.test(line))
    .join(' ');

  return {
    contact: {
      fullName: firstCandidateName,
      email,
      phone,
      linkedinUrl,
      githubUrl,
    },
    summary: summaryLines.slice(0, 600),
    skills,
    experience: [],
    education: [],
    projects: [],
    certifications: [],
  };
}

export function resumeDataToPlainText(data: ParsedResumeData): string {
  const sections: string[] = [];
  const c = data.contact ?? {};
  const headerLines = [
    c.fullName,
    [c.email, c.phone, c.location].filter(Boolean).join(' | '),
    [c.linkedinUrl, c.githubUrl, c.portfolioUrl].filter(Boolean).join(' | '),
  ].filter(Boolean);
  if (headerLines.length) sections.push(headerLines.join('\n'));

  if (data.summary?.trim()) {
    sections.push(`SUMMARY\n${data.summary.trim()}`);
  }
  if (data.skills?.length) {
    sections.push(`SKILLS\n${data.skills.join(', ')}`);
  }
  if (data.experience?.length) {
    const expBlocks = data.experience.map((item) => {
      const heading = [item.title, item.company, item.location].filter(Boolean).join(' — ');
      const dates = [item.startDate, item.endDate].filter(Boolean).join(' - ');
      const bullets = (item.bullets ?? []).map((b) => `- ${b}`).join('\n');
      return [dates ? `${heading} (${dates})` : heading, bullets].filter(Boolean).join('\n');
    });
    sections.push(`EXPERIENCE\n${expBlocks.join('\n\n')}`);
  }
  if (data.projects?.length) {
    const projBlocks = data.projects.map((item) => {
      const tech = item.technologies?.length ? ` [${item.technologies.join(', ')}]` : '';
      return `${item.name}${tech}\n${item.description}`;
    });
    sections.push(`PROJECTS\n${projBlocks.join('\n\n')}`);
  }
  if (data.education?.length) {
    const eduBlocks = data.education.map((item) => {
      const line = [item.degree, item.field, item.institution].filter(Boolean).join(' — ');
      const dates = [item.startDate, item.endDate].filter(Boolean).join(' - ');
      return dates ? `${line} (${dates})` : line;
    });
    sections.push(`EDUCATION\n${eduBlocks.join('\n')}`);
  }
  if (data.certifications?.length) {
    const certLines = data.certifications.map((item) =>
      [item.name, item.issuer, item.date].filter(Boolean).join(' — '),
    );
    sections.push(`CERTIFICATIONS\n${certLines.join('\n')}`);
  }

  return sections.join('\n\n');
}
