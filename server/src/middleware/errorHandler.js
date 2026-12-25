import { ZodError } from 'zod';
import { AppError } from '../utils/errors.js';
import { recordError } from '../config/logger.js';

export function validateBody(schema) {
  return (req, _res, next) => {
    try {
      req.validatedBody = schema.parse(req.body ?? {});
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        return next(
          new AppError(
            err.issues[0]?.message || 'Validation failed',
            400,
            'VALIDATION_ERROR',
            err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
          )
        );
      }
      next(err);
    }
  };
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: 'Route not found',
    code: 'NOT_FOUND',
    path: req.originalUrl,
  });
}

export function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  // Mongoose duplicate key error
  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'resource';
    return res.status(409).json({
      error: `Duplicate ${field} already exists`,
      code: 'DUPLICATE_KEY',
    });
  }

  // Mongoose cast error
  if (err?.name === 'CastError') {
    return res.status(400).json({
      error: 'Invalid identifier format',
      code: 'INVALID_ID',
    });
  }

  // JSON parse error
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'Invalid JSON payload',
      code: 'INVALID_JSON',
    });
  }

  recordError('http', err, { method: req.method, url: req.originalUrl });

  return res.status(500).json({
    error: 'An unexpected server error occurred',
    code: 'INTERNAL_ERROR',
  });
}
