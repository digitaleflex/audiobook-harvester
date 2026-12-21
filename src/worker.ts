import { databaseUrl, env } from './config/env.js';
import { createDbPool } from './db/client.js';
import { runMigrations } from './db/migrate.js';
import { createLogger } from './lib/logger.js';

const log = createLogger('worker');

async function main(): Promise<void> {
  log.info('starting audiobook-harvester worker');
  const db = createDbPool(databaseUrl(env));

  // Idempotent & advisory-lock protected: safe even if the API does the same.
  await runMigrations(db);

  // Step 4 will register the pg-boss consumers (sync + download queues) here.
  log.info('worker skeleton is idle — download consumers arrive in a later step');

  // Keep the process alive until real consumers are registered.
  setInterval(() => {
    log.debug('worker alive');
  }, 60_000);
}

main().catch((error: unknown) => {
  log.error({ err: error }, 'fatal error during startup');
  process.exit(1);
});
