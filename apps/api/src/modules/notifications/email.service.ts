import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvConfig } from '../../config/env.validation';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(private readonly config: ConfigService<EnvConfig, true>) {}

  isConfigured(): boolean {
    const provider = this.config.get('EMAIL_PROVIDER', { infer: true });
    if (provider === 'resend') {
      return Boolean(this.config.get('RESEND_API_KEY', { infer: true }));
    }
    return Boolean(this.config.get('SENDGRID_API_KEY', { infer: true }));
  }

  async send(message: EmailMessage): Promise<{ sent: boolean; provider: string }> {
    const provider = this.config.get('EMAIL_PROVIDER', { infer: true });
    const from = this.config.get('EMAIL_FROM', { infer: true });

    if (!this.isConfigured()) {
      this.logger.log(`Email skipped (no API key configured for ${provider}): ${message.subject}`);
      return { sent: false, provider };
    }

    try {
      if (provider === 'resend') {
        const apiKey = this.config.get('RESEND_API_KEY', { infer: true })!;
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          signal: AbortSignal.timeout(10_000),
          body: JSON.stringify({
            from,
            to: [message.to],
            subject: message.subject,
            text: message.text,
            html: message.html,
          }),
        });
        return { sent: res.ok, provider };
      }

      const sendGridKey = this.config.get('SENDGRID_API_KEY', { infer: true })!;
      const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sendGridKey}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(10_000),
        body: JSON.stringify({
          personalizations: [{ to: [{ email: message.to }] }],
          from: { email: from.match(/<(.+)>/)?.[1] ?? from },
          subject: message.subject,
          content: [{ type: 'text/plain', value: message.text }],
        }),
      });
      return { sent: res.ok, provider };
    } catch (err) {
      this.logger.warn(`Email delivery failed (${provider}): ${(err as Error).message}`);
      return { sent: false, provider };
    }
  }
}
