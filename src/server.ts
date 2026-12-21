import { databaseUrl, env } from './config/env.js';
import { createDbPool } from './db/client.js';
import { runMigrations } from './db/migrate.js';
import { buildApp } from './http-api/app.js';
import { createLogger } from './lib/logger.js';

const log = createLogger('server');

async function main(): Promise<void> {
  log.info('starting audiobook-harvester API');
  const db = createDbPool(databaseUrl(env));

  // Idempotent & advisory-lock protected: safe even if the worker does the same.
  await runMigrations(db);

  const app = buildApp(db);
  await app.listen({ port: env.APP_PORT, host: env.APP_HOST });
}

main().catch((error: unknown) => {
  log.error({ err: error }, 'fatal error during startup');
  process.exit(1);
});
