import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvConfig } from '../../../config/env.validation';
import type { AiProvider, StructuredPromptRequest } from '../interfaces/ai-provider.interface';

export const ANTI_HALLUCINATION_RULE =
  'CRITICAL RULE: Never invent employers, job titles, dates, degrees, certifications, metrics, or skills. Only reorganize, clarify, or extract facts explicitly present in the provided source content.';

interface GeminiResponsePayload {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
}

@Injectable()
export class GeminiAiProvider implements AiProvider {
  readonly providerName = 'gemini';
  private readonly logger = new Logger(GeminiAiProvider.name);

  constructor(private readonly config: ConfigService<EnvConfig, true>) {}

  isConfigured(): boolean {
    return Boolean(this.config.get('GEMINI_API_KEY', { infer: true }));
  }

  async generateStructured<T>(request: StructuredPromptRequest<T>): Promise<T> {
    const apiKey = this.config.get('GEMINI_API_KEY', { infer: true });
    if (!apiKey) {
      throw new ServiceUnavailableException(
        'Gemini API key is not configured on the server (set GEMINI_API_KEY).',
      );
    }

    const model = this.config.get('GEMINI_MODEL', { infer: true });
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

    const systemText = `${ANTI_HALLUCINATION_RULE}\n\n${request.systemInstruction}\n\nReturn ONLY valid JSON matching the requested schema. Do not wrap in markdown fences.`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30_000);

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemText }],
          },
          contents: [
            {
              role: 'user',
              parts: [{ text: request.userPrompt }],
            },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: request.temperature ?? 0.2,
          },
        }),
      });

      if (!res.ok) {
        const errBody = await res.text();
        this.logger.warn(`Gemini API returned ${res.status}: ${errBody.slice(0, 300)}`);
        throw new Error(`Gemini API request failed with status ${res.status}`);
      }

      const payload = (await res.json()) as GeminiResponsePayload;
      const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        throw new Error('Gemini returned an empty response');
      }

      const cleaned = rawText
        .trim()
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/, '');
      const parsedJson: unknown = JSON.parse(cleaned);
      return request.schema.parse(parsedJson);
    } finally {
      clearTimeout(timeout);
    }
  }
}
