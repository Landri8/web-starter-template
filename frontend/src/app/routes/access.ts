import type { LoaderFunctionArgs } from 'react-router';

export class AccessDenied extends Error {}

export function requireAccess(check?: (signal: AbortSignal) => Promise<boolean>) {
  return async ({ request }: Pick<LoaderFunctionArgs, 'request'>) => {
    if ((await check?.(request.signal)) !== true) throw new AccessDenied();
    return null;
  };
}
