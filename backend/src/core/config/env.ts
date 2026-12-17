import { z } from 'zod';

const environmentSchema = z.object({
  APP_ENV: z.enum(['development', 'staging', 'production']).default('development'),
  HOST: z.string().trim().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
});

export function readEnvironment(source: NodeJS.ProcessEnv) {
  return environmentSchema.parse(source);
}
