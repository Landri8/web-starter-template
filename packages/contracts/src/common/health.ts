import { z } from 'zod';
import { emptyInput, type Operation } from './http.ts';

export const healthPath = '/api/v1/health';
export const healthResponseSchema = z.strictObject({ status: z.literal('ok') });
export type HealthResponse = z.infer<typeof healthResponseSchema>;

const probe = {
  method: 'get',
  access: 'public',
  params: emptyInput,
  query: emptyInput,
  body: z.undefined(),
} as const;

export const operations = {
  health: { ...probe, operationId: 'health', path: healthPath, response: healthResponseSchema },
  readiness: {
    ...probe,
    operationId: 'readiness',
    path: '/api/v1/ready',
    response: z.strictObject({ status: z.literal('ready') }),
  },
} as const satisfies Record<string, Operation>;
