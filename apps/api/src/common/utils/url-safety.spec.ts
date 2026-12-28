import { assertSafeExternalUrl, isForbiddenScrapeHost } from './url-safety';

describe('url-safety', () => {
  it('blocks internal and private IP targets against SSRF', () => {
    expect(() => assertSafeExternalUrl('http://localhost:3000/secret')).toThrow();
    expect(() => assertSafeExternalUrl('http://127.0.0.1/admin')).toThrow();
    expect(() => assertSafeExternalUrl('http://169.254.169.254/latest/meta-data')).toThrow();
    expect(() => assertSafeExternalUrl('http://192.168.1.1/')).toThrow();
    expect(() => assertSafeExternalUrl('file:///etc/passwd')).toThrow();
    expect(assertSafeExternalUrl('https://stripe.com/jobs').hostname).toBe('stripe.com');
  });

  it('forbids automated scraping of LinkedIn and Naukri hosts', () => {
    expect(isForbiddenScrapeHost('www.linkedin.com')).toBe(true);
    expect(isForbiddenScrapeHost('naukri.com')).toBe(true);
    expect(isForbiddenScrapeHost('boards.greenhouse.io')).toBe(false);
  });
});
