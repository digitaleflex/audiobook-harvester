import Fastify, { type FastifyBaseLogger, type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import type { Pool } from 'pg';
import { env } from '../config/env.js';
import { createLogger } from '../lib/logger.js';
import { registerErrorHandler } from './plugins/error-handler.js';
import { healthRoutes } from './routes/health.js';

/**
 * Build the Fastify instance (pure factory, no side effects).
 * Used by src/server.ts and by future integration tests.
 */
export function buildApp(db: Pool): FastifyInstance {
  const app = Fastify({
    // Cast needed: Fastify 5 types were written against pino 9's Logger;
    // we ship pino 10 (structurally compatible at runtime).
    loggerInstance: createLogger('api') as FastifyBaseLogger,
    bodyLimit: 1024 * 1024,
  });

  if (env.NODE_ENV === 'development') {
    // The Vite dev server proxies /api in production builds; CORS is only
    // useful for local development with a separate origin.
    void app.register(cors, { origin: true });
  }

  registerErrorHandler(app);

  void app.register(healthRoutes(db));

  return app;
}
