import type { Context } from 'hono';
import * as defaultsService from './defaults.service.js';

export async function getAllDefaults(c: Context) {
  const defaults = await defaultsService.getAllDefaults();
  return c.json(defaults);
}
