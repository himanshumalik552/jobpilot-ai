import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from '@nestjs/swagger';

export function buildOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('JobPilot AI API')
    .setDescription(
      'Backend API for JobPilot AI — legal job discovery, ATS resume tailoring, and assisted apply.',
    )
    .setVersion('0.1.0')
    .addBearerAuth({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
      description: 'Enter your JWT access token',
    })
    .addCookieAuth('jobpilot_refresh')
    .build();

  return SwaggerModule.createDocument(app, config);
}
