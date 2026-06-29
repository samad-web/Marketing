import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { api } from './routes/index.js';
import { errorHandler } from './middleware/index.js';
import { serveCache } from './controllers/posters.controller.js';
import { serveImage as serveInspiration } from './controllers/inspiration.controller.js';
import { wrap } from './middleware/index.js';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';

export function createApp() {
  const app = express();

  const allowed = env.corsOrigins;
  if (env.nodeEnv === 'production' && allowed.length === 0) {
    logger.warn('CORS_ORIGINS is empty in production — the API reflects any origin. Set CORS_ORIGINS to lock this down.');
  }
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      // No allowlist configured → reflect any origin (dev). Otherwise restrict
      // to the configured origins. Requests without an Origin header (curl,
      // server-to-server, same-origin) are always allowed.
      origin(origin, cb) {
        if (!origin || allowed.length === 0 || allowed.includes(origin)) return cb(null, true);
        cb(new Error('Not allowed by CORS'));
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '2mb' }));

  // public-ish cache path used by Evolution to fetch media (keeps Drive links private)
  app.get('/cache/:posterId', wrap(serveCache));
  // inspiration reference images (HMAC-token gated, served to <img> thumbnails)
  app.get('/inspirations/:inspirationId/raw', wrap(serveInspiration));

  app.use('/api', api);

  app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
  app.use(errorHandler);

  return app;
}
