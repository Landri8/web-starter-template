import { Router } from 'express';
import { operations } from '@starter/contracts/health';
import { handler } from '#core/http/operation';
import { HttpError } from '#core/errors/problem';

export function routes(ready: () => Promise<boolean>) {
  const router = Router();
  const { health, readiness } = operations;
  router[health.method](
    health.path,
    handler(health, () => ({ status: 'ok' }) as const),
  );
  router[readiness.method](
    readiness.path,
    handler(readiness, async () => {
      if (!(await ready().catch(() => false))) throw new HttpError('unavailable');
      return { status: 'ready' } as const;
    }),
  );
  return router;
}
