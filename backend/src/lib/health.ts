import { prisma } from './prisma.js';
import { redis } from './redis.js';
import { logger } from './logger.js';
import { getAllCircuitBreakers } from './circuit-breaker.js';

export interface HealthStatus {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  uptime: number;
  checks: {
    database: CheckStatus;
    redis: CheckStatus;
    memory: CheckStatus;
    circuitBreakers: Record<string, { state: string; failureRate: number }>;
  };
  summary: {
    totalChecks: number;
    failedChecks: number;
  };
}

export interface CheckStatus {
  status: 'ok' | 'error';
  latency?: number;
  error?: string;
}

export class HealthChecker {
  private startTime = Date.now();

  async checkDatabase(): Promise<CheckStatus> {
    const start = Date.now();
    try {
      await prisma.$queryRaw`SELECT 1`;
      return {
        status: 'ok',
        latency: Date.now() - start,
      };
    } catch (error) {
      logger.error('Database health check failed', { error });
      return {
        status: 'error',
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  async checkRedis(): Promise<CheckStatus> {
    const start = Date.now();
    try {
      await redis.ping();
      return {
        status: 'ok',
        latency: Date.now() - start,
      };
    } catch (error) {
      logger.error('Redis health check failed', { error });
      return {
        status: 'error',
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  checkMemory(): CheckStatus {
    const usage = process.memoryUsage();
    const heapUsedPercent = (usage.heapUsed / usage.heapTotal) * 100;

    if (heapUsedPercent > 95) {
      return {
        status: 'error',
        error: `Heap usage critical: ${heapUsedPercent.toFixed(2)}%`,
      };
    }

    if (heapUsedPercent > 85) {
      logger.warn('Memory usage elevated', { heapUsedPercent: heapUsedPercent.toFixed(2) });
    }

    return {
      status: 'ok',
    };
  }

  async getFullStatus(): Promise<HealthStatus> {
    const checks = {
      database: await this.checkDatabase(),
      redis: await this.checkRedis(),
      memory: this.checkMemory(),
      circuitBreakers: this.getCircuitBreakerStatus(),
    };

    const checkValues = Object.values(checks).filter(c => typeof c === 'object' && 'status' in c);
    const unhealthyChecks = checkValues.filter(c => c.status === 'error');
    const status = unhealthyChecks.length === 0 ? 'healthy' : unhealthyChecks.length > 1 ? 'unhealthy' : 'degraded';

    return {
      status,
      timestamp: new Date().toISOString(),
      uptime: Date.now() - this.startTime,
      checks,
      summary: {
        totalChecks: checkValues.length,
        failedChecks: unhealthyChecks.length,
      },
    };
  }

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
}

export const healthChecker = new HealthChecker();
