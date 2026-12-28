export function shouldUseDatabaseSsl(databaseUrl: string, dbSsl: boolean): boolean {
  if (dbSsl) return true;
  return /sslmode=require/i.test(databaseUrl) || databaseUrl.includes('neon.tech');
}
