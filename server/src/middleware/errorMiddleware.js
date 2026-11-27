import { AppError, sendError } from '../utils/apiResponse.js';
import { env } from '../config/env.js';

export function notFoundHandler(req, res) {
  return sendError(
    res,
    404,
    'ROUTE_NOT_FOUND',
    `Route ${req.method} ${req.originalUrl} not found.`
  );
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.code, err.message, err.details);
  }

  if (err?.name === 'ZodError') {
    return sendError(
      res,
      400,
      'VALIDATION_ERROR',
      'Request validation failed.',
      err.errors?.map((e) => ({
        path: e.path.join('.'),
        message: e.message,
      }))
    );
  }

  if (err?.code === 11000) {
    return sendError(
      res,
      409,
      'DUPLICATE_RESOURCE',
      'A resource with this unique identifier already exists.'
    );
  }

  if (!env.isProd && process.env.NODE_ENV !== 'test') {
    // Log error metadata without request body / personal answers
    console.error(`[FormFlow Error] ${req.method} ${req.originalUrl}:`, err.message);
  }

  return sendError(
    res,
    500,
    'INTERNAL_SERVER_ERROR',
    'An unexpected server error occurred.'
  );
}
