import type { Operation } from '@starter/contracts/http';
import type { RequestHandler } from 'express';
import type { z } from 'zod';
import { checkAccess, type AccessPolicy } from '#core/auth/access';
import { HttpError } from '#core/errors/problem';

type Input<T extends Operation> = {
  params: z.output<T['params']>;
  query: z.output<T['query']>;
  body: z.output<T['body']>;
};

function validate<T extends z.ZodType>(schema: T, value: unknown): z.output<T> {
  const result = schema.safeParse(value);
  if (!result.success) throw new HttpError('invalid_request');
  return result.data;
}

export function handler<T extends Operation, Principal = never>(
  operation: T,
  execute: (
    input: Input<T>,
    principal: Principal | undefined,
    signal: AbortSignal,
  ) => Promise<z.input<T['response']>> | z.input<T['response']>,
  policy?: AccessPolicy<Principal>,
): RequestHandler {
  return async (request, response) => {
    if (response.headersSent || response.destroyed) return;
    const input = {
      params: validate<T['params']>(operation.params, request.params),
      query: validate<T['query']>(operation.query, request.query),
      body: validate<T['body']>(operation.body, request.body),
    };
    const principal = await checkAccess(operation, request, input, policy);
    if (response.headersSent || response.destroyed) return;
    const abort = new AbortController();
    response.once('close', () => abort.abort());
    const result = await execute(input, principal, abort.signal);
    if (!response.headersSent && !response.destroyed)
      response.json(operation.response.parse(result));
  };
}
