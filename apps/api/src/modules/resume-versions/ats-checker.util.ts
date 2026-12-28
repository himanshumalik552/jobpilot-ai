import { extractKeywordsFromText } from '../jobs/match-score.util';
import type { ParsedResumeData } from '../resumes/entities/resume.entity';
import { resumeDataToPlainText } from '../resumes/resume-parser.util';
import type { AtsReport, CommonAnswerItem, TailorChangeItem } from './entities/resume-version.entity';

export function evaluateAtsScore(resume: ParsedResumeData, jobDescription: string): AtsReport {
  const plainText = resumeDataToPlainText(resume);
  const lower = plainText.toLowerCase();
  const words = plainText.split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  const targetKeywords = jobDescription.trim() ? extractKeywordsFromText(jobDescription) : [];
  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];

  for (const kw of targetKeywords) {
    if (lower.includes(kw.toLowerCase())) {
      matchedKeywords.push(kw);
    } else {
      missingKeywords.push(kw);
    }
  }

  // 1. Keyword match (0–40)
  const keywordMatchScore =
    targetKeywords.length > 0
      ? Math.round((matchedKeywords.length / targetKeywords.length) * 40)
      : 32;

  // 2. Standard headings (0–20)
  let headingsScore = 0;
  const suggestions: string[] = [];
  if (resume.contact?.email || resume.contact?.fullName) headingsScore += 4;
  else suggestions.push('Add your full name and email address in the header.');
  if (resume.summary?.trim()) headingsScore += 4;
  else suggestions.push('Add a concise Summary section tailored to the role.');
  if (resume.skills?.length >= 3) headingsScore += 4;
  else suggestions.push('List at least 3 relevant skills under Skills.');
  if (resume.experience?.length >= 1) headingsScore += 4;
  else suggestions.push('Include at least one Experience entry with impact bullets.');
  if (resume.education?.length >= 1) headingsScore += 4;
  else suggestions.push('Add your Education section with degree and institution.');

  // 3. Formatting safety (0–25)
  // Export template is guaranteed single-column, standard fonts, no tables/images/text boxes.
  let formattingSafetyScore = 25;
  if (/[\u25A0-\u25FF\u2600-\u26FF]/.test(plainText)) {
    formattingSafetyScore -= 4;
    suggestions.push('Replace decorative unicode symbols with plain hyphens or standard bullets.');
  }
  if (plainText.includes('|') && (plainText.match(/\|/g)?.length ?? 0) > 12) {
    formattingSafetyScore -= 3;
    suggestions.push('Reduce excessive pipe separators so parsers read lines sequentially.');
  }

  // 4. Length score (0–15)
  let lengthScore = 15;
  if (wordCount < 180) {
    lengthScore = 7;
    suggestions.push('Resume looks short (< 180 words). Expand experience bullets with truthful details.');
  } else if (wordCount < 300) {
    lengthScore = 11;
    suggestions.push('Consider adding concrete project or experience details (aim for 300–850 words).');
  } else if (wordCount > 1000) {
    lengthScore = 9;
    suggestions.push('Resume exceeds 1000 words. Trim older or less relevant bullets for crisp readability.');
  }

  if (missingKeywords.length > 0) {
    suggestions.push(
      `If you genuinely have experience with ${missingKeywords.slice(0, 5).join(', ')}, mention them clearly (never add skills you do not have).`,
    );
  }

  const overallScore = Math.max(
    0,
    Math.min(100, keywordMatchScore + headingsScore + formattingSafetyScore + lengthScore),
  );

  return {
    overallScore,
    keywordMatchScore,
    headingsScore,
    formattingSafetyScore,
    lengthScore,
    matchedKeywords: matchedKeywords.slice(0, 25),
    missingKeywords: missingKeywords.slice(0, 25),
    wordCount,
    suggestions,
  };
}

export function buildRuleBasedTailorChanges(
  resume: ParsedResumeData,
  jobTitle: string,
  jobDescription: string,
): TailorChangeItem[] {
  const keywords = extractKeywordsFromText(`${jobTitle} ${jobDescription}`);
  const changes: TailorChangeItem[] = [];

  if (resume.skills?.length > 1 && keywords.length > 0) {
    const matchedFirst = [...resume.skills].sort((a, b) => {
      const aHit = keywords.some((kw) => a.toLowerCase().includes(kw.toLowerCase())) ? 0 : 1;
      const bHit = keywords.some((kw) => b.toLowerCase().includes(kw.toLowerCase())) ? 0 : 1;
      return aHit - bHit;
    });
    const before = resume.skills.join(', ');
    const after = matchedFirst.join(', ');
    if (before !== after) {
      changes.push({
        id: 'skills-reorder',
        section: 'skills',
        field: 'skills',
        before,
        after,
        reason: 'Moved your existing skills that match the job description to the front.',
        status: 'pending',
      });
    }
  }

  if (resume.summary?.trim() && jobTitle.trim()) {
    const matchedExistingSkills = (resume.skills ?? [])
      .filter((s) => keywords.some((kw) => s.toLowerCase().includes(kw.toLowerCase())))
      .slice(0, 5);
    if (matchedExistingSkills.length > 0 && !resume.summary.toLowerCase().includes(jobTitle.toLowerCase())) {
      const suggested = `${resume.summary.trim()} Particularly relevant for ${jobTitle}: hands-on experience with ${matchedExistingSkills.join(', ')}.`;
      changes.push({
        id: 'summary-align',
        section: 'summary',
        field: 'summary',
        before: resume.summary.trim(),
        after: suggested,
        reason: `Highlights your existing matching skills (${matchedExistingSkills.join(', ')}) aligned with ${jobTitle}.`,
        status: 'pending',
      });
    }
  }

  return changes;
}

