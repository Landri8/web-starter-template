import { healthPath, healthResponseSchema } from '@starter/contracts/health';
import express from 'express';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.get(healthPath, (_request, response) => {
    response.set('Cache-Control', 'no-store').json(healthResponseSchema.parse({ status: 'ok' }));
  });
  return app;
}
