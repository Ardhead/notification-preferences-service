import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { env } from './shared/config/env.js';
import { logger } from './shared/logging/logger.js';
import { prisma } from './shared/db/prisma.js';
import { errorHandler } from './shared/http/middleware/error-handler.js';
import { requestLogger } from './shared/http/middleware/request-logger.js';
import { defaultsRouter } from './features/defaults/defaults.routes.js';
import { policiesRouter } from './features/policies/policies.routes.js';
import { preferencesRouter } from './features/preferences/preferences.routes.js';
import { evaluationRouter } from './features/evaluation/evaluation.routes.js';

const app = new Hono();

app.use('*', requestLogger);
app.onError(errorHandler);

app.get('/health', (c) => c.json({ status: 'ok' }));

app.route('/defaults', defaultsRouter);
app.route('/admin/policies', policiesRouter);
app.route('/', preferencesRouter);
app.route('/', evaluationRouter);

// TODO(metrics): counter http_requests_total{method,path,status}
// TODO(metrics): counter errors_total{type,endpoint}

serve({ fetch: app.fetch, port: env.PORT, hostname: env.HOST }, (info) => {
  logger.info({ event: 'server_started', port: info.port, hostname: env.HOST });
});

const shutdown = async () => {
  logger.info({ event: 'shutdown' });
  await prisma.$disconnect();
  process.exit(0);
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
