import express, { type Router } from 'express';
import type { Logger } from 'pino';
import type { Environment } from '#core/config/env';
import { handleError, sendProblem } from '#core/errors/problem';
import { requestContext, jsonBody } from '#core/http/request';
import { configureSecurity } from '#core/security/http';
import { routes } from '#app/routes';

export function createApp(
  config: Environment,
  logger: Logger,
  ready: () => Promise<boolean>,
  modules?: Router,
) {
  const app = express();
  app.set('env', config.APP_ENV === 'development' ? 'development' : 'production');
  app.set('query parser', 'simple');
  app.use(requestContext(logger, 15000));
  configureSecurity(app, config);
  app.use(jsonBody);
  app.use(routes(ready));
  if (modules) app.use(modules);
  app.use((_request, response) => sendProblem(response, 'not_found'));
  app.use(handleError);
  return app;
}
