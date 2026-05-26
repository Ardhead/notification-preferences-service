import { Hono } from 'hono';
import { validate } from '../../shared/http/middleware/validation.js';
import { evaluateSchema } from './evaluation.validators.js';
import * as evaluationController from './evaluation.controller.js';

const router = new Hono();

router.post('/evaluate', validate(evaluateSchema), evaluationController.evaluate);

export { router as evaluationRouter };
