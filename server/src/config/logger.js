import pino from 'pino';
import { env } from './env.js';

export const logger = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : process.env.LOG_LEVEL || 'info',
  base: {
    service: 'krikbuzz-live-server',
    instanceId: env.INSTANCE_ID,
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: {
    paths: [
      'req.headers.authorization',
      'password',
      'passwordHash',
      'GROQ_API_KEY',
      'GEMINI_API_KEY',
      'JWT_SECRET',
      'token',
    ],
    censor: '[REDACTED]',
  },
});

const MAX_RECENT_ERRORS = 50;
const recentErrors = [];

export function recordError(scope, error, meta = {}) {
  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    scope,
    message: error?.message || String(error),
    code: error?.code || error?.statusCode || undefined,
    meta,
    timestamp: new Date().toISOString(),
  };
  recentErrors.unshift(entry);
  if (recentErrors.length > MAX_RECENT_ERRORS) {
    recentErrors.length = MAX_RECENT_ERRORS;
  }
  logger.error({ scope, err: error?.message, code: entry.code, meta }, `${scope}: ${entry.message}`);
}

export function getRecentErrors(limit = 20) {
  return recentErrors.slice(0, limit);
}
