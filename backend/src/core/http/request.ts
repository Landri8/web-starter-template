import { randomUUID } from 'node:crypto';
import express, { type RequestHandler } from 'express';
import type { Logger } from 'pino';
import { HttpError, sendProblem } from '#core/errors/problem';

export function requestContext(logger: Logger, timeoutMs: number): RequestHandler {
  return (request, response, next) => {
    const requestId = randomUUID();
    const start = performance.now();
    response.set({ 'X-Request-Id': requestId, 'Cache-Control': 'no-store' });
    const timer = setTimeout(() => {
      if (!response.headersSent) sendProblem(response, 'timeout');
      else response.destroy();
    }, timeoutMs);
    timer.unref();
    response.once('close', () => {
      clearTimeout(timer);
      const status = response.writableFinished ? response.statusCode : 499;
      const level = status >= 500 ? 'error' : 'info';
      logger[level](
        {
          requestId,
          method: request.method,
          status,
          durationMs: Math.round(performance.now() - start),
        },
        'http.request',
      );
    });
    next();
  };
}

const parseJson = express.json({ limit: '64kb', inflate: false, strict: true });
export const jsonBody: RequestHandler = (request, response, next) => {
  const hasBody =
    request.headers['transfer-encoding'] !== undefined ||
    Number(request.headers['content-length']) > 0;
  if (hasBody && !request.is('application/json')) return next(new HttpError('unsupported_media'));
  parseJson(request, response, (error: unknown) => {
    if (!error) return next();
    const status = typeof error === 'object' && 'status' in error ? error.status : 400;
    if (status === 413) return next(new HttpError('payload_too_large'));
    if (status === 415) return next(new HttpError('unsupported_media'));
    next(new HttpError('invalid_request'));
  });
};
