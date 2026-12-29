import { z } from 'zod';

const emptyToUndefined = (val: unknown) => {
  if (typeof val === 'string' && val.trim() === '') return undefined;
  return val;
};

const booleanString = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
  .transform((val) => val === true || val === 'true' || val === '1');

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    APP_NAME: z.string().default('JobPilot AI'),

    FRONTEND_URL: z.preprocess(emptyToUndefined, z.string().url().default('http://localhost:5173')),
    API_PUBLIC_URL: z.preprocess(emptyToUndefined, z.string().url().default('http://localhost:3000')),
    CORS_ORIGINS: z.preprocess(
      emptyToUndefined,
      z.string().default('http://localhost:5173,http://127.0.0.1:5173'),
    ),

    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    DATABASE_URL_UNPOOLED: z.preprocess(emptyToUndefined, z.string().optional()),
    DB_SSL: booleanString.default(false),
    DB_LOGGING: booleanString.default(false),
    DB_RUN_MIGRATIONS_ON_START: booleanString.default(false),

    REDIS_URL: z.preprocess(emptyToUndefined, z.string().optional()),

    JWT_ACCESS_SECRET: z.string().min(16, 'JWT_ACCESS_SECRET must be at least 16 characters'),
    JWT_REFRESH_SECRET: z.string().min(16, 'JWT_REFRESH_SECRET must be at least 16 characters'),
    JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
    JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
    COOKIE_SECURE: booleanString.default(false),

    GOOGLE_CLIENT_ID: z.preprocess(emptyToUndefined, z.string().optional()),

    THROTTLE_TTL_MS: z.coerce.number().int().positive().default(60000),
    THROTTLE_LIMIT: z.coerce.number().int().positive().default(120),

    GEMINI_API_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
    GEMINI_MODEL: z.string().default('gemini-2.5-flash'),
    NEON_AI_GATEWAY_TOKEN: z.preprocess(emptyToUndefined, z.string().optional()),
    NEON_AI_GATEWAY_BASE_URL: z.preprocess(emptyToUndefined, z.string().optional()),
    NEON_AI_GATEWAY_MODEL: z.string().default('gpt-5-4-mini'),
    ADZUNA_APP_ID: z.preprocess(emptyToUndefined, z.string().optional()),
    ADZUNA_APP_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
    ADZUNA_COUNTRY: z.string().default('in'),
    JOOBLE_API_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
    JSEARCH_RAPIDAPI_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
    JSEARCH_RAPIDAPI_HOST: z.string().default('jsearch.p.rapidapi.com'),
    WEB_SEARCH_PROVIDER: z.enum(['brave', 'serper']).default('brave'),
    BRAVE_SEARCH_API_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
    SERPER_API_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
    EMAIL_PROVIDER: z.enum(['resend', 'sendgrid']).default('resend'),
    RESEND_API_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
    SENDGRID_API_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
    EMAIL_FROM: z.string().default('JobPilot AI <noreply@example.com>'),

    STORAGE_PROVIDER: z.enum(['s3', 'local']).default('local'),
    LOCAL_STORAGE_DIR: z.string().default('./uploads'),
    PUBLIC_ATS_BOARDS: z.string().default(''),
    JSON_LD_CAREER_URLS: z.string().default(''),
    S3_ENDPOINT: z.preprocess(emptyToUndefined, z.string().optional()),
    S3_REGION: z.string().default('us-east-1'),
    S3_BUCKET: z.string().default('jobpilot-resumes'),
    S3_ACCESS_KEY_ID: z.preprocess(emptyToUndefined, z.string().optional()),
    S3_SECRET_ACCESS_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
    S3_FORCE_PATH_STYLE: booleanString.default(true),
    AWS_ACCESS_KEY_ID: z.preprocess(emptyToUndefined, z.string().optional()),
    AWS_SECRET_ACCESS_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
    AWS_ENDPOINT_URL_S3: z.preprocess(emptyToUndefined, z.string().optional()),
    AWS_REGION: z.preprocess(emptyToUndefined, z.string().optional()),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production') {
      if (env.JWT_ACCESS_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_ACCESS_SECRET'],
          message: 'Must be at least 32 characters in production',
        });
      }
      if (env.JWT_REFRESH_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_REFRESH_SECRET'],
          message: 'Must be at least 32 characters in production',
        });
      }
      if (env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_REFRESH_SECRET'],
          message: 'JWT_REFRESH_SECRET must differ from JWT_ACCESS_SECRET',
        });
      }
    }
  });

export type EnvConfig = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): EnvConfig {
  const parsed = envSchema.safeParse(config);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return parsed.data;
}
