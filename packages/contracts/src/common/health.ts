import { z } from 'zod';

export const healthPath = '/api/v1/health';
export const healthResponseSchema = z.strictObject({ status: z.literal('ok') });
export type HealthResponse = z.infer<typeof healthResponseSchema>;
