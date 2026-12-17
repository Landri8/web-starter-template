import { expect, it } from 'vitest';
import { healthResponseSchema } from './health.ts';

it('accepts only the public liveness payload', () => {
  expect(healthResponseSchema.parse({ status: 'ok' })).toEqual({ status: 'ok' });
  expect(healthResponseSchema.safeParse({ status: 'unknown' }).success).toBe(false);
  expect(healthResponseSchema.safeParse({ status: 'ok', env: {} }).success).toBe(false);
});
