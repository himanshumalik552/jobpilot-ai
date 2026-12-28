import { Global, Module } from '@nestjs/common';
import { AiService } from './ai.service';
import { AI_PROVIDER_TOKEN } from './interfaces/ai-provider.interface';
import { GeminiAiProvider } from './providers/gemini-ai.provider';
import { NeonAiGatewayProvider } from './providers/neon-ai-gateway.provider';

@Global()
@Module({
  providers: [
    GeminiAiProvider,
    NeonAiGatewayProvider,
    {
      provide: AI_PROVIDER_TOKEN,
      inject: [NeonAiGatewayProvider, GeminiAiProvider],
      useFactory: (neon: NeonAiGatewayProvider, gemini: GeminiAiProvider) =>
        neon.isConfigured() ? neon : gemini,
    },
    AiService,
  ],
  exports: [AiService, AI_PROVIDER_TOKEN],
})
export class AiModule {}
