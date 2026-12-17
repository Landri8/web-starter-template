import { z } from 'zod';

const publicConfigSchema = z.object({
  mode: z.enum(['development', 'staging', 'production', 'test']),
  name: z.string().trim().min(1).default('Web Starter V2'),
});

export function readPublicConfig(env: ImportMetaEnv) {
  return publicConfigSchema.parse({ mode: env.MODE, name: env.VITE_PUBLIC_APP_NAME });
}
