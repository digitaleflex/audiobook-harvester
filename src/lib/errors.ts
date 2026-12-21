/** Base class for expected application errors (mapped to HTTP responses). */
export class AppError extends Error {
  constructor(
    message: string,
    readonly statusCode: number = 500,
    readonly code: string = 'INTERNAL_ERROR',
    readonly details: unknown = null,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super(message, 400, 'VALIDATION_ERROR', details ?? null);
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string, identifier?: string | number) {
    super(
      identifier === undefined
        ? `${resource} not found`
        : `${resource} '${identifier}' not found`,
      404,
      'NOT_FOUND',
    );
  }
}
