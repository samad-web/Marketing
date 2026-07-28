/**
 * External API Metrics Service
 * Task 7: Tracks metrics for each external service:
 * - Request count, success rate, failure rate, retry count
 * - Average latency, timeout count, circuit breaker state
 */

import { logger } from '../lib/logger.js';
import { getAllCircuitBreakers } from '../lib/circuit-breaker.js';

export interface ServiceMetrics {
  name: string;
  requestCount: number;
  successCount: number;
  failureCount: number;
  retryCount: number;
  totalRetries: number;
  timeoutCount: number;
  averageLatencyMs: number;
  lastFailureTime?: Date;
  lastSuccessTime?: Date;
  uptime: number; // percentage
  successRate: number; // percentage
  failureRate: number; // percentage
}

export interface AggregatedMetrics {
  timestamp: string;
  services: Record<string, ServiceMetrics>;
  summary: {
    totalRequests: number;
    totalSuccesses: number;
    totalFailures: number;
    averageSuccessRate: number;
    criticalServices: string[]; // Services with >10% failure rate
  };
}

class MetricsService {
  private metrics: Map<string, {
    requestCount: number;
    successCount: number;
    failureCount: number;
    retryCount: number;
    totalRetries: number;
    timeoutCount: number;
    latencies: number[];
    lastFailureTime?: Date;
    lastSuccessTime?: Date;
  }> = new Map();

  private readonly maxLatencySamples = 1000;

  constructor() {
    this.initializeDefaultServices();
  }

  private initializeDefaultServices(): void {
    const services = ['google-sheets', 'google-drive', 'evolution-api', 'openai', 'database', 'redis'];
    for (const service of services) {
      this.metrics.set(service, {
        requestCount: 0,
        successCount: 0,
        failureCount: 0,
        retryCount: 0,
        totalRetries: 0,
        timeoutCount: 0,
        latencies: [],
      });
    }
  }

  recordRequest(
    service: string,
    success: boolean,
    latencyMs: number,
    retried: boolean = false,
    timedOut: boolean = false,
  ): void {
    let metrics = this.metrics.get(service);
    if (!metrics) {
      metrics = {
        requestCount: 0,
        successCount: 0,
        failureCount: 0,
        retryCount: 0,
        totalRetries: 0,
        timeoutCount: 0,
        latencies: [],
      };
      this.metrics.set(service, metrics);
    }

    metrics.requestCount++;

    if (success) {
      metrics.successCount++;
      metrics.lastSuccessTime = new Date();
    } else {
      metrics.failureCount++;
      metrics.lastFailureTime = new Date();
    }

    if (retried) {
      metrics.retryCount++;
      metrics.totalRetries++;
    }

    if (timedOut) {
      metrics.timeoutCount++;
    }

    // Keep rolling window of latencies
    metrics.latencies.push(latencyMs);
    if (metrics.latencies.length > this.maxLatencySamples) {
      metrics.latencies.shift();
    }

    // Log important events
    if (!success) {
      logger.warn(`${service} request failed`, {
        service,
        requestCount: metrics.requestCount,
        failureCount: metrics.failureCount,
        failureRate: ((metrics.failureCount / metrics.requestCount) * 100).toFixed(2) + '%',
      });
    }
  }

  getServiceMetrics(service: string): ServiceMetrics | null {
    const metrics = this.metrics.get(service);
    if (!metrics) return null;

    const successRate = metrics.requestCount > 0
      ? (metrics.successCount / metrics.requestCount) * 100
      : 0;

    const failureRate = metrics.requestCount > 0
      ? (metrics.failureCount / metrics.requestCount) * 100
      : 0;

    const averageLatency = metrics.latencies.length > 0
      ? metrics.latencies.reduce((a, b) => a + b, 0) / metrics.latencies.length
      : 0;

    return {
      name: service,
      requestCount: metrics.requestCount,
      successCount: metrics.successCount,
      failureCount: metrics.failureCount,
      retryCount: metrics.retryCount,
      totalRetries: metrics.totalRetries,
      timeoutCount: metrics.timeoutCount,
      averageLatencyMs: Math.round(averageLatency * 100) / 100,
      lastFailureTime: metrics.lastFailureTime,
      lastSuccessTime: metrics.lastSuccessTime,
      uptime: successRate,
      successRate,
      failureRate,
    };
  }

  getAllMetrics(): AggregatedMetrics {
    const services: Record<string, ServiceMetrics> = {};
    let totalRequests = 0;
    let totalSuccesses = 0;
    let totalFailures = 0;
    const criticalServices: string[] = [];

    for (const [service, _] of this.metrics) {
      const serviceMetrics = this.getServiceMetrics(service);
      if (serviceMetrics) {
        services[service] = serviceMetrics;
        totalRequests += serviceMetrics.requestCount;
        totalSuccesses += serviceMetrics.successCount;
        totalFailures += serviceMetrics.failureCount;

        if (serviceMetrics.failureRate > 10) {
          criticalServices.push(service);
        }
      }
    }

    const averageSuccessRate = totalRequests > 0
      ? (totalSuccesses / totalRequests) * 100
      : 100;

    return {
      timestamp: new Date().toISOString(),
      services,
      summary: {
        totalRequests,
        totalSuccesses,
        totalFailures,
        averageSuccessRate: Math.round(averageSuccessRate * 100) / 100,
        criticalServices,
      },
    };
  }

  getEnhancedHealthMetrics(): {
    services: ServiceMetrics[];
    circuitBreakers: Record<string, any>;
    alerts: string[];
  } {
    const allMetrics = this.getAllMetrics();
    const circuitBreakers = getAllCircuitBreakers();
    const alerts: string[] = [];

    // Generate alerts for critical conditions
    for (const [service, metrics] of Object.entries(allMetrics.services)) {
      if (metrics.failureRate > 20) {
        alerts.push(`${service} has failure rate > 20%`);
      }
      if (metrics.timeoutCount > 10 && metrics.timeoutCount / metrics.requestCount > 0.05) {
        alerts.push(`${service} timeout rate exceeds 5%`);
      }
    }

    // Check for open circuit breakers
    for (const [name, cb] of Object.entries(circuitBreakers)) {
      if (cb.state === 'OPEN') {
        alerts.push(`${name} circuit breaker is OPEN`);
      }
    }

    return {
      services: Object.values(allMetrics.services),
      circuitBreakers,
      alerts,
    };
  }

  reset(): void {
    this.metrics.clear();
    this.initializeDefaultServices();
    logger.info('Metrics service reset');
  }
}

export const metricsService = new MetricsService();
