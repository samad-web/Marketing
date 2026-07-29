import { prisma } from './prisma.js';
import { redis } from './redis.js';
import { logger } from './logger.js';
import { getAllCircuitBreakers } from './circuit-breaker.js';

/**
 * Issue #10 Fix: Enhanced Health Check System
 * - Monitors all critical services (Database, Redis, Memory, External APIs)
 * - Returns proper HTTP status codes (200 for healthy, 503 for unhealthy)
 * - Differentiates between critical and non-critical service failures
 * - Provides actionable monitoring data for infrastructure
 */

export interface HealthStatus {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  uptime: number;
  checks: {
    critical: {
      database: CheckStatus;
      redis: CheckStatus;
    };
    system: {
      memory: CheckStatus;
      cpu?: CheckStatus;
    };
    external?: {
      circuitBreakers: Record<string, { state: string; failureRate: number }>;
    };
  };
  summary: {
    totalChecks: number;
    failedCriticalChecks: number;
    failedSystemChecks: number;
    allChecksFailed: number;
  };
  httpStatusCode: number;
  ready: boolean;
}

export interface CheckStatus {
  status: 'ok' | 'error' | 'warning';
  latency?: number;
  error?: string;
  message?: string;
  critical?: boolean;
}

/**
 * HealthChecker class with comprehensive service monitoring
 * Issue #10: All critical services must be checked, not just API process
 */
export class HealthChecker {
  private startTime = Date.now();
  private lastDatabaseCheck: { success: boolean; timestamp: number } = { success: false, timestamp: 0 };
  private lastRedisCheck: { success: boolean; timestamp: number } = { success: false, timestamp: 0 };

