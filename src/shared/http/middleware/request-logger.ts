import type { MiddlewareHandler } from 'hono';
import { logger } from '../../logging/logger.js';

export const requestLogger: MiddlewareHandler = async (c, next) => {
  const start = Date.now();
  await next();
  const ms = Date.now() - start;
  logger.info({
    event: 'http_request',
    method: c.req.method,
    path: c.req.path,
    status: c.res.status,
    ms,
  });
};
