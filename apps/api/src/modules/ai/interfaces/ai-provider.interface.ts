import type { ZodType, ZodTypeDef } from 'zod';

export interface StructuredPromptRequest<T> {
  systemInstruction: string;
  userPrompt: string;
  schema: ZodType<T, ZodTypeDef, unknown>;
  temperature?: number;
}

export interface AiProvider {
  readonly providerName: string;
  isConfigured(): boolean;
  generateStructured<T>(request: StructuredPromptRequest<T>): Promise<T>;
}

export const AI_PROVIDER_TOKEN = Symbol('AI_PROVIDER_TOKEN');
