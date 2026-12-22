import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

// Evaluate the config only. Never invoke the migration engine or connect to a database.
function check(url: string, environment = 'development') {
  return spawnSync(process.execPath, [resolve('backend/prisma.config.ts'), 'migrate', 'dev'], {
    encoding: 'utf8',
    env: { APP_ENV: environment, NODE_ENV: 'development', DATABASE_URL: url },
  });
}

const local = 'postgresql://127.0.0.1:5432/starter';
it.each([
  ['development', local],
  ['staging', 'postgresql://release.invalid/starter'],
  ['production', 'postgresql://release.invalid/starter'],
])('selects the configured migration connection for %s', (environment, expected) => {
  const result = spawnSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      "import config from './backend/prisma.config.ts'; process.exitCode = Number(config.datasource?.url !== process.env.EXPECTED_URL);",
    ],
    {
      env: {
        APP_ENV: environment,
        DATABASE_URL: local,
        MIGRATION_DATABASE_URL: 'postgresql://release.invalid/starter',
        EXPECTED_URL: expected,
      },
    },
  );
  expect(result.status).toBe(0);
});

it('accepts local migration creation with an explicit development environment', () => {
  expect(check(local).status).toBe(0);
});

it.each([
  [local, 'production'],
  ['postgresql://other.invalid/starter', 'development'],
  [local + '?host=other.invalid', 'development'],
  [local + '?%68ostaddr=192.0.2.1', 'development'],
  [local + '?port=7777', 'development'],
])('refuses an ambiguous or nonlocal migration target %#', (url, environment) => {
  const result = check(url, environment);
  expect(result.status).toBe(1);
  expect(result.stderr).toContain('Create migrations only against a local development database');
});
