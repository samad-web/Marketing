import { Router, Request, Response } from 'express';
import { healthChecker } from '../lib/health.js';
import { metricsCollector } from '../lib/metrics.js';
import { getAllCircuitBreakers, resetAllCircuitBreakers } from '../lib/circuit-breaker.js';
import { logger } from '../lib/logger.js';

const router = Router();

// Health check endpoint
router.get('/health', async (req: Request, res: Response) => {
  try {
    const status = await healthChecker.getFullStatus();
    const statusCode = status.status === 'healthy' ? 200 : status.status === 'degraded' ? 200 : 503;
    res.status(statusCode).json(status);
  } catch (error) {
    logger.error('Health check failed', { error });
    res.status(503).json({
      status: 'unhealthy',
      error: error instanceof Error ? error.message : String(error),
      timestamp: new Date().toISOString(),
    });
  }
});

// Liveness probe (Kubernetes)
router.get('/live', (req: Request, res: Response) => {
  res.status(200).json({ status: 'alive' });
});

// Readiness probe (Kubernetes)
router.get('/ready', async (req: Request, res: Response) => {
  try {
    const status = await healthChecker.getFullStatus();
    const ready = status.status === 'healthy' || status.status === 'degraded';
    res.status(ready ? 200 : 503).json({
      ready,
      status: status.status,
    });
  } catch (error) {
    res.status(503).json({ ready: false });
  }
});

// Metrics endpoint
router.get('/metrics', (req: Request, res: Response) => {
  const aggregates = metricsCollector.getAggregates();
  const byPath = metricsCollector.getMetricsByPath();

  res.json({
    aggregates,
    byPath,
    timestamp: new Date().toISOString(),
  });
});

// Recent requests (for debugging)
router.get('/metrics/requests', (req: Request, res: Response) => {
  const limit = Math.min(parseInt(req.query.limit as string) || 100, 1000);
  const requests = metricsCollector.getRecentRequests(limit);

  res.json({
    total: requests.length,
    requests,
    timestamp: new Date().toISOString(),
  });
});

// Circuit breaker status
router.get('/circuit-breakers', (req: Request, res: Response) => {
  const breakers = getAllCircuitBreakers();
  res.json({
    breakers,
    timestamp: new Date().toISOString(),
  });
});

// Reset circuit breakers (admin only)
router.post('/circuit-breakers/reset', (req: Request, res: Response) => {
  // TODO: Add admin authorization check
  resetAllCircuitBreakers();
  res.json({
    message: 'All circuit breakers reset',
    timestamp: new Date().toISOString(),
  });
});

// Version and environment info
router.get('/info', (req: Request, res: Response) => {
  res.json({
    app: 'EVOKZ Poster Scheduler',
    version: process.env.APP_VERSION || '2.1.0',
    environment: process.env.NODE_ENV || 'development',
    nodeVersion: process.version,
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    timestamp: new Date().toISOString(),
  });
});

export default router;
