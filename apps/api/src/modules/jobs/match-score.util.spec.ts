import type { Profile } from '../profiles/entities/profile.entity';
import { computeMatchScore } from './match-score.util';

describe('match-score.util', () => {
  it('computes higher score when skills, role, remote mode, and salary align', () => {
    const profile = {
      headline: 'Senior Full Stack Engineer',
      summary: 'React and NestJS specialist',
      preferences: {
        targetRoles: ['Full Stack Engineer'],
        locations: ['Bengaluru'],
        workModes: ['remote'],
        minSalary: 2000000,
      },
    } as unknown as Profile;

    const resume = {
      contact: {},
      summary: 'Building apps with React, TypeScript, NestJS, PostgreSQL, Docker.',
      skills: ['React', 'TypeScript', 'NestJS', 'PostgreSQL', 'Docker'],
      experience: [],
      education: [],
      projects: [],
      certifications: [],
    };

    const goodMatch = computeMatchScore(
      {
        title: 'Senior Full Stack Engineer',
        description: 'We use React, TypeScript, NestJS, PostgreSQL, and Docker.',
        location: 'Remote',
        isRemote: true,
        salaryMax: 3000000,
      },
      profile,
      resume,
    );

    const poorMatch = computeMatchScore(
      {
        title: 'iOS Swift Developer',
        description: 'Objective-C, UIKit, SwiftUI, CoreData, Xcode, CocoaPods.',
        location: 'London',
        isRemote: false,
        salaryMax: 1000000,
      },
      profile,
      resume,
    );

    expect(goodMatch.score).toBeGreaterThanOrEqual(85);
    expect(poorMatch.score).toBeLessThan(goodMatch.score);
  });
});
