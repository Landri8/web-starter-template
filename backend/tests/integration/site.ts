import { once } from 'node:events';
import { join, resolve } from 'node:path';
import express from 'express';
import { createApp } from '#app/create-app';
import { readEnvironment } from '#core/config/env';
import { createLogger } from '#core/logging/logger';
import { createDatabase } from '#db/client';
import { testDatabaseUrl } from './target.ts';

// Serve only local build artifacts. Never attach to a developer's running server.
export async function startSite(
  modules?: (db: ReturnType<typeof createDatabase>) => express.Router,
) {
  const config = readEnvironment({ DATABASE_URL: testDatabaseUrl });
  const db = createDatabase(testDatabaseUrl, config.DB_POOL_SIZE, () => {
    throw new Error('Test database connection failed');
  });
  const api = createApp(config, createLogger('silent'), db.ping, modules?.(db));
  const web = express();
  const dist = resolve(import.meta.dirname, '../../../frontend/dist');
  web.use((req, res, next) => (req.path.startsWith('/api/') ? api(req, res) : next()));
  web.use(express.static(dist));
  web.get('/{*path}', (_req, res) => res.sendFile(join(dist, 'index.html')));
  const server = web.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test server has no TCP address.');
  return {
    origin: 'http://127.0.0.1:' + address.port,
    async close() {
      const closed = once(server, 'close');
      server.close();
      await closed;
      await db.close();
    },
  };
}
