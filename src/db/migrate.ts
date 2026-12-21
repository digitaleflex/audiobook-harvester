import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Pool } from 'pg';
import { createLogger } from '../lib/logger.js';

const log = createLogger('migrate');

const MODULE_DIR = dirname(fileURLToPath(import.meta.url));
/** src/db (or dist/db) -> ../.. -> <project root>/migrations. */
const MIGRATIONS_DIR = join(MODULE_DIR, '..', '..', 'migrations');

/** Advisory lock key so concurrent app/worker startups serialize migrations. */
const MIGRATION_LOCK_ID = 852_174_963;

export interface MigrationResult {
  applied: string[];
  skipped: string[];
}

/**
 * Apply pending .sql migrations (sorted by filename) exactly once.
 * - tracked in the `schema_migrations` table (name + sha256 checksum)
 * - each file runs in its own transaction
 * - an already-applied file whose content changed aborts startup (fail fast)
 */
export async function runMigrations(pool: Pool): Promise<MigrationResult> {
  const files = (await readdir(MIGRATIONS_DIR)).filter((file) => file.endsWith('.sql')).sort();
  const applied: string[] = [];
  const skipped: string[] = [];

  const client = await pool.connect();
  try {
    await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      id bigserial PRIMARY KEY,
      name text NOT NULL UNIQUE,
      checksum text NOT NULL,
      applied_at timestamptz NOT NULL DEFAULT now()
    )`);

    await client.query('SELECT pg_advisory_lock($1)', [MIGRATION_LOCK_ID]);
    try {
      for (const file of files) {
        const sql = await readFile(join(MIGRATIONS_DIR, file), 'utf8');
        const checksum = createHash('sha256').update(sql, 'utf8').digest('hex');

        const existing = await client.query<{ checksum: string }>(
          'SELECT checksum FROM schema_migrations WHERE name = $1',
          [file],
        );
        const previous = existing.rows[0];
        if (previous !== undefined) {
          if (previous.checksum !== checksum) {
            throw new Error(`migration "${file}" was modified after being applied — refusing to run`);
          }
          skipped.push(file);
          continue;
        }

        log.info({ migration: file }, 'applying migration');
        await client.query('BEGIN');
        try {
          await client.query(sql);
          await client.query('INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)', [
            file,
            checksum,
          ]);
          await client.query('COMMIT');
          applied.push(file);
        } catch (error) {
          await client.query('ROLLBACK');
          throw error;
        }
      }
    } finally {
      await client.query('SELECT pg_advisory_unlock($1)', [MIGRATION_LOCK_ID]);
    }
  } finally {
    client.release();
  }

  log.info({ applied: applied.length, skipped: skipped.length }, 'migrations up to date');
  return { applied, skipped };
}
