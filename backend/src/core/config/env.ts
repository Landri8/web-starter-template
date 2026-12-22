import { z } from 'zod';

const list = (schema: z.ZodType<string, string>) =>
  z
    .string()
    .default('')
    .transform((value) => (value ? value.split(',').map((item) => item.trim()) : []))
    .pipe(z.array(schema));
const origin = z
  .url({ protocol: /^https?$/ })
  .refine((value) => URL.parse(value)?.origin === value);
const proxy = z
  .union([z.ipv4(), z.ipv6(), z.cidrv4(), z.cidrv6()])
  .refine((value) => !value.endsWith('/0'));
const databaseUrl = z.url({ protocol: /^postgres(ql)?$/ }).refine((value) => {
  const url = URL.parse(value);
  return !!url?.hostname && url.pathname.length > 1 && !url.hash;
});

const environmentSchema = z.object({
  APP_ENV: z.enum(['development', 'staging', 'production']).default('development'),
  HOST: z.string().trim().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: databaseUrl,
  DB_POOL_SIZE: z.coerce.number().int().min(1).max(100).default(10),
  CORS_ORIGINS: list(origin),
  TRUSTED_PROXIES: list(proxy),
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().max(100000).default(120),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
});

export type Environment = z.infer<typeof environmentSchema>;

export class ConfigurationError extends Error {}

export function readEnvironment(source: NodeJS.ProcessEnv): Environment {
  const parsed = environmentSchema.safeParse(source);
  if (!parsed.success) {
    const keys = parsed.error.issues.map((issue) => String(issue.path[0]));
    throw new ConfigurationError('Invalid configuration: ' + [...new Set(keys)].join(', '));
  }
  const config = parsed.data;
  if (source.NODE_ENV === 'production' && config.APP_ENV === 'development')
    throw new ConfigurationError('Set APP_ENV explicitly for deployment.');
  if (config.APP_ENV !== 'development') {
    const params = new URL(config.DATABASE_URL).searchParams;
    if (
      params.get('sslmode') !== 'verify-full' ||
      [...params.keys()].some((key) => key !== 'sslmode') ||
      params.size !== 1
    ) {
      throw new ConfigurationError('DATABASE_URL requires sslmode=verify-full for deployment.');
    }
    if (config.CORS_ORIGINS.some((item) => !item.startsWith('https://')))
      throw new ConfigurationError('CORS_ORIGINS requires HTTPS for deployment.');
  }
  return config;
}
