import { createServer } from 'node:http';
import { once } from 'node:events';
import { createApp } from '#app/create-app';
import { ConfigurationError, readEnvironment } from '#core/config/env';
import { createLogger } from '#core/logging/logger';
import { createDatabase } from '#db/client';

async function start() {
  const config = readEnvironment(process.env);
  const logger = createLogger(config.LOG_LEVEL);
  const db = createDatabase(config.DATABASE_URL, config.DB_POOL_SIZE, () =>
    logger.error('database.connection_failed'),
  );
  let draining = false;
  const app = createApp(config, logger, () => (draining ? Promise.resolve(false) : db.ping()));
  const server = createServer(
    { headersTimeout: 10000, requestTimeout: 20000, keepAliveTimeout: 5000 },
    app,
  );
  server.setTimeout(30000);
  server.listen(config.PORT, config.HOST);
  await once(server, 'listening');
  logger.info({ port: config.PORT, environment: config.APP_ENV }, 'server.listening');

  function shutdown() {
    if (draining) return;
    draining = true;
    logger.info('server.draining');
    const deadline = setTimeout(() => {
      server.closeAllConnections();
      logger.error('server.shutdown_timeout');
      process.exit(1);
    }, 25000);
    deadline.unref();
    server.close((error) => {
      void db
        .close()
        .then(() => {
          clearTimeout(deadline);
          if (error) process.exitCode = 1;
          logger.info('server.stopped');
        })
        .catch(() => {
          logger.error('database.shutdown_failed');
          process.exitCode = 1;
        });
    });
  }
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

start().catch((error: unknown) => {
  const reason =
    error instanceof ConfigurationError ? error.message : 'Unable to start HTTP server';
  createLogger('error').error({ reason }, 'server.start_failed');
  process.exitCode = 1;
});
