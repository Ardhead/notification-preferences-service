import { Hono } from 'hono';
import * as defaultsController from './defaults.controller.js';

const router = new Hono();

router.get('/', defaultsController.getAllDefaults);

export { router as defaultsRouter };
