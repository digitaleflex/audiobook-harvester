import pino, { type Logger } from 'pino';
import { env } from '../config/env.js';

const rootLogger = pino({
  level: env.LOG_LEVEL,
  // Pretty console output for local development only; JSON logs in production.
  ...(env.NODE_ENV === 'development'
    ? {
        transport: {
          target: 'pino-pretty',
          options: { translateTime: 'SYS:HH:MM:ss.l', ignore: 'pid,hostname' },
        },
      }
    : {}),
});

/** Namespaced logger: createLogger('api'), createLogger('worker'), ... */
export function createLogger(service: string, bindings: Record<string, unknown> = {}): Logger {
  return rootLogger.child({ service, ...bindings });
}

export type { Logger };
