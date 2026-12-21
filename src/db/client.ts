import { Pool, type PoolConfig } from 'pg';

/** Create a PostgreSQL connection pool. */
export function createDbPool(connectionString: string, options: PoolConfig = {}): Pool {
  return new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    ...options,
  });
}
