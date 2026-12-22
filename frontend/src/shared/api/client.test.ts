import { afterEach, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { operations } from '@starter/contracts/health';
import { problem } from '@starter/contracts/http';
import { api, createApiClient } from './client.ts';

const empty = { params: {}, query: {}, body: undefined };
const write = {
  ...operations.health,
  method: 'post',
  path: '/api/v1/examples/:id',
  params: z.strictObject({ id: z.string() }),
  query: z.strictObject({ tag: z.array(z.string()) }),
  body: z.strictObject({ text: z.string().min(1) }),
} as const;
const input = { params: { id: 'a/b' }, query: { tag: ['a b', '&'] }, body: { text: 'demo' } };

afterEach(() => {
  vi.unstubAllGlobals();
});

it('encodes validated inputs and never replays a failed write', async () => {
  const send = vi.fn().mockRejectedValue(new Error('internal'));
  vi.stubGlobal('fetch', send);
  await expect(api(write, input)).rejects.toMatchObject({
    kind: 'network',
    method: 'post',
    message: 'Could not reach the server.',
  });
  expect(send).toHaveBeenCalledExactlyOnceWith(
    '/api/v1/examples/a%2Fb?tag=a+b&tag=%26',
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify(input.body),
      redirect: 'error',
      mode: 'same-origin',
    }),
  );
});

it('rejects invalid bodies and URL traversal before sending anything', async () => {
  const send = vi.fn();
  vi.stubGlobal('fetch', send);
  for (const invalid of [
    { ...input, body: { text: '' } },
    { ...input, params: { id: '..' } },
  ]) {
    await expect(api(write, invalid)).rejects.toMatchObject({ kind: 'invalid_input' });
  }
  expect(send).not.toHaveBeenCalled();
});

it('uses the contract error title and handles unauthorized responses centrally', async () => {
  const requestId = crypto.randomUUID();
  const data = { ...problem('unauthenticated', requestId), title: 'untrusted details' };
  const send = vi.fn().mockResolvedValue(Response.json(data, { status: 401 }));
  vi.stubGlobal('fetch', send);
  const onUnauthorized = vi.fn();
  const request = createApiClient({ authHeaders: () => ({ 'X-Test': 'present' }), onUnauthorized });
  await expect(request(operations.health, empty)).rejects.toMatchObject({
    kind: 'http',
    message: 'Authentication required',
    requestId,
    status: 401,
    code: 'unauthenticated',
  });
  expect(send).toHaveBeenCalledWith(
    operations.health.path,
    expect.objectContaining({
      headers: { Accept: 'application/json, application/problem+json', 'X-Test': 'present' },
    }),
  );
  expect(onUnauthorized).toHaveBeenCalledOnce();
});

it('does not send a request or suggest a retry when the session hook fails', async () => {
  const send = vi.fn();
  vi.stubGlobal('fetch', send);
  const request = createApiClient({
    authHeaders: () => {
      throw new Error('session details');
    },
  });
  await expect(request(operations.health, empty)).rejects.toMatchObject({ kind: 'authentication' });
  expect(send).not.toHaveBeenCalled();
});

it('fails safely on malformed problems and out-of-contract success data', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(new Response('internal', { status: 500 }))
      .mockResolvedValueOnce(Response.json({ status: 'ok', extra: true })),
  );
  await expect(api(operations.health, empty)).rejects.toMatchObject({
    kind: 'http',
    message: 'The request failed.',
  });
  await expect(api(operations.health, empty)).rejects.toMatchObject({ kind: 'invalid_response' });
});

it('distinguishes in-flight cancellation from timeout', async () => {
  vi.stubGlobal(
    'fetch',
    (_url: string, { signal }: { signal: AbortSignal }) =>
      new Promise<never>((_resolve, reject) =>
        signal.addEventListener('abort', () => reject(new Error('aborted'))),
      ),
  );
  const controller = new AbortController();
  const pending = api(operations.health, empty, controller.signal);
  controller.abort();
  await expect(pending).rejects.toMatchObject({ kind: 'cancelled' });
  await expect(createApiClient({ timeoutMs: 5 })(operations.health, empty)).rejects.toMatchObject({
    kind: 'timeout',
  });
});
