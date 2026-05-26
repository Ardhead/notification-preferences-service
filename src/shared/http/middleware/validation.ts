import type { MiddlewareHandler } from 'hono';
import { z } from 'zod';
import { ValidationError } from '../errors.js';

export function validate(schema: z.ZodSchema): MiddlewareHandler {
  return async (c, next) => {
    const result = schema.safeParse(await c.req.json());
    if (!result.success) {
      throw new ValidationError(result.error.errors.map(e => e.message).join('; '));
    }
    (c as unknown as Record<string, unknown>).validated = result.data;
    await next();
  };
}
