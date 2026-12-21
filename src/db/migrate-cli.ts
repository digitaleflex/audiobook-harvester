import { databaseUrl, env } from '../config/env.js';
import { createLogger } from '../lib/logger.js';
import { createDbPool } from './client.js';
import { runMigrations } from './migrate.js';

const log = createLogger('migrate');

/** Manual entrypoint: `npm run migrate`. */
async function main(): Promise<void> {
  const pool = createDbPool(databaseUrl(env), { max: 1 });
  try {
    const result = await runMigrations(pool);
    log.info(result, 'migrations complete');
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  log.error({ err: error }, 'migration run failed');
  process.exitCode = 1;
});
