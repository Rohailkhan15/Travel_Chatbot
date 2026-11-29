// @ts-check
import express from 'express';
import helmet from 'helmet';

/**
 * Build the Express app. No business logic lives here: routes call services.
 *
 * Body parsing is deliberately not global. The only route that accepts a body
 * is the WhatsApp webhook (Phase 3), which needs the raw bytes to verify
 * X-Hub-Signature-256 and gets its own size-limited raw parser.
 *
 * @param {{ logger: import('./utils/logger.js').Logger }} deps
 */
export function createApp({ logger }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Unknown routes: say nothing about what exists.
  app.use((_req, res) => {
    res.status(404).json({ error: 'not_found' });
  });

  // Last-resort error handler: log the real error, return a generic one.
  app.use(
    /** @type {import('express').ErrorRequestHandler} */
    (err, _req, res, _next) => {
      const status = typeof err?.status === 'number' && err.status < 500 ? err.status : 500;
      if (status >= 500) logger.error({ err }, 'unhandled request error');
      res.status(status).json({ error: status >= 500 ? 'internal_error' : 'bad_request' });
    },
  );

  return app;
}
