import { expect, it } from 'vitest';
import { readEnvironment } from './env.ts';

const local = { DATABASE_URL: 'postgresql://127.0.0.1/starter' };

it('selects local defaults and accepts verified deployment URLs', () => {
  expect(readEnvironment(local)).toMatchObject({
    PORT: 3000,
    DB_POOL_SIZE: 10,
    CORS_ORIGINS: [],
    TRUSTED_PROXIES: [],
  });
  expect(
    readEnvironment({
      APP_ENV: 'staging',
      DATABASE_URL: 'postgresql://db.example/test?sslmode=verify-full',
      TRUSTED_PROXIES: '127.0.0.1, 10.0.0.0/24',
      PORT: '4000',
    }).PORT,
  ).toBe(4000);
});

it.each([
  { APP_ENV: 'prod' },
  { PORT: '65536' },
  { DATABASE_URL: '' },
  { DATABASE_URL: 'https://example.com/db' },
  { DATABASE_URL: 'bad-secret' },
  { DB_POOL_SIZE: '0' },
  { NODE_ENV: 'production' },
  { CORS_ORIGINS: '*' },
  { CORS_ORIGINS: 'https://allowed.example/path' },
  { TRUSTED_PROXIES: 'true' },
  { TRUSTED_PROXIES: '0.0.0.0/0' },
  { APP_ENV: 'production' },
  { APP_ENV: 'staging', DATABASE_URL: 'postgresql://db.example/test?sslmode=disable' },
])('rejects invalid runtime configuration %#', (overrides) => {
  expect(() => readEnvironment({ ...local, ...overrides })).toThrow();
});

it('reports invalid settings without exposing values', () => {
  expect(() => readEnvironment({ DATABASE_URL: 'bad-secret' })).toThrow(
    /^Invalid configuration: DATABASE_URL$/,
  );
});
