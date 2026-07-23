import { logger } from './logger.js';
import { CircuitBreakerOpenError } from './errors.js';

export enum CircuitState {
  CLOSED = 'CLOSED', // Normal operation
  OPEN = 'OPEN', // Failing, reject requests
  HALF_OPEN = 'HALF_OPEN', // Testing if service recovered
}

export interface CircuitBreakerOptions {
  name: string;
  failureThreshold?: number; // Failed requests before opening (default: 5)
  successThreshold?: number; // Successful requests before closing (default: 2)
  timeout?: number; // Time before transitioning from OPEN to HALF_OPEN (ms, default: 60000)
  windowSize?: number; // Rolling window for tracking failures (ms, default: 60000)
}

export interface CircuitBreakerMetrics {
  state: CircuitState;
  failureCount: number;
  successCount: number;
  lastFailureTime?: Date;
  openedAt?: Date;
  totalCalls: number;
  failureRate: number;
}

export class CircuitBreaker {
  private state: CircuitState = CircuitState.CLOSED;
  private failureCount = 0;
  private successCount = 0;
  private lastFailureTime?: Date;
  private openedAt?: Date;
  private totalCalls = 0;
  private failureWindowStart: number = 0;
  private readonly options: Required<CircuitBreakerOptions>;

  constructor(options: CircuitBreakerOptions) {
    this.options = {
      failureThreshold: options.failureThreshold ?? 5,
      successThreshold: options.successThreshold ?? 2,
      timeout: options.timeout ?? 60000,
      windowSize: options.windowSize ?? 60000,
      ...options,
    };

    logger.info(`CircuitBreaker initialized for ${this.options.name}`, {
      failureThreshold: this.options.failureThreshold,
      successThreshold: this.options.successThreshold,
      timeout: this.options.timeout,
    });
  }

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    this.totalCalls++;

    if (this.state === CircuitState.OPEN) {
      if (this.shouldAttemptReset()) {
        this.state = CircuitState.HALF_OPEN;
        this.successCount = 0;
        logger.info(`CircuitBreaker ${this.options.name} transitioning to HALF_OPEN`);
      } else {
        throw new CircuitBreakerOpenError(this.options.name);
      }
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  private onSuccess(): void {
    this.failureCount = 0;
    this.successCount++;

    if (this.state === CircuitState.HALF_OPEN && this.successCount >= this.options.successThreshold) {
      this.close();
    }
  }

  private onFailure(): void {
    this.lastFailureTime = new Date();
    this.failureCount++;

    if (this.state === CircuitState.CLOSED && this.failureCount >= this.options.failureThreshold) {
      this.open();
    } else if (this.state === CircuitState.HALF_OPEN) {
      this.open();
    }
  }

  private open(): void {
    this.state = CircuitState.OPEN;
    this.openedAt = new Date();
    logger.warn(`CircuitBreaker ${this.options.name} opened`, {
      failureCount: this.failureCount,
      failureThreshold: this.options.failureThreshold,
    });
  }

  private close(): void {
    this.state = CircuitState.CLOSED;
    this.failureCount = 0;
    this.successCount = 0;
    this.openedAt = undefined;
    logger.info(`CircuitBreaker ${this.options.name} closed`);
  }

  private shouldAttemptReset(): boolean {
    if (!this.openedAt) return false;
    const elapsed = Date.now() - this.openedAt.getTime();
    return elapsed >= this.options.timeout;
  }

  getMetrics(): CircuitBreakerMetrics {
    return {
      state: this.state,
      failureCount: this.failureCount,
      successCount: this.successCount,
      lastFailureTime: this.lastFailureTime,
      openedAt: this.openedAt,
      totalCalls: this.totalCalls,
      failureRate: this.totalCalls > 0 ? this.failureCount / this.totalCalls : 0,
    };
  }

  reset(): void {
    this.state = CircuitState.CLOSED;
    this.failureCount = 0;
    this.successCount = 0;
    this.lastFailureTime = undefined;
    this.openedAt = undefined;
    logger.info(`CircuitBreaker ${this.options.name} reset`);
  }
}

// Global circuit breaker pool
const circuitBreakers = new Map<string, CircuitBreaker>();

export function getOrCreateCircuitBreaker(options: CircuitBreakerOptions): CircuitBreaker {
  if (!circuitBreakers.has(options.name)) {
    circuitBreakers.set(options.name, new CircuitBreaker(options));
  }
  return circuitBreakers.get(options.name)!;
}

export function getCircuitBreaker(name: string): CircuitBreaker | undefined {
  return circuitBreakers.get(name);
}

export function getAllCircuitBreakers(): Record<string, CircuitBreakerMetrics> {
  const metrics: Record<string, CircuitBreakerMetrics> = {};
  for (const [name, breaker] of circuitBreakers) {
    metrics[name] = breaker.getMetrics();
  }
  return metrics;
}

export function resetAllCircuitBreakers(): void {
  for (const breaker of circuitBreakers.values()) {
    breaker.reset();
  }
  logger.info('All circuit breakers reset');
}