export function applyAcceptedChanges(
  baseResume: ParsedResumeData,
  changes: TailorChangeItem[],
): ParsedResumeData {
  const next: ParsedResumeData = {
    contact: { ...(baseResume.contact ?? {}) },
    summary: baseResume.summary ?? '',
    skills: [...(baseResume.skills ?? [])],
    experience: (baseResume.experience ?? []).map((item) => ({
      ...item,
      bullets: [...(item.bullets ?? [])],
    })),
    education: (baseResume.education ?? []).map((item) => ({ ...item })),
    projects: (baseResume.projects ?? []).map((item) => ({
      ...item,
      technologies: item.technologies ? [...item.technologies] : undefined,
    })),
    certifications: (baseResume.certifications ?? []).map((item) => ({ ...item })),
  };

  for (const change of changes) {
    if (change.status !== 'accepted') continue;
    if (change.section === 'summary') {
      next.summary = change.after;
    } else if (change.section === 'skills') {
      next.skills = change.after
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (change.section === 'experience') {
      const match = /^experience\.(\d+)\.bullets\.(\d+)$/.exec(change.field);
      if (match) {
        const expIdx = Number(match[1]);
        const bulletIdx = Number(match[2]);
        if (next.experience[expIdx]?.bullets?.[bulletIdx] !== undefined) {
          next.experience[expIdx].bullets[bulletIdx] = change.after;
        }
      }
    } else if (change.section === 'projects') {
      const match = /^projects\.(\d+)\.description$/.exec(change.field);
      if (match) {
        const projIdx = Number(match[1]);
        if (next.projects[projIdx]) {
          next.projects[projIdx].description = change.after;
        }
      }
    }
  }

  return next;
}

export function buildFallbackCoverLetterAndAnswers(params: {
  resume: ParsedResumeData;
  jobTitle: string;
  company: string;
  tone: string;
  noticePeriodDays?: number | null;
  salaryExpectation?: string | null;
}): { coverLetter: string; commonAnswers: CommonAnswerItem[] } {
  const name = params.resume.contact?.fullName ?? 'Candidate';
  const topSkills = (params.resume.skills ?? []).slice(0, 6).join(', ');
  const latestRole = params.resume.experience?.[0];

  const coverLetter = [
    `Dear Hiring Team at ${params.company || 'your company'},`,
    '',
    `I am writing to express my interest in the ${params.jobTitle || 'open'} role. ${
      latestRole
        ? `Most recently, I worked as ${latestRole.title} at ${latestRole.company}, applying practical problem-solving to deliver reliable software.`
        : 'I bring focused, hands-on engineering experience and a strong commitment to quality.'
    }`,
    topSkills ? `My core technical strengths include ${topSkills}.` : '',
    `I would welcome the opportunity to discuss how my background aligns with what your team is building.`,
    '',
    `Best regards,`,
    name,
  ]
    .filter(Boolean)
    .join('\n');

  const commonAnswers: CommonAnswerItem[] = [
    {
      question: `Why are you interested in this ${params.jobTitle || 'role'} at ${params.company || 'our company'}?`,
      answer: topSkills
        ? `My background aligns closely with the role's needs, especially across ${topSkills}, and I want to contribute directly to ${params.company || 'the team'}'s product goals.`
        : `This role aligns closely with my experience and I am excited to contribute to ${params.company || 'the team'}.`,
    },
    {
      question: 'What is your notice period / availability?',
      answer:
        params.noticePeriodDays !== null && params.noticePeriodDays !== undefined
          ? `${params.noticePeriodDays} days.`
          : 'Available to discuss based on start date.',
    },
    {
      question: 'What are your compensation expectations?',
      answer: params.salaryExpectation ?? 'Open to discussing a competitive package aligned with the role.',
    },
    {
      question: 'Briefly summarize your most relevant experience.',
      answer:
        params.resume.summary?.trim() ||
        (latestRole
          ? `Worked as ${latestRole.title} at ${latestRole.company}${topSkills ? ` with ${topSkills}` : ''}.`
          : 'See attached tailored resume for full project and role history.'),
    },
  ];

  return { coverLetter, commonAnswers };
}
