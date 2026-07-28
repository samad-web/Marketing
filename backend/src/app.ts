import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { api } from './routes/index.js';
import systemRoutes from './routes/system.js';
import { errorHandler } from './middleware/index.js';
import { requestLogger } from './middleware/request-logger.js';
import { serveCache } from './controllers/posters.controller.js';
import { serveImage as serveInspiration } from './controllers/inspiration.controller.js';
import { wrap } from './middleware/index.js';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';

export function createApp() {
  const app = express();

  const allowed = env.corsOrigins;
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

  // Request logging (before CORS to catch all requests)
  if (env.nodeEnv === 'development') {
    app.use(requestLogger);
  }

  app.use(
    cors({
      origin(origin, cb) {
        // Requests without Origin header (curl, server-to-server, same-origin) always allowed
        if (!origin) return cb(null, true);

        // Production: only allow explicitly configured origins
        if (env.nodeEnv === 'production') {
          if (allowed.includes(origin)) return cb(null, true);
          return cb(new Error('Not allowed by CORS'));
        }

        // Development: allow configured origins, or any if empty (convenience)
        if (allowed.length === 0 || allowed.includes(origin)) return cb(null, true);
        cb(new Error('Not allowed by CORS'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
      maxAge: 86400,
    }),
  );
  app.use(express.json({ limit: '2mb' }));

  // public-ish cache path used by Evolution to fetch media (keeps Drive links private)
  app.get('/cache/:posterId', wrap(serveCache));
  // inspiration reference images (HMAC-token gated, served to <img> thumbnails)
  app.get('/inspirations/:inspirationId/raw', wrap(serveInspiration));

  // System health and metrics endpoints (unprotected, but should be behind firewall in production)
  app.use('/system', systemRoutes);

  app.use('/api', api);

  app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
  app.use(errorHandler);

  return app;
}
