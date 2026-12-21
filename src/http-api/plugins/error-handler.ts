import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AppError } from '../../lib/errors.js';

interface ErrorBody {
  error: { code: string; message: string; details?: unknown };
}

function isPgErrorCode(error: unknown, pgCode: string): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === pgCode
  );
}

/**
 * Central error handling:
 * - AppError            -> its own status code + machine-readable code
 * - pg unique violation -> 409 CONFLICT
 * - validation errors   -> 400
 * - anything else        -> 500 (details logged, not leaked to the client)
 */
export function registerErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler((error: FastifyError, request: FastifyRequest, reply: FastifyReply) => {
    if (error instanceof AppError) {
      const body: ErrorBody = {
        error: { code: error.code, message: error.message, details: error.details ?? undefined },
      };
      void reply.status(error.statusCode).send(body);
      return;
    }

    if (isPgErrorCode(error, '23505')) {
      void reply
        .status(409)
        .send({ error: { code: 'CONFLICT', message: 'Resource already exists' } } satisfies ErrorBody);
      return;
    }

    if (error.validation !== undefined) {
      void reply
        .status(400)
        .send({ error: { code: 'VALIDATION_ERROR', message: error.message } } satisfies ErrorBody);
      return;
    }

    request.log.error({ err: error }, 'unhandled error');
    void reply
      .status(500)
      .send({
        error: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
      } satisfies ErrorBody);
  });

  app.setNotFoundHandler((request, reply) => {
    void reply.status(404).send({
      error: { code: 'NOT_FOUND', message: `Route ${request.method} ${request.url} not found` },
    } satisfies ErrorBody);
  });
}
