import { pino, type DestinationStream } from 'pino';

const fields = [
  'authorization',
  'cookie',
  'password',
  'token',
  'accessToken',
  'refreshToken',
  'secret',
  'apiKey',
  'DATABASE_URL',
  'MIGRATION_DATABASE_URL',
  'SEED_DATABASE_URL',
  'POSTGRES_PASSWORD',
  'sessionId',
  'access_token',
  'refresh_token',
  'Authorization',
  'Cookie',
  'req',
  'res',
  'body',
  'headers',
  'err',
  'error',
];
export function createLogger(level: string, stream?: DestinationStream) {
  return pino(
    {
      level,
      base: null,
      redact: { paths: fields.flatMap((field) => [field, '*.' + field]), remove: true },
    },
    stream ?? process.stdout,
  );
}
