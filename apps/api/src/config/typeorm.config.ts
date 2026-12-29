import { join } from 'path';
import type { ConfigService } from '@nestjs/config';
import type { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { shouldUseDatabaseSsl } from './database-ssl';
import type { EnvConfig } from './env.validation';

export function buildTypeOrmOptions(
  config: ConfigService<EnvConfig, true>,
): TypeOrmModuleOptions {
  const dbUrl = config.get('DATABASE_URL', { infer: true });
  const ssl = shouldUseDatabaseSsl(dbUrl, config.get('DB_SSL', { infer: true }));
  const logging = config.get('DB_LOGGING', { infer: true });
  const runMigrations = config.get('DB_RUN_MIGRATIONS_ON_START', { infer: true });

  return {
    type: 'postgres',
    url: dbUrl,
    autoLoadEntities: true,
    synchronize: false, // Never auto-sync schema; always use explicit migrations.
    migrationsRun: runMigrations,
    migrations: [join(__dirname, '..', 'database', 'migrations', '*{.ts,.js}')],
    ssl: ssl ? { rejectUnauthorized: false } : false,
    logging,
    retryAttempts: 5,
    retryDelay: 3000,
    extra: {
      connectionTimeoutMillis: 10_000,
    },
  };
}
