import { Router, Request, Response } from 'express';
import { healthChecker } from '../lib/health.js';
import { healthMonitoringService } from '../lib/health-monitoring.js';
import { metricsCollector } from '../lib/metrics.js';
import { metricsService } from '../services/metrics.service.js';
import { getAllCircuitBreakers, resetAllCircuitBreakers } from '../lib/circuit-breaker.js';
import { logger } from '../lib/logger.js';

const router = Router();

/**
 * Issue #10: Enhanced Health Check Endpoints
 *
 * These endpoints properly monitor all critical services:
 * - Database (PostgreSQL)
 * - Cache (Redis)
 * - Memory usage
 * - External API circuit breakers
 *
 * HTTP Status Codes:
 * - 200: All critical services healthy
 * - 503: One or more critical services down
 */

// Comprehensive health check endpoint
// Returns detailed status of all critical services
router.get('/health', async (req: Request, res: Response) => {
  try {
    const status = await healthChecker.getFullStatus();
    logger.debug('Health check result', {
      status: status.status,
      criticalFailed: status.summary.failedCriticalChecks,
      systemFailed: status.summary.failedSystemChecks,
    });

    res.status(status.httpStatusCode).json(status);
  } catch (error) {
    logger.error('Health check failed', { error });
    res.status(503).json({
      status: 'unhealthy',
      ready: false,
      error: error instanceof Error ? error.message : String(error),
      timestamp: new Date().toISOString(),
      checks: {
        critical: {
          database: { status: 'unknown', error: 'Health check failed' },
          redis: { status: 'unknown', error: 'Health check failed' },
        },
      },
      summary: {
        totalChecks: 2,
        failedCriticalChecks: 2,
        failedSystemChecks: 0,
        allChecksFailed: 2,
      },
      httpStatusCode: 503,
    });
  }
});

/**
 * Liveness probe for Kubernetes/container orchestration
 * Checks if the process is running
 * Returns 200 if alive, 503 if dead
 */
router.get('/live', (req: Request, res: Response) => {
  const alive = healthChecker.isAlive();
  res.status(alive ? 200 : 503).json({
    status: alive ? 'alive' : 'dead',
    timestamp: new Date().toISOString(),
  });
});

/**
 * Readiness probe for Kubernetes/container orchestration
 * Issue #10: Returns 200 only if all critical services (DB, Redis) are up
 * Returns 503 if any critical service is down
 * Allows graceful shutdown/restart
 */