  /**
   * Critical service: Database must be up for application to function
   */
  async checkDatabase(): Promise<CheckStatus> {
    const start = Date.now();
    try {
      const timeout = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Database check timeout (5s)')), 5000)
      );

      await Promise.race([prisma.$queryRaw`SELECT 1`, timeout]);

      this.lastDatabaseCheck = { success: true, timestamp: Date.now() };
      return {
        status: 'ok',
        latency: Date.now() - start,
        message: 'Database connection healthy',
        critical: true,
      };
    } catch (error) {
      this.lastDatabaseCheck = { success: false, timestamp: Date.now() };
      logger.error('Database health check failed', { error, latency: Date.now() - start });
      return {
        status: 'error',
        error: error instanceof Error ? error.message : String(error),
        latency: Date.now() - start,
        critical: true,
      };
    }
  }

  /**
   * Critical service: Redis must be up for caching and job queue
   */
  async checkRedis(): Promise<CheckStatus> {
    const start = Date.now();
    try {
      const timeout = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Redis check timeout (5s)')), 5000)
      );

      await Promise.race([redis.ping(), timeout]);

      this.lastRedisCheck = { success: true, timestamp: Date.now() };
      return {
        status: 'ok',
        latency: Date.now() - start,
        message: 'Redis connection healthy',
        critical: true,
      };
    } catch (error) {
      this.lastRedisCheck = { success: false, timestamp: Date.now() };
      logger.error('Redis health check failed', { error, latency: Date.now() - start });
      return {
        status: 'error',
        error: error instanceof Error ? error.message : String(error),
        latency: Date.now() - start,
        critical: true,
      };
    }
  }

  /**
   * System check: Memory usage - warns at 85%, critical at 95%
   */
  checkMemory(): CheckStatus {
    const usage = process.memoryUsage();
    const heapUsedPercent = (usage.heapUsed / usage.heapTotal) * 100;
    const externalPercent = (usage.external / 1024 / 1024 / 1024) * 100;

    if (heapUsedPercent > 95) {
      logger.error('Memory usage critical', { heapUsedPercent: heapUsedPercent.toFixed(2) });
      return {
        status: 'error',
        error: `Heap usage critical: ${heapUsedPercent.toFixed(2)}%`,
        message: `Heap: ${(usage.heapUsed / 1024 / 1024).toFixed(0)}MB / ${(usage.heapTotal / 1024 / 1024).toFixed(0)}MB, RSS: ${(usage.rss / 1024 / 1024).toFixed(0)}MB`,
      };
    }

    if (heapUsedPercent > 85) {
      logger.warn('Memory usage elevated', { heapUsedPercent: heapUsedPercent.toFixed(2) });
      return {
        status: 'warning',
        error: `Heap usage high: ${heapUsedPercent.toFixed(2)}%`,
        message: `Heap: ${(usage.heapUsed / 1024 / 1024).toFixed(0)}MB / ${(usage.heapTotal / 1024 / 1024).toFixed(0)}MB, RSS: ${(usage.rss / 1024 / 1024).toFixed(0)}MB`,
      };
    }

    return {
      status: 'ok',
      message: `Heap: ${(usage.heapUsed / 1024 / 1024).toFixed(0)}MB / ${(usage.heapTotal / 1024 / 1024).toFixed(0)}MB, RSS: ${(usage.rss / 1024 / 1024).toFixed(0)}MB`,
    };
  }

  /**
   * Get circuit breaker status for external API monitoring
   */
  private getCircuitBreakerStatus(): Record<string, { state: string; failureRate: number }> {
    const breakers = getAllCircuitBreakers();
    const status: Record<string, { state: string; failureRate: number }> = {};

    for (const [name, metrics] of Object.entries(breakers)) {
      status[name] = {
        state: metrics.state,
        failureRate: metrics.failureRate,
      };
    }

    return status;
  }

  /**
   * Get full health status with proper status code determination
   * Issue #10: Returns 503 if any critical service is down
   */
  async getFullStatus(): Promise<HealthStatus> {
    const criticalChecks = {
      database: await this.checkDatabase(),
      redis: await this.checkRedis(),
    };

    const systemChecks = {
      memory: this.checkMemory(),
    };

    const externalChecks = {
      circuitBreakers: this.getCircuitBreakerStatus(),
    };

    // Count failures
    const failedCriticalChecks = Object.values(criticalChecks).filter(c => c.status === 'error').length;
    const failedSystemChecks = Object.values(systemChecks).filter(c => c.status === 'error').length;
    const totalFailed = failedCriticalChecks + failedSystemChecks;

    // Determine overall status
    let status: 'healthy' | 'degraded' | 'unhealthy';
    if (failedCriticalChecks > 0) {
      // Any critical service down = unhealthy
      status = 'unhealthy';
    } else if (failedSystemChecks > 0) {
      // Non-critical service issue = degraded
      status = 'degraded';
    } else {
      status = 'healthy';
    }

    // Determine HTTP status code
    // Issue #10: Return 503 if any critical service is down
    const httpStatusCode = status === 'healthy' ? 200 : (status === 'degraded' ? 200 : 503);
    const ready = status === 'healthy' || status === 'degraded';

    return {
      status,
      timestamp: new Date().toISOString(),
      uptime: Date.now() - this.startTime,
      checks: {
        critical: criticalChecks,
        system: systemChecks,
        external: externalChecks,
      },
      summary: {
        totalChecks: Object.keys(criticalChecks).length + Object.keys(systemChecks).length,
        failedCriticalChecks,
        failedSystemChecks,
        allChecksFailed: totalFailed,
      },
      httpStatusCode,
      ready,
    };
  }

  /**
   * Lightweight check for liveness probes
   * Only checks if the process is running
   */
  isAlive(): boolean {
    return true;
  }

  /**
   * Readiness check - system is ready to accept traffic
   * Issue #10: Only return true if all critical services are up
   */
  async isReady(): Promise<boolean> {
    const status = await this.getFullStatus();
    return status.status !== 'unhealthy';
  }

  /**
   * Get last known state for circuit breaker decisions
   */
  getLastKnownState(): {
    databaseOk: boolean;
    redisOk: boolean;
  } {
    return {
      databaseOk: this.lastDatabaseCheck.success,
      redisOk: this.lastRedisCheck.success,
    };
  }
}

export const healthChecker = new HealthChecker();
