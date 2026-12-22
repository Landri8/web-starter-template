import { expect, it } from 'vitest';
import { localSeedUrl } from './seed-guard.ts';

const local = 'postgresql://starter:example@127.0.0.1:5432/starter';
it('accepts only an explicit local development seed target', () => {
  expect(localSeedUrl({ APP_ENV: 'development', DATABASE_URL: local })).toBe(local);
});
it.each([
  { APP_ENV: 'production' },
  { NODE_ENV: 'production' },
  { APP_ENV: 'staging' },
  { APP_ENV: '' },
  { DATABASE_URL: '' },
  { DATABASE_URL: local + '?host=remote' },
  { DATABASE_URL: local.replace('127.0.0.1', 'db.example') },
  { DATABASE_URL: local + '_prod' },
])('rejects unsafe seed target %#', (overrides) => {
  expect(() =>
    localSeedUrl({
      APP_ENV: 'development',
      DATABASE_URL: local,
      ...overrides,
    }),
  ).toThrow();
});
