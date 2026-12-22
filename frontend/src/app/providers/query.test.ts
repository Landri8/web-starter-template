import { expect, it } from 'vitest';
import { ApiError } from '#shared/api/client.ts';
import { createQueryClient, retryRead } from './query.ts';

it('retries only a transient read once and disables mutation retries', () => {
  const temporary = new ApiError('http', 'get', 503);
  expect(retryRead(0, temporary)).toBe(true);
  expect(retryRead(1, temporary)).toBe(false);
  expect(retryRead(0, new ApiError('network', 'post'))).toBe(false);
  expect(retryRead(0, new ApiError('http', 'get', 401))).toBe(false);
  expect(retryRead(0, new ApiError('cancelled', 'get'))).toBe(false);
  expect(createQueryClient().getDefaultOptions().mutations?.retry).toBe(false);
});
