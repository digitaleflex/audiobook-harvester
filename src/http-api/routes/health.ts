import type { FastifyPluginAsync } from 'fastify';
import type { Pool } from 'pg';

/** GET /health — liveness probe + database connectivity check. */
export function healthRoutes(db: Pool): FastifyPluginAsync {
  return async (app) => {
    app.get('/health', async () => {
      await db.query('SELECT 1');
      return { status: 'ok', uptimeSeconds: Math.round(process.uptime()) };
    });
  };
}
