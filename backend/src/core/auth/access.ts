import type { Request } from 'express';
import type { Operation } from '@starter/contracts/http';
import { HttpError } from '#core/errors/problem';

export type AccessPolicy<Principal> = {
  authenticate: (request: Request) => Promise<Principal | null>;
  authorize: (principal: Principal, operationId: string, input: unknown) => Promise<boolean>;
};

export async function checkAccess<Principal>(
  operation: Operation,
  request: Request,
  input: unknown,
  policy?: AccessPolicy<Principal>,
) {
  if (operation.access === 'public') return;
  if (!policy) throw new HttpError('unauthenticated');
  const principal = await policy.authenticate(request);
  if (principal == null) throw new HttpError('unauthenticated');
  if ((await policy.authorize(principal, operation.operationId, input)) !== true)
    throw new HttpError('forbidden');
  return principal;
}
