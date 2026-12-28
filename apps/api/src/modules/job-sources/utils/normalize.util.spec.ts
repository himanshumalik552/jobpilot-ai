import { buildJobDedupeKey, parseAtsBoardConfig, stripHtml } from './normalize.util';

describe('normalize.util', () => {
  it('strips HTML tags and decodes common entities', () => {
    expect(stripHtml('<p>React &amp; <b>TypeScript</b></p>')).toBe('React & TypeScript');
  });

  it('produces identical dedupe keys across casing and punctuation variations', () => {
    const a = buildJobDedupeKey('Acme, Inc.', 'Senior Backend Engineer', 'Bengaluru, India');
    const b = buildJobDedupeKey('acme inc', 'senior backend engineer', 'bengaluru india');
    expect(a).toBe(b);
  });

  it('parses PUBLIC_ATS_BOARDS entries cleanly', () => {
    expect(parseAtsBoardConfig('greenhouse:stripe, lever:figma, invalid')).toEqual([
      { type: 'greenhouse', identifier: 'stripe' },
      { type: 'lever', identifier: 'figma' },
    ]);
  });
});
