import { Router, Request, Response } from 'express';
import { healthChecker } from '../lib/health.js';
import { metricsCollector } from '../lib/metrics.js';
import { metricsService } from '../services/metrics.service.js';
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
// Note: Should be protected by infrastructure-level auth (e.g., API Gateway, firewall)
router.post('/circuit-breakers/reset', (req: Request, res: Response) => {
  // Production: Configure API Gateway or firewall to restrict access to this endpoint
  const authHeader = req.headers.authorization || req.headers['x-api-key'];
  if (!authHeader || authHeader !== `Bearer ${process.env.ADMIN_API_KEY || ''}`) {
    return res.status(403).json({ error: 'Unauthorized. Set ADMIN_API_KEY to reset circuit breakers.' });
  }

  resetAllCircuitBreakers();
  logger.info('All circuit breakers reset by admin');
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

// Task 7: External API Metrics Endpoint
router.get('/metrics/external-apis', (req: Request, res: Response) => {
  const metrics = metricsService.getAllMetrics();
  res.json(metrics);
});

// Enhanced health endpoint with external API metrics
router.get('/health/detailed', async (req: Request, res: Response) => {
  try {
    const healthStatus = await healthChecker.getFullStatus();
    const enhancedMetrics = metricsService.getEnhancedHealthMetrics();
    const circuitBreakers = getAllCircuitBreakers();

    const response = {
      ...healthStatus,
      externalApiMetrics: enhancedMetrics,
      circuitBreakers,
      recommendations: generateHealthRecommendations(healthStatus, enhancedMetrics),
    };

    const statusCode = healthStatus.status === 'healthy' ? 200 : healthStatus.status === 'degraded' ? 200 : 503;
    res.status(statusCode).json(response);
  } catch (error) {
    logger.error('Detailed health check failed', { error });
    res.status(503).json({
      status: 'unhealthy',
      error: error instanceof Error ? error.message : String(error),
      timestamp: new Date().toISOString(),
    });
  }
});

// Recommendations based on health metrics
function generateHealthRecommendations(healthStatus: any, enhancedMetrics: any): string[] {
  const recommendations: string[] = [];

  // Check database health
  if (healthStatus.checks.database.status === 'error') {
    recommendations.push('Database is down. Check database connection and logs.');
  } else if (healthStatus.checks.database.latency && healthStatus.checks.database.latency > 500) {
    recommendations.push('Database latency is high (>500ms). Consider optimization or scaling.');
  }

  // Check Redis health
  if (healthStatus.checks.redis.status === 'error') {
    recommendations.push('Redis is down. Check Redis service and restart if needed.');
  }

  // Check memory
  if (healthStatus.checks.memory.status === 'error') {
    recommendations.push('Memory usage is critical. Consider restarting the application or scaling.');
  }

  // Check external API health
  for (const alert of enhancedMetrics.alerts) {
    recommendations.push(`Alert: ${alert}`);
  }

  // Check for high failure rates
  for (const [service, metrics] of Object.entries(enhancedMetrics.services)) {
    const m = metrics as any;
    if (m.failureRate > 15) {
      recommendations.push(`${service} failure rate is high (${m.failureRate.toFixed(1)}%). Investigate API health.`);
    }
  }

  return recommendations;
}

export default router;
