import { request as httpsRequest } from 'https';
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
    const endpoint = new URL(`${baseUrl.replace(/\/$/, '')}/v1/chat/completions`);

    const { status, payload } = await this.postJson(endpoint, token, {
      model,
      temperature: request.temperature ?? 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemText },
        { role: 'user', content: request.userPrompt },
      ],
    });

    if (status < 200 || status >= 300) {
      const reason = payload.error?.unavailable_reason ?? payload.error?.message ?? `status ${status}`;
      this.logger.warn(`Neon AI Gateway returned ${status}: ${reason}`);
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
  }

  private postJson(
    endpoint: URL,
    token: string,
    body: Record<string, unknown>,
  ): Promise<{ status: number; payload: ChatCompletionsPayload }> {
    const payload = JSON.stringify(body);
    return new Promise((resolve, reject) => {
      const req = httpsRequest(
        {
          protocol: endpoint.protocol,
          hostname: endpoint.hostname,
          path: `${endpoint.pathname}${endpoint.search}`,
          method: 'POST',
          family: 4,
          timeout: 30_000,
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(payload),
          },
        },
        (res) => {
          const chunks: Buffer[] = [];
          res.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
          res.on('end', () => {
            const raw = Buffer.concat(chunks).toString('utf8');
            try {
              resolve({
                status: res.statusCode ?? 500,
                payload: raw ? (JSON.parse(raw) as ChatCompletionsPayload) : {},
              });
            } catch (error) {
              reject(error);
            }
          });
        },
      );
      req.on('timeout', () => {
        req.destroy(new Error('Neon AI Gateway request timed out'));
      });
      req.on('error', reject);
      req.write(payload);
      req.end();
    });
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
