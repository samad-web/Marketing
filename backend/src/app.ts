import express from 'express';
import helmet from 'helmet';
import { api } from './routes/index.js';
import systemRoutes from './routes/system.js';
import { errorHandler } from './middleware/index.js';
import { requestLogger } from './middleware/request-logger.js';
import { corsMiddleware, validateCorsConfig } from './middleware/cors.middleware.js';
import { rawBodyVerify } from './middleware/webhookVerify.middleware.js';
import { serveCache } from './controllers/posters.controller.js';
import { serveImage as serveInspiration } from './controllers/inspiration.controller.js';
import { wrap } from './middleware/index.js';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';

export function createApp() {
  // Validate CORS configuration before starting the app
  validateCorsConfig();

  const app = express();

  // We run behind exactly one reverse proxy (Render). Without this, req.ip is
  // the proxy's address for every request, so the per-IP rate limiters key all
  // traffic into a single bucket. Trust one hop only — trusting all of them
  // would let a client spoof X-Forwarded-For and sidestep the limits.
  app.set('trust proxy', 1);

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

  // Request logging (before CORS to catch all requests)
  if (env.nodeEnv === 'development') {
    app.use(requestLogger);
  }

  // CORS middleware with strict production validation and empty origin rejection
  app.use(corsMiddleware());

  // Parse JSON bodies. `verify` hands us the exact bytes for webhook HMAC
  // checks without disturbing the stream — capturing the raw body in a
  // separate middleware ahead of this would break parsing for every request.
  app.use(express.json({ limit: '2mb', verify: rawBodyVerify }));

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
