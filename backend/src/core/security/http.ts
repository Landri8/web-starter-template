import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import type { Express } from 'express';
import type { Environment } from '#core/config/env';
import { sendProblem } from '#core/errors/problem';

export function configureSecurity(app: Express, config: Environment) {
  app.disable('x-powered-by');
  app.set('trust proxy', config.TRUSTED_PROXIES.length ? config.TRUSTED_PROXIES : false);
  app.use(helmet({ strictTransportSecurity: config.APP_ENV !== 'development' }));
  app.use(
    rateLimit({
      limit: config.RATE_LIMIT_PER_MINUTE,
      windowMs: 60000,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (_request, response) => sendProblem(response, 'rate_limited'),
    }),
  );
  if (config.CORS_ORIGINS.length) {
    app.use(
      cors({
        origin: config.CORS_ORIGINS,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
        allowedHeaders: ['Content-Type', 'Authorization'],
        exposedHeaders: ['X-Request-Id'],
        credentials: false,
      }),
    );
  }
}
