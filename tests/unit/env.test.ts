import { describe, expect, it } from 'vitest';
import { databaseUrl, loadEnv } from '../../src/config/env.js';

describe('loadEnv', () => {
  it('falls back to defaults for a minimal environment', () => {
    const env = loadEnv({});
    expect(env.APP_PORT).toBe(3000);
    expect(env.NODE_ENV).toBe('development');
    expect(env.LIBRIVOX_ENABLED).toBe(true);
    expect(env.LIBRARY_ROOT).toBe('./library');
    expect(env.LIBRIVOX_MIN_REQUEST_INTERVAL_MS).toBe(1500);
  });

  it('coerces numbers and parses booleans', () => {
    const env = loadEnv({
      APP_PORT: '8080',
      POSTGRES_PORT: '6543',
      LIBRIVOX_ENABLED: 'no',
      IA_ENABLED: '0',
      DOWNLOAD_CONCURRENCY: '4',
    });
    expect(env.APP_PORT).toBe(8080);
    expect(env.POSTGRES_PORT).toBe(6543);
    expect(env.LIBRIVOX_ENABLED).toBe(false);
    expect(env.IA_ENABLED).toBe(false);
    expect(env.DOWNLOAD_CONCURRENCY).toBe(4);
  });

  it('rejects invalid values', () => {
    expect(() => loadEnv({ APP_PORT: 'not-a-port' })).toThrowError(/APP_PORT/);
  });
});

describe('databaseUrl', () => {
  it('prefers DATABASE_URL when provided', () => {
    const env = loadEnv({ DATABASE_URL: 'postgres://u:p@host:5432/db' });
    expect(databaseUrl(env)).toBe('postgres://u:p@host:5432/db');
  });

  it('builds and URL-encodes the connection string from parts', () => {
    const env = loadEnv({
      POSTGRES_USER: 'audiobook',
      POSTGRES_PASSWORD: 'p@ss word',
      POSTGRES_HOST: 'db',
      POSTGRES_PORT: '5432',
      POSTGRES_DB: 'library',
    });
    expect(databaseUrl(env)).toBe('postgres://audiobook:p%40ss%20word@db:5432/library');
  });
});
