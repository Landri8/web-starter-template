import { operations } from '@starter/contracts/health';
import { problemSchema, type ProblemCode } from '@starter/contracts/http';
import express, { Router } from 'express';
import request from 'supertest';
import { expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createApp } from '#app/create-app';
import { readEnvironment } from '#core/config/env';
import { createLogger } from '#core/logging/logger';
import { handler } from '#core/http/operation';
import { requestContext } from '#core/http/request';
import type { AccessPolicy } from '#core/auth/access';

const config = readEnvironment({ DATABASE_URL: 'postgresql://127.0.0.1/starter_test' });
const logger = createLogger('silent');
const ready = () => Promise.resolve(true);
const { health, readiness } = operations;

function expectProblem(result: request.Response, code: ProblemCode) {
  const payload = problemSchema.parse(result.body);
  expect(result.type).toBe('application/problem+json');
  expect(payload).toMatchObject({
    code,
    status: result.status,
    requestId: result.headers['x-request-id'],
  });
}

it('serves live and ready contracts with server-generated correlation IDs', async () => {
  const check = vi.fn(ready);
  const app = createApp(config, logger, check);
  const live = await request(app)
    .get(health.path)
    .set('X-Request-Id', 'untrusted')
    .expect(200)
    .expect('Cache-Control', 'no-store')
    .expect('X-Content-Type-Options', 'nosniff');
  expect(health.response.parse(live.body)).toEqual({ status: 'ok' });
  expect(check).not.toHaveBeenCalled();
  expect(live.headers).not.toHaveProperty('x-powered-by');
  expect(live.headers['x-request-id']).not.toBe('untrusted');
  const probe = await request(app).get(readiness.path).expect(200);
  expect(readiness.response.parse(probe.body)).toEqual({ status: 'ready' });
  expect(probe.headers['x-request-id']).not.toBe(live.headers['x-request-id']);
});

it('keeps liveness independent of failing PostgreSQL', async () => {
  const app = createApp(config, logger, () =>
    Promise.reject(new Error('secret connection details')),
  );
  const response = await request(app).get(readiness.path).expect(503);
  expectProblem(response, 'unavailable');
  expect(response.text).not.toContain('secret');
  await request(app).get(health.path).expect(200);
});

it('rejects unexpected query keys, unknown routes, malformed JSON and unsupported media', async () => {
  const api = request(createApp(config, logger, ready));
  expectProblem(await api.get(health.path + '?unexpected=1').expect(400), 'invalid_request');
  expectProblem(await api.get('/missing').expect(404), 'not_found');
  expectProblem(await api.post('/').type('json').send('{"broken":').expect(400), 'invalid_request');
  expectProblem(await api.post('/').type('text').send('hello').expect(415), 'unsupported_media');
  expectProblem(
    await api
      .post('/')
      .send({ value: 'x'.repeat(65536) })
      .expect(413),
    'payload_too_large',
  );
});

it('enables only listed CORS origins without ambient credentials', async () => {
  const origin = 'https://client.example';
  const api = request(createApp({ ...config, CORS_ORIGINS: [origin] }, logger, ready));
  const allowed = await api.options(health.path).set('Origin', origin).expect(204);
  expect(allowed.headers['access-control-allow-origin']).toBe(origin);
  expect(allowed.headers).not.toHaveProperty('access-control-allow-credentials');
  const denied = await api.get(health.path).set('Origin', 'https://other.example');
  expect(denied.headers).not.toHaveProperty('access-control-allow-origin');
});

it('rate limits per client and honors forwarding only from designated proxies', async () => {
  const app = createApp(
    { ...config, RATE_LIMIT_PER_MINUTE: 1, TRUSTED_PROXIES: ['127.0.0.1'] },
    logger,
    ready,
  );
  const api = request(app);
  const first = () => api.get(health.path).set('X-Forwarded-For', '192.0.2.1');
  await first().expect(200);
  expectProblem(await first().expect(429), 'rate_limited');
  await api.get(health.path).set('X-Forwarded-For', '192.0.2.2').expect(200);
  expect(createApp(config, logger, ready).get('trust proxy')).toBe(false);
});

