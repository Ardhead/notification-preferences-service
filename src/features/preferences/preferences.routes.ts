import { Hono } from 'hono';
import { validate } from '../../shared/http/middleware/validation.js';
import { updatePreferencesSchema } from './preferences.validators.js';
import * as preferencesController from './preferences.controller.js';

const router = new Hono();

router.get('/users/:id/preferences', preferencesController.getPreferences);
router.post('/users/:id/preferences', validate(updatePreferencesSchema), preferencesController.updatePreferences);

export { router as preferencesRouter };
