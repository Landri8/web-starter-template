import { expect, it } from 'vitest';
import { z } from 'zod';
import { operations } from './health.ts';
import { openApiDocument } from './openapi.ts';
import { problemSchema } from './http.ts';

it('derives every registered operation and error schema from runtime contracts', () => {
  const document = openApiDocument();
  expect(document.components.schemas.Problem).toEqual(z.toJSONSchema(problemSchema));
  for (const operation of Object.values(operations)) {
    const spec = document.paths[operation.path]?.[operation.method];
    expect(spec?.operationId).toBe(operation.operationId);
    expect(spec?.responses[200].content['application/json']?.schema).toEqual(
      z.toJSONSchema(operation.response),
    );
    expect(spec?.responses).toHaveProperty('500');
  }
});

it('describes explicitly supplied operations without changing the default document', () => {
  const update = {
    ...operations.health,
    operationId: 'update',
    method: 'put',
    access: 'protected',
    path: '/api/v1/test/:id',
    params: z.strictObject({ id: z.uuid() }),
    query: z.strictObject({ mode: z.string().optional() }),
    body: z.strictObject({ value: z.string() }),
  } as const;
  const document = openApiDocument({ update });
  const path = '/api/v1/test/{id}';
  expect(Object.keys(document.paths)).toEqual([path]);
  const spec = document.paths[path]?.put;
  expect(spec?.parameters).toMatchObject([
    { name: 'id', in: 'path', required: true },
    { name: 'mode', in: 'query', required: false },
  ]);
  expect(spec?.requestBody?.content['application/json']?.schema).toEqual(
    z.toJSONSchema(update.body),
  );
  expect(openApiDocument().paths[path]).toBeUndefined();
});