const operation = {
  ...health,
  access: 'protected',
  method: 'post',
  path: '/test/:key',
  operationId: 'test',
  params: z.strictObject({ key: z.literal('item') }),
  query: z.strictObject({ mode: z.literal('save') }),
  body: z.strictObject({ label: z.string().min(1) }),
  response: z.strictObject({ label: z.string() }),
} as const;
const policy: AccessPolicy<string> = {
  authenticate: () => Promise.resolve('subject'),
  authorize: (principal, id) => Promise.resolve(principal === 'subject' && id === 'test'),
};
function endpoint(access?: AccessPolicy<string>) {
  const router = Router();
  router.post(
    operation.path,
    handler(operation, ({ body }) => ({ label: body.label }), access),
  );
  return request(createApp(config, logger, ready, router));
}

it('denies missing authentication, rejected identities and denied policies', async () => {
  const post = (access?: AccessPolicy<string>) =>
    endpoint(access).post('/test/item?mode=save').send({ label: 'name' });
  expectProblem(await post().expect(401), 'unauthenticated');
  expectProblem(
    await post({ ...policy, authenticate: () => Promise.resolve(null) }).expect(401),
    'unauthenticated',
  );
  expectProblem(
    await post({ ...policy, authorize: () => Promise.resolve(false) }).expect(403),
    'forbidden',
  );
  await post(policy).expect(200, { label: 'name' });
});

it('keeps state unchanged when another principal requests the same write', async () => {
  const router = Router();
  let saved = '';
  router.post(
    operation.path,
    handler(
      operation,
      ({ body }) => {
        saved = body.label;
        return { label: saved };
      },
      { ...policy, authenticate: (req) => Promise.resolve(req.get('X-Test-Principal') ?? null) },
    ),
  );
  const api = request(createApp(config, logger, ready, router));
  const update = (principal: string, label: string) =>
    api.post('/test/item?mode=save').set('X-Test-Principal', principal).send({ label });
  await update('subject', 'initial').expect(200);
  expect(saved).toBe('initial');
  expectProblem(await update('other', 'changed').expect(403), 'forbidden');
  expect(saved).toBe('initial');
});

it('fails closed when access is omitted or the provider fails', async () => {
  const { access, ...unclassified } = operation;
  expect(access).toBe('protected');
  const execute = vi.fn(() => ({ label: 'unexpected' }));
  const router = Router();
  router.post(operation.path, handler(unclassified, execute));
  const api = request(createApp(config, logger, ready, router));
  expectProblem(
    await api.post('/test/item?mode=save').send({ label: 'value' }).expect(401),
    'unauthenticated',
  );
  expect(execute).not.toHaveBeenCalled();
  const broken = endpoint({
    ...policy,
    authorize: () => Promise.reject(new Error('private-marker')),
  });
  const failed = await broken.post('/test/item?mode=save').send({ label: 'value' }).expect(500);
  expectProblem(failed, 'internal_error');
  expect(failed.text).not.toContain('private-marker');
});

it('validates all three input locations before calling the handler', async () => {
  const api = endpoint(policy);
  await api.post('/test/other?mode=save').send({ label: 'value' }).expect(400);
  await api.post('/test/item').send({ label: 'value' }).expect(400);
  expectProblem(
    await api.post('/test/item?mode=save').send({ label: 'value', admin: true }).expect(400),
    'invalid_request',
  );
});

it('contains internal errors and invalid responses, and never logs raw requests', async () => {
  let output = '';
  const captured = createLogger('info', {
    write: (chunk) => {
      output += chunk;
    },
  });
  const secret = 'private-marker';
  const router = Router();
  router.get('/failure', () => {
    throw new Error(secret);
  });
  router.get(
    '/invalid',
    handler(health, () => ({ status: 'ok', password: secret }) as const),
  );
  const api = request(createApp(config, captured, ready, router));
  for (const path of ['/failure?token=' + secret, '/invalid']) {
    const result = await api
      .get(path)
      .set('Authorization', 'Bearer ' + secret)
      .set('Cookie', 'session=' + secret)
      .expect(500);
    expectProblem(result, 'internal_error');
    expect(result.text).not.toContain(secret);
    expect(output).toContain(String(result.headers['x-request-id']));
  }
  captured.info({
    token: secret,
    details: { password: secret },
    headers: { authorization: secret },
  });
  expect(output).not.toContain(secret);
});

it('bounds handler time and returns the error contract', async () => {
  const app = express();
  app.use(requestContext(logger, 20));
  app.get('/', () => {
    /* deliberately stalled test handler */
  });
  expectProblem(await request(app).get('/').expect(504), 'timeout');
});
