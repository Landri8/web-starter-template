import { expect, it } from 'vitest';
import { readPublicConfig } from './env.ts';

it('selects only the public app name and mode', () => {
  const env = {
    ...import.meta.env,
    MODE: 'staging',
    VITE_PUBLIC_APP_NAME: ' Demo ',
    EXTRA: 'ignored',
  };
  expect(readPublicConfig(env)).toEqual({ mode: 'staging', name: 'Demo' });
});

it('rejects empty application names', () => {
  expect(() => readPublicConfig({ ...import.meta.env, VITE_PUBLIC_APP_NAME: ' ' })).toThrow();
});
