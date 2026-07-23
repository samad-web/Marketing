import { Request, Response, NextFunction } from 'express';
import { logger } from './logger.js';

export interface RequestMetrics {
  method: string;
  path: string;
  statusCode: number;
  durationMs: number;
  timestamp: string;
  clientId?: string;
  userId?: string;
}

export interface MetricsAggregates {
  totalRequests: number;
  totalErrors: number;
  avgResponseTime: number;
  p95ResponseTime: number;
  p99ResponseTime: number;
  errorRate: number;
  requestsPerSecond: number;
}

export class MetricsCollector {
  private requests: RequestMetrics[] = [];
  private readonly maxSize = 10000;
  private startTime = Date.now();

  recordRequest(metrics: RequestMetrics): void {
    // Keep a rolling window of metrics
    if (this.requests.length >= this.maxSize) {
      this.requests = this.requests.slice(-this.maxSize / 2);
    }
    this.requests.push(metrics);
  }

  middleware() {
    return (req: Request, res: Response, next: NextFunction) => {
      const startTime = Date.now();

      const originalSend = res.send;
      res.send = function (data) {
        const durationMs = Date.now() - startTime;
        const metrics: RequestMetrics = {
          method: req.method,
          path: req.path,
          statusCode: res.statusCode,
          durationMs,
          timestamp: new Date().toISOString(),
          clientId: (req as any).clientId,
          userId: (req as any).user?.id,
        };

        metricsCollector.recordRequest(metrics);

        // Log slow requests
        if (durationMs > 5000) {
          logger.warn('Slow request detected', {
            method: req.method,
            path: req.path,
            durationMs,
            statusCode: res.statusCode,
          });
        }

        return originalSend.call(this, data);
      };

      next();
    };
  }

  getAggregates(): MetricsAggregates {
    if (this.requests.length === 0) {
      return {
        totalRequests: 0,
        totalErrors: 0,
        avgResponseTime: 0,
        p95ResponseTime: 0,
        p99ResponseTime: 0,
        errorRate: 0,
        requestsPerSecond: 0,
      };
    }

    const errorCount = this.requests.filter(r => r.statusCode >= 400).length;
    const responseTimes = this.requests.map(r => r.durationMs).sort((a, b) => a - b);
    const uptime = Date.now() - this.startTime;

    return {
      totalRequests: this.requests.length,
      totalErrors: errorCount,
      avgResponseTime: responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length,
      p95ResponseTime: responseTimes[Math.floor(responseTimes.length * 0.95)],
      p99ResponseTime: responseTimes[Math.floor(responseTimes.length * 0.99)],
      errorRate: errorCount / this.requests.length,
      requestsPerSecond: (this.requests.length * 1000) / uptime,
    };
  }

  getRecentRequests(limit: number = 100): RequestMetrics[] {
    return this.requests.slice(-limit);
  }

  getMetricsByPath(): Record<string, { count: number; avgTime: number; errorRate: number }> {
    const byPath: Record<string, RequestMetrics[]> = {};

    for (const req of this.requests) {
      if (!byPath[req.path]) {
        byPath[req.path] = [];
      }
      byPath[req.path].push(req);
    }

    const result: Record<string, { count: number; avgTime: number; errorRate: number }> = {};
    for (const [path, reqs] of Object.entries(byPath)) {
      const errors = reqs.filter(r => r.statusCode >= 400).length;
      result[path] = {
        count: reqs.length,
        avgTime: reqs.reduce((a, b) => a + b.durationMs, 0) / reqs.length,
        errorRate: errors / reqs.length,
      };
    }

    return result;
  }

  reset(): void {
    this.requests = [];
    this.startTime = Date.now();
  }
}

export const metricsCollector = new MetricsCollector();
