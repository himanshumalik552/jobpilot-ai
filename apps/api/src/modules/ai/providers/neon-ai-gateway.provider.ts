import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvConfig } from '../../../config/env.validation';
import type { AiProvider, StructuredPromptRequest } from '../interfaces/ai-provider.interface';
import { ANTI_HALLUCINATION_RULE } from './gemini-ai.provider';

interface ChatCompletionsPayload {
  choices?: Array<{
    message?: {
      content?: string | Array<{ type?: string; text?: string }>;
    };
  }>;
  error?: {
    message?: string;
    unavailable_reason?: string;
  };
}

@Injectable()
export class NeonAiGatewayProvider implements AiProvider {
  readonly providerName = 'neon-ai-gateway';
  private readonly logger = new Logger(NeonAiGatewayProvider.name);

  constructor(private readonly config: ConfigService<EnvConfig, true>) {}

  isConfigured(): boolean {
    return Boolean(
      this.config.get('NEON_AI_GATEWAY_TOKEN', { infer: true }) &&
        this.config.get('NEON_AI_GATEWAY_BASE_URL', { infer: true }),
    );
  }

  async generateStructured<T>(request: StructuredPromptRequest<T>): Promise<T> {
    const token = this.config.get('NEON_AI_GATEWAY_TOKEN', { infer: true });
    const baseUrl = this.config.get('NEON_AI_GATEWAY_BASE_URL', { infer: true });
    if (!token || !baseUrl) {
      throw new ServiceUnavailableException(
        'Neon AI Gateway is not configured (set NEON_AI_GATEWAY_TOKEN and NEON_AI_GATEWAY_BASE_URL).',
      );
    }

    const model = this.config.get('NEON_AI_GATEWAY_MODEL', { infer: true });
    const systemText = `${ANTI_HALLUCINATION_RULE}\n\n${request.systemInstruction}\n\nReturn ONLY valid JSON matching the requested schema. Do not wrap in markdown fences.`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30_000);

    try {
      const res = await fetch(`${baseUrl.replace(/\/$/, '')}/v1/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          temperature: request.temperature ?? 0.2,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemText },
            { role: 'user', content: request.userPrompt },
          ],
        }),
      });

      const payload = (await res.json()) as ChatCompletionsPayload;
      if (!res.ok) {
        const reason = payload.error?.unavailable_reason ?? payload.error?.message ?? `status ${res.status}`;
        this.logger.warn(`Neon AI Gateway returned ${res.status}: ${reason}`);
        throw new Error(`Neon AI Gateway request failed: ${reason}`);
      }

      const rawText = this.readMessageContent(payload.choices?.[0]?.message?.content);
      if (!rawText) {
        throw new Error('Neon AI Gateway returned an empty response');
      }

      const cleaned = rawText
        .trim()
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/, '');
      return request.schema.parse(JSON.parse(cleaned));
    } finally {
      clearTimeout(timeout);
    }
  }

  private readMessageContent(content: string | Array<{ type?: string; text?: string }> | undefined): string {
    if (!content) return '';
    if (typeof content === 'string') return content;
    return content
      .map((part) => part.text ?? '')
      .join('')
      .trim();
  }
}
