import { detectAtsFromUrl, slugifyCompanyName } from './ats-detector.util';
import { AtsType } from './entities/company.entity';

describe('ats-detector.util', () => {
  it('detects supported public ATS boards accurately', () => {
    expect(detectAtsFromUrl('https://boards.greenhouse.io/stripe/jobs/123')).toEqual({
      atsType: AtsType.GREENHOUSE,
      atsIdentifier: 'stripe',
    });
    expect(detectAtsFromUrl('https://jobs.lever.co/figma')).toEqual({
      atsType: AtsType.LEVER,
      atsIdentifier: 'figma',
    });
    expect(detectAtsFromUrl('https://apply.workable.com/acme/')).toEqual({
      atsType: AtsType.WORKABLE,
      atsIdentifier: 'acme',
    });
    expect(detectAtsFromUrl('https://jobs.ashbyhq.com/linear')).toEqual({
      atsType: AtsType.ASHBY,
      atsIdentifier: 'linear',
    });
    expect(detectAtsFromUrl('https://careers.smartrecruiters.com/bosch')).toEqual({
      atsType: AtsType.SMARTRECRUITERS,
      atsIdentifier: 'bosch',
    });
    expect(detectAtsFromUrl('https://example.com/careers')).toEqual({
      atsType: AtsType.UNKNOWN,
      atsIdentifier: null,
    });
  });

  it('slugifies company names cleanly', () => {
    expect(slugifyCompanyName('OpenAI, Inc.')).toBe('openai-inc');
  });
});
