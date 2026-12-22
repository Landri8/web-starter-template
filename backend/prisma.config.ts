import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { defineConfig } from 'prisma/config';

if (existsSync('.env')) loadEnvFile('.env');

const localDevelopment =
  process.env.APP_ENV === 'development' && process.env.NODE_ENV !== 'production';
const url = localDevelopment ? process.env.DATABASE_URL : process.env.MIGRATION_DATABASE_URL;
if (process.argv.includes('migrate') && process.argv.includes('dev')) {
  const target = url && URL.parse(url);
  if (
    !localDevelopment ||
    !target ||
    !['postgresql:', 'postgres:'].includes(target.protocol) ||
    target.hostname !== '127.0.0.1' ||
    [...target.searchParams.keys()].some((key) => /^(host|hostaddr|port)$/i.test(key))
  ) {
    throw new Error('Create migrations only against a local development database.');
  }
}
export default defineConfig({
  schema: 'src/db/schema',
  migrations: { path: 'src/db/migrations' },
  ...(url ? { datasource: { url } } : {}),
});