router.get('/ready', async (req: Request, res: Response) => {
  try {
    const ready = await healthChecker.isReady();
    const status = await healthChecker.getFullStatus();

    res.status(ready ? 200 : 503).json({
      ready,
      status: status.status,
      timestamp: new Date().toISOString(),
      checks: {
        database: status.checks.critical.database,
        redis: status.checks.critical.redis,
      },
      reason: ready ? 'All critical services operational' : `Critical services down: DB=${status.checks.critical.database.status}, Redis=${status.checks.critical.redis.status}`,
    });
  } catch (error) {
    logger.error('Readiness check failed', { error });
    res.status(503).json({
      ready: false,
      error: error instanceof Error ? error.message : String(error),
      timestamp: new Date().toISOString(),
    });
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

/**
 * Issue #10: Enhanced health endpoint with monitoring integration
 * Provides detailed diagnostics for operations teams
 */
router.get('/health/detailed', async (req: Request, res: Response) => {
  try {
    const healthStatus = await healthChecker.getFullStatus();
    const enhancedMetrics = metricsService.getEnhancedHealthMetrics();
    const circuitBreakers = getAllCircuitBreakers();

    const response = {
      ...healthStatus,
      externalApiMetrics: enhancedMetrics,
      circuitBreakers,
      monitoring: {
        checks: {
          'Database (Critical)': healthStatus.checks.critical.database.status,
          'Redis (Critical)': healthStatus.checks.critical.redis.status,
          'Memory (System)': healthStatus.checks.system.memory.status,
        },
        lastUpdated: new Date().toISOString(),
      },
      recommendations: generateHealthRecommendations(healthStatus, enhancedMetrics),
    };

    res.status(healthStatus.httpStatusCode).json(response);
  } catch (error) {
    logger.error('Detailed health check failed', { error });
    res.status(503).json({
      status: 'unhealthy',
      ready: false,
      error: error instanceof Error ? error.message : String(error),
      timestamp: new Date().toISOString(),
      httpStatusCode: 503,
    });
  }
});

/**
 * Generate recommendations based on health metrics
 * Issue #10: Actionable diagnostics for operations monitoring
 */
function generateHealthRecommendations(healthStatus: any, enhancedMetrics: any): string[] {
  const recommendations: string[] = [];

  // Critical service checks
  if (healthStatus.checks.critical.database.status === 'error') {
    recommendations.push('[CRITICAL] Database is down. Immediate action required: Check database connection, verify PostgreSQL service is running.');
  } else if (healthStatus.checks.critical.database.latency && healthStatus.checks.critical.database.latency > 500) {
    recommendations.push('[WARNING] Database latency is high (>' + (healthStatus.checks.critical.database.latency) + 'ms). Consider query optimization, indexing, or vertical scaling.');
  }

  if (healthStatus.checks.critical.redis.status === 'error') {
    recommendations.push('[CRITICAL] Redis is down. Immediate action required: Check Redis service status, verify connection settings, restart if needed.');
  }

  // System checks
  if (healthStatus.checks.system.memory.status === 'error') {
    recommendations.push('[CRITICAL] Memory usage is critical. Immediate action: Restart application or implement autoscaling.');
  } else if (healthStatus.checks.system.memory.status === 'warning') {
    recommendations.push('[WARNING] Memory usage is high. Monitor closely and consider scaling or optimization.');
  }

  // External API health
  if (enhancedMetrics && enhancedMetrics.alerts) {
    for (const alert of enhancedMetrics.alerts) {
      recommendations.push('[ALERT] ' + alert);
    }
  }

  // Circuit breaker checks
  for (const [service, metrics] of Object.entries(healthStatus.checks.external?.circuitBreakers || {})) {
    const m = metrics as any;
    if (m.state === 'open') {
      recommendations.push(`[ALERT] Circuit breaker for ${service} is OPEN. Check external service health.`);
    } else if (m.failureRate > 15) {
      recommendations.push(`[WARNING] ${service} failure rate is high (${m.failureRate.toFixed(1)}%). Investigate external API health and consider implementing backoff strategy.`);
    }
  }

  if (recommendations.length === 0) {
    recommendations.push('All systems operational. No immediate action required.');
  }

  return recommendations;
}

/**
 * Issue #10: Monitoring Integration Endpoints
 * Provides metrics in formats suitable for external monitoring systems
 */

// Generic monitoring metrics endpoint
router.get('/monitoring/metrics', async (req: Request, res: Response) => {
  try {
    const metrics = await healthMonitoringService.getMonitoringMetrics();
    res.json(metrics);
  } catch (error) {
    logger.error('Failed to get monitoring metrics', { error });
    res.status(500).json({
      error: error instanceof Error ? error.message : String(error),
      timestamp: new Date().toISOString(),
    });
  }
});

// Datadog integration endpoint
router.get('/monitoring/datadog', async (req: Request, res: Response) => {
  try {
    const metrics = await healthMonitoringService.getMonitoringMetrics();
    const datadogMetrics = healthMonitoringService.getDatadogMetrics(metrics);
    res.json(datadogMetrics);
  } catch (error) {
    logger.error('Failed to get Datadog metrics', { error });
    res.status(500).json({
      error: error instanceof Error ? error.message : String(error),
      timestamp: new Date().toISOString(),
    });
  }
});

// CloudWatch integration endpoint
router.get('/monitoring/cloudwatch', async (req: Request, res: Response) => {
  try {
    const metrics = await healthMonitoringService.getMonitoringMetrics();
    const cwMetrics = healthMonitoringService.getCloudWatchMetrics(metrics);
    res.json({
      MetricData: cwMetrics,
      Timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Failed to get CloudWatch metrics', { error });
    res.status(500).json({
      error: error instanceof Error ? error.message : String(error),
      timestamp: new Date().toISOString(),
    });
  }
});

// Health status summary for monitoring dashboards
router.get('/monitoring/summary', async (req: Request, res: Response) => {
  try {
    const fullStatus = await healthChecker.getFullStatus();
    const metrics = await healthMonitoringService.getMonitoringMetrics();

    const summary = {
      timestamp: new Date().toISOString(),
      overallStatus: fullStatus.status,
      ready: fullStatus.ready,
      statusCode: fullStatus.httpStatusCode,
      criticalServices: {
        database: {
          status: fullStatus.checks.critical.database.status,
          latency: fullStatus.checks.critical.database.latency,
          message: fullStatus.checks.critical.database.message,
        },
        redis: {
          status: fullStatus.checks.critical.redis.status,
          latency: fullStatus.checks.critical.redis.latency,
          message: fullStatus.checks.critical.redis.message,
        },
      },
      alerts: metrics.alerts,
      uptime: fullStatus.uptime,
      failedServices: fullStatus.summary.failedCriticalChecks,
    };

    res.status(fullStatus.httpStatusCode).json(summary);
  } catch (error) {
    logger.error('Failed to get monitoring summary', { error });
    res.status(503).json({
      error: error instanceof Error ? error.message : String(error),
      timestamp: new Date().toISOString(),
    });
  }
});

// Periodic cleanup of old alerts (can be called by a cron job)
router.post('/monitoring/cleanup', (req: Request, res: Response) => {
  const authHeader = req.headers.authorization || req.headers['x-api-key'];
  if (!authHeader || authHeader !== `Bearer ${process.env.ADMIN_API_KEY || ''}`) {
    return res.status(403).json({ error: 'Unauthorized' });
  }

  try {
    const ageMs = parseInt(req.query.ageMs as string) || 3600000; // Default 1 hour
    healthMonitoringService.clearOldAlerts(ageMs);
    res.json({
      message: 'Alerts cleaned up',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Failed to cleanup alerts', { error });
    res.status(500).json({ error: String(error) });
  }
});

export default router;
