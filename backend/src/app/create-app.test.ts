import { healthPath, healthResponseSchema } from '@starter/contracts/health';
import request from 'supertest';
import { expect, it } from 'vitest';
import { createApp } from '#app/create-app';
import { readEnvironment } from '#core/config/env';

it('serves the shared health contract without a database', async () => {
  const result = await request(createApp())
    .get(healthPath)
    .expect(200)
    .expect('Content-Type', /json/)
    .expect('Cache-Control', 'no-store');
  expect(healthResponseSchema.parse(result.body)).toEqual({ status: 'ok' });
  expect(result.headers).not.toHaveProperty('x-powered-by');
});

it('rejects invalid environments and ports before binding', () => {
  expect(() => readEnvironment({ APP_ENV: 'prod' })).toThrow();
  expect(() => readEnvironment({ PORT: '65536' })).toThrow();
  expect(readEnvironment({ APP_ENV: 'staging', PORT: '4000' }).PORT).toBe(4000);
});
