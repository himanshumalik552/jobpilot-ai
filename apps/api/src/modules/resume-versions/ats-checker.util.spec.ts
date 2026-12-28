import {
  applyAcceptedChanges,
  buildFallbackCoverLetterAndAnswers,
  buildRuleBasedTailorChanges,
  evaluateAtsScore,
} from './ats-checker.util';
import type { ParsedResumeData } from '../resumes/entities/resume.entity';

const SAMPLE_RESUME: ParsedResumeData = {
  contact: {
    fullName: 'Priya Sharma',
    email: 'priya@example.com',
    phone: '+91-9876543210',
    location: 'Bengaluru',
  },
  summary: 'Full-stack engineer building reliable TypeScript APIs and React interfaces.',
  skills: ['Docker', 'HTML', 'PostgreSQL', 'React', 'TypeScript', 'NestJS'],
  experience: [
    {
      company: 'Acme Corp',
      title: 'Software Engineer',
      startDate: '2022',
      endDate: 'Present',
      bullets: [
        'Built REST APIs with NestJS and PostgreSQL serving 200k monthly users.',
        'Delivered responsive Material UI dashboards using React and TypeScript.',
      ],
    },
  ],
  education: [
    {
      institution: 'RV College',
      degree: 'B.E. Computer Science',
      endDate: '2022',
    },
  ],
  projects: [],
  certifications: [],
};

describe('ats-checker.util', () => {
  it('scores ATS compatibility and lists missing keywords', () => {
    const report = evaluateAtsScore(
      SAMPLE_RESUME,
      'Looking for TypeScript, React, NestJS, PostgreSQL, Redis, and Kubernetes experience.',
    );

    expect(report.overallScore).toBeGreaterThanOrEqual(50);
    expect(report.overallScore).toBeLessThanOrEqual(100);
    expect(report.headingsScore).toBe(20);
    expect(report.formattingSafetyScore).toBe(25);
    expect(report.matchedKeywords).toEqual(
      expect.arrayContaining(['typescript', 'react', 'nestjs', 'postgresql']),
    );
    expect(report.missingKeywords).toEqual(expect.arrayContaining(['redis', 'kubernetes']));
  });

  it('reorders existing skills without inventing missing ones', () => {
    const changes = buildRuleBasedTailorChanges(
      SAMPLE_RESUME,
      'Backend NestJS Engineer',
      'Require NestJS, PostgreSQL, TypeScript, and Kubernetes.',
    );

    const skillChange = changes.find((c) => c.section === 'skills');
    expect(skillChange).toBeDefined();
    expect(skillChange!.after.toLowerCase()).not.toContain('kubernetes');

    const accepted = applyAcceptedChanges(SAMPLE_RESUME, [
      { ...skillChange!, status: 'accepted' },
    ]);
    expect(accepted.skills[0].toLowerCase()).toBe('postgresql');
  });

  it('generates fallback cover letter and common answers referencing real resume data', () => {
    const output = buildFallbackCoverLetterAndAnswers({
      resume: SAMPLE_RESUME,
      jobTitle: 'Full Stack Engineer',
      company: 'Stripe',
      tone: 'professional',
      noticePeriodDays: 30,
    });

    expect(output.coverLetter).toContain('Stripe');
    expect(output.coverLetter).toContain('Acme Corp');
    expect(output.commonAnswers.length).toBe(4);
    expect(output.commonAnswers[1].answer).toContain('30 days');
  });
});
