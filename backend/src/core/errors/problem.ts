import { problem, type ProblemCode } from '@starter/contracts/http';
import type { ErrorRequestHandler, Response } from 'express';

export class HttpError extends Error {
  readonly code: ProblemCode;
  constructor(code: ProblemCode) {
    super(code);
    this.code = code;
  }
}

export function sendProblem(response: Response, code: ProblemCode) {
  const payload = problem(code, String(response.getHeader('x-request-id')));
  response.status(payload.status).type('application/problem+json').json(payload);
}

export const handleError: ErrorRequestHandler = (error: unknown, _request, response, _next) => {
  if (response.headersSent) {
    if (!response.writableEnded) response.destroy();
    return;
  }
  if (error instanceof HttpError) return sendProblem(response, error.code);
  if (error instanceof URIError) return sendProblem(response, 'invalid_request');
  sendProblem(response, 'internal_error');
};
