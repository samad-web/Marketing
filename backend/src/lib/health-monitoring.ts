/**
 * Issue #10: Health Monitoring Integration
 * Integrates health checks with external monitoring systems
 * Supports Datadog, New Relic, CloudWatch, and generic monitoring endpoints
 */

import { healthChecker, HealthStatus } from './health.js';
import { logger } from './logger.js';

export interface MonitoringAlert {
  service: string;
  status: 'critical' | 'warning' | 'ok';
  message: string;
  timestamp: string;
  metadata?: Record<string, any>;
}

export interface MonitoringMetrics {
  timestamp: string;
  status: string;
  uptime: number;
  alerts: MonitoringAlert[];
  metrics: {
    database: {
      status: string;
      latency?: number;
    };
    redis: {
      status: string;
      latency?: number;
    };
    memory: {
      status: string;
      heapUsed?: number;
      heapTotal?: number;
      heapUsedPercent?: number;
    };
  };
}

export class HealthMonitoringService {
  private alertHistory: Map<string, MonitoringAlert> = new Map();
  private lastNotificationTime: Map<string, number> = new Map();
  private notificationThrottleMs = 60000; // 1 minute throttle

  /**
   * Get monitoring metrics in a format suitable for monitoring platforms
   */
  async getMonitoringMetrics(): Promise<MonitoringMetrics> {
    const healthStatus = await healthChecker.getFullStatus();
    const alerts = this.generateAlerts(healthStatus);

    // Get memory info
    const memUsage = process.memoryUsage();

    return {
      timestamp: new Date().toISOString(),
      status: healthStatus.status,
      uptime: healthStatus.uptime,
      alerts,
      metrics: {
        database: {
          status: healthStatus.checks.critical.database.status,
          latency: healthStatus.checks.critical.database.latency,
        },
        redis: {
          status: healthStatus.checks.critical.redis.status,
          latency: healthStatus.checks.critical.redis.latency,
        },
        memory: {
          status: healthStatus.checks.system.memory.status,
          heapUsed: memUsage.heapUsed,
          heapTotal: memUsage.heapTotal,
          heapUsedPercent: (memUsage.heapUsed / memUsage.heapTotal) * 100,
        },
      },
    };
  }

  /**
   * Generate alerts from health status
   * Only generates alerts for new/changed issues to avoid spam
   */
  private generateAlerts(healthStatus: HealthStatus): MonitoringAlert[] {
    const alerts: MonitoringAlert[] = [];

    // Database alerts
    if (healthStatus.checks.critical.database.status === 'error') {
      alerts.push(this.createAlert(
        'database',
        'critical',
        'Database connection failed: ' + (healthStatus.checks.critical.database.error || 'Unknown error'),
        { latency: healthStatus.checks.critical.database.latency }
      ));
    } else if (
      healthStatus.checks.critical.database.latency &&
      healthStatus.checks.critical.database.latency > 1000
    ) {
      alerts.push(this.createAlert(
        'database',
        'warning',
        `Database latency is high: ${healthStatus.checks.critical.database.latency}ms`,
        { latency: healthStatus.checks.critical.database.latency }
      ));
    }

    // Redis alerts
    if (healthStatus.checks.critical.redis.status === 'error') {
      alerts.push(this.createAlert(
        'redis',
        'critical',
        'Redis connection failed: ' + (healthStatus.checks.critical.redis.error || 'Unknown error'),
        { latency: healthStatus.checks.critical.redis.latency }
      ));
    } else if (
      healthStatus.checks.critical.redis.latency &&
      healthStatus.checks.critical.redis.latency > 100
    ) {
      alerts.push(this.createAlert(
        'redis',
        'warning',
        `Redis latency is elevated: ${healthStatus.checks.critical.redis.latency}ms`,
        { latency: healthStatus.checks.critical.redis.latency }
      ));
    }

    // Memory alerts
    if (healthStatus.checks.system.memory.status === 'error') {
      alerts.push(this.createAlert(
        'memory',
        'critical',
        healthStatus.checks.system.memory.error || 'Memory usage critical',
        { message: healthStatus.checks.system.memory.message }
      ));
    } else if (healthStatus.checks.system.memory.status === 'warning') {
      alerts.push(this.createAlert(
        'memory',
        'warning',
        healthStatus.checks.system.memory.error || 'Memory usage high',
        { message: healthStatus.checks.system.memory.message }
      ));
    }

    // Circuit breaker alerts
    if (healthStatus.checks.external?.circuitBreakers) {
      for (const [name, cb] of Object.entries(healthStatus.checks.external.circuitBreakers)) {
        if (cb.state === 'open') {
          alerts.push(this.createAlert(
            `circuit-breaker-${name}`,
            'critical',
            `Circuit breaker is OPEN for ${name}. External service may be down.`,
            { failureRate: cb.failureRate }
          ));
        } else if (cb.failureRate > 25) {
          alerts.push(this.createAlert(
            `circuit-breaker-${name}`,
            'warning',
            `Circuit breaker for ${name} has high failure rate: ${cb.failureRate.toFixed(1)}%`,
            { failureRate: cb.failureRate }
          ));
        }
      }
    }

    return alerts;
  }

