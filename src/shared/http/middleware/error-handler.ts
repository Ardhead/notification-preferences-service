import type { ErrorHandler } from 'hono';
import { AppError } from '../errors.js';
import { logger } from '../../logging/logger.js';

export const errorHandler: ErrorHandler = (err, c) => {
  if (err instanceof AppError) {
    return c.json({ error: err.message }, err.statusCode as 400 | 404);
  }

  logger.error({ event: 'unhandled_error', err });
  return c.json({ error: 'Internal server error' }, 500);
};
