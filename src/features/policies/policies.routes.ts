import { Hono } from 'hono';
import { validate } from '../../shared/http/middleware/validation.js';
import { createPolicySchema } from './policies.validators.js';
import * as policiesController from './policies.controller.js';

const router = new Hono();

router.post('/', validate(createPolicySchema), policiesController.createPolicy);

export { router as policiesRouter };