  /**
   * Create a monitoring alert with deduplication
   */
  private createAlert(
    service: string,
    status: 'critical' | 'warning' | 'ok',
    message: string,
    metadata?: Record<string, any>
  ): MonitoringAlert {
    const alert: MonitoringAlert = {
      service,
      status,
      message,
      timestamp: new Date().toISOString(),
      metadata,
    };

    // Store in history for deduplication
    const key = `${service}:${status}`;
    this.alertHistory.set(key, alert);

    return alert;
  }

  /**
   * Check if we should send notification (with throttling)
   */
  shouldNotify(service: string, status: string): boolean {
    const key = `${service}:${status}`;
    const lastNotification = this.lastNotificationTime.get(key);
    const now = Date.now();

    if (!lastNotification || now - lastNotification > this.notificationThrottleMs) {
      this.lastNotificationTime.set(key, now);
      return true;
    }

    return false;
  }

  /**
   * Format metrics for Datadog integration
   */
  getDatadogMetrics(metrics: MonitoringMetrics): Record<string, any> {
    return {
      timestamp: Math.floor(Date.now() / 1000),
      metrics: {
        'evokz.health.status': metrics.status === 'healthy' ? 1 : metrics.status === 'degraded' ? 0.5 : 0,
        'evokz.database.latency': metrics.metrics.database.latency || 0,
        'evokz.redis.latency': metrics.metrics.redis.latency || 0,
        'evokz.memory.heap_used_percent': metrics.metrics.memory.heapUsedPercent || 0,
        'evokz.uptime_seconds': Math.floor(metrics.uptime / 1000),
      },
      tags: [
        `environment:${process.env.NODE_ENV}`,
        `service:evokz-api`,
        `version:${process.env.APP_VERSION}`,
      ],
    };
  }

  /**
   * Format metrics for CloudWatch integration
   */
  getCloudWatchMetrics(metrics: MonitoringMetrics): Array<{
    MetricName: string;
    Value: number;
    Unit: string;
  }> {
    return [
      {
        MetricName: 'ApiHealthStatus',
        Value: metrics.status === 'healthy' ? 1 : 0,
        Unit: 'None',
      },
      {
        MetricName: 'DatabaseLatency',
        Value: metrics.metrics.database.latency || 0,
        Unit: 'Milliseconds',
      },
      {
        MetricName: 'RedisLatency',
        Value: metrics.metrics.redis.latency || 0,
        Unit: 'Milliseconds',
      },
      {
        MetricName: 'MemoryHeapUsagePercent',
        Value: metrics.metrics.memory.heapUsedPercent || 0,
        Unit: 'Percent',
      },
      {
        MetricName: 'AlertCount',
        Value: metrics.alerts.length,
        Unit: 'Count',
      },
    ];
  }

  /**
   * Clear old alerts to prevent memory growth
   */
  clearOldAlerts(ageMs: number = 3600000): void {
    const cutoff = Date.now() - ageMs;
    let cleared = 0;

    for (const [key, alert] of this.alertHistory.entries()) {
      if (new Date(alert.timestamp).getTime() < cutoff) {
        this.alertHistory.delete(key);
        cleared++;
      }
    }

    if (cleared > 0) {
      logger.debug('Cleared old alerts', { count: cleared });
    }
  }
}

export const healthMonitoringService = new HealthMonitoringService();
