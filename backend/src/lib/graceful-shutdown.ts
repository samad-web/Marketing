import type { Server } from 'http';
import type { Redis } from 'ioredis';
import { logger } from './logger.js';

/**
 * Configuration for graceful shutdown behavior
 */
export interface GracefulShutdownConfig {
  requestDrainTimeoutMs?: number; // Time to wait for in-flight requests (default: 30s)
  queueDrainTimeoutMs?: number; // Time to wait for queues to drain (default: 30s)
  forcefulShutdownTimeoutMs?: number; // Time before forcing shutdown (default: 60s)
  maxConcurrentRequests?: number; // Track active request count
}

/**
 * Tracks in-flight HTTP requests to gracefully wait for completion
 */
export class RequestTracker {
  private activeRequests = new Set<ReturnType<typeof setTimeout>>();
  private requestCount = 0;

  /**
   * Wraps request handling to track in-flight requests
   */
  middleware() {
    return (req: any, res: any, next: any) => {
      const requestId = ++this.requestCount;
      const timeout = setTimeout(() => {
        logger.warn('Request timeout during shutdown', { requestId });
        res.status(503).json({ error: 'Server shutting down' });
      }, 35000); // Slightly longer than our shutdown window

      this.activeRequests.add(timeout);

      const cleanup = () => {
        this.activeRequests.delete(timeout);
        clearTimeout(timeout);
      };

      res.on('finish', cleanup);
      res.on('close', cleanup);

      next();
    };
  }

  /**
   * Get current count of active requests
   */
  getActiveCount(): number {
    return this.activeRequests.size;
  }

  /**
   * Wait for all active requests to complete
   */
  async waitForCompletion(timeoutMs: number): Promise<void> {
    const startTime = Date.now();
    while (this.activeRequests.size > 0) {
      if (Date.now() - startTime > timeoutMs) {
        logger.warn('Request drain timeout exceeded', {
          activeRequests: this.activeRequests.size,
          timeoutMs,
        });
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    logger.info('All in-flight requests completed');
  }

  /**
   * Clean up remaining timeouts
   */
  cleanup(): void {
    for (const timeout of this.activeRequests) {
      clearTimeout(timeout);
    }
    this.activeRequests.clear();
  }
}

/**
 * Manages graceful shutdown of Express server, queues, workers, and database
 */
export class GracefulShutdownManager {
  private isShuttingDown = false;
  private shutdownStartTime = 0;
  private requestTracker: RequestTracker;
  private config: Required<GracefulShutdownConfig>;

  constructor(config: GracefulShutdownConfig = {}) {
    this.requestTracker = new RequestTracker();
    this.config = {
      requestDrainTimeoutMs: config.requestDrainTimeoutMs ?? 30000,
      queueDrainTimeoutMs: config.queueDrainTimeoutMs ?? 30000,
      forcefulShutdownTimeoutMs: config.forcefulShutdownTimeoutMs ?? 60000,
      maxConcurrentRequests: config.maxConcurrentRequests ?? 1000,
    };
  }

  /**
   * Get request tracking middleware
   */
  getRequestTracker() {
    return this.requestTracker;
  }

  /**
   * Register signal handlers (SIGTERM, SIGINT, SIGHUP)
   */
  registerSignalHandlers(
    server: Server,
    shutdownFn: () => Promise<void>,
  ): void {
    const signals = ['SIGTERM', 'SIGINT', 'SIGHUP'];

    signals.forEach((signal) => {
      process.on(signal, () => {
        logger.info(`${signal} received — starting graceful shutdown`);
        this.shutdown(server, shutdownFn).catch((err) => {
          logger.error('Unhandled error during shutdown', {
            error: err instanceof Error ? err.message : String(err),
          });
          process.exit(1);
        });
      });
    });
  }

  /**
   * Initiate graceful shutdown sequence
   */
  private async shutdown(
    server: Server,
    shutdownFn: () => Promise<void>,
  ): Promise<void> {
    if (this.isShuttingDown) {
      logger.warn('Shutdown already in progress, ignoring signal');
      return;
    }

    this.isShuttingDown = true;
    this.shutdownStartTime = Date.now();

    // Set up forceful shutdown timeout
    const forcefulTimeout = setTimeout(() => {
      logger.error('Graceful shutdown timeout exceeded, forcing exit', {
        elapsedMs: Date.now() - this.shutdownStartTime,
        activeRequests: this.requestTracker.getActiveCount(),
      });
      process.exit(1);
    }, this.config.forcefulShutdownTimeoutMs);

    try {
      logger.info('Phase 1: Stopping server from accepting new connections');
      await this.stopServerConnections(server);

      logger.info('Phase 2: Draining in-flight requests', {
        timeoutMs: this.config.requestDrainTimeoutMs,
      });
      await this.requestTracker.waitForCompletion(this.config.requestDrainTimeoutMs);

      logger.info('Phase 3: Performing application shutdown');
      await shutdownFn();

      clearTimeout(forcefulTimeout);
      logger.info('Graceful shutdown completed', {
        elapsedMs: Date.now() - this.shutdownStartTime,
      });
      process.exit(0);
    } catch (err) {
      logger.error('Error during graceful shutdown', {
        error: err instanceof Error ? err.message : String(err),
        elapsedMs: Date.now() - this.shutdownStartTime,
      });
      clearTimeout(forcefulTimeout);
      process.exit(1);
    }
  }

  /**
   * Stop server from accepting new connections
   */
  private async stopServerConnections(server: Server): Promise<void> {
    return new Promise((resolve, reject) => {
      server.close((err) => {
        if (err) {
          logger.error('Error closing server', { error: err.message });
          reject(err);
        } else {
          logger.info('Server closed to new connections');
          resolve();
        }
      });

      // Force close after timeout
      setTimeout(() => {
        logger.warn('Server close timeout, forcing connections closed');
        resolve();
      }, 5000);
    });
  }
}

/**
 * Shutdown helper functions for resources
 */
export async function drainQueues(
  closeFn: () => Promise<void>,
  timeoutMs: number = 30000,
): Promise<void> {
  logger.info('Draining queues', { timeoutMs });
  const startTime = Date.now();

  try {
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(
        () => reject(new Error('Queue drain timeout')),
        timeoutMs,
      ),
    );

    await Promise.race([closeFn(), timeoutPromise]);
    logger.info('Queues drained successfully', {
      elapsedMs: Date.now() - startTime,
    });
  } catch (err) {
    logger.warn('Queue drain incomplete, forcing close', {
      error: err instanceof Error ? err.message : String(err),
      elapsedMs: Date.now() - startTime,
    });
  }
}

/**
 * Close Redis connection gracefully
 */
export async function closeRedisConnection(
  redis: Redis,
  timeoutMs: number = 5000,
): Promise<void> {
  logger.info('Closing Redis connection');
  const startTime = Date.now();

  try {
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(
        () => reject(new Error('Redis close timeout')),
        timeoutMs,
      ),
    );

    await Promise.race([redis.quit(), timeoutPromise]);
    logger.info('Redis connection closed', {
      elapsedMs: Date.now() - startTime,
    });
  } catch (err) {
    logger.warn('Redis close timeout, forcing disconnect', {
      error: err instanceof Error ? err.message : String(err),
    });
    await redis.disconnect();
  }
}

/**
 * Close database connection gracefully
 */
export async function closeDatabaseConnection(
  disconnectFn: () => Promise<void>,
  timeoutMs: number = 10000,
): Promise<void> {
  logger.info('Closing database connection');
  const startTime = Date.now();

  try {
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(
        () => reject(new Error('Database disconnect timeout')),
        timeoutMs,
      ),
    );

    await Promise.race([disconnectFn(), timeoutPromise]);
    logger.info('Database connection closed', {
      elapsedMs: Date.now() - startTime,
    });
  } catch (err) {
    logger.warn('Database disconnect timeout', {
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

/**
 * Stop workers gracefully
 */
export async function stopWorkersGracefully(
  stopFn: () => Promise<void>,
  timeoutMs: number = 30000,
): Promise<void> {
  logger.info('Stopping workers', { timeoutMs });
  const startTime = Date.now();

  try {
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(
        () => reject(new Error('Worker stop timeout')),
        timeoutMs,
      ),
    );

    await Promise.race([stopFn(), timeoutPromise]);
    logger.info('Workers stopped', {
      elapsedMs: Date.now() - startTime,
    });
  } catch (err) {
    logger.warn('Worker stop incomplete', {
      error: err instanceof Error ? err.message : String(err),
      elapsedMs: Date.now() - startTime,
    });
  }
}

/**
 * Stop cron jobs gracefully
 */
export async function stopCronJobs(
  stopFn: () => Promise<void>,
  timeoutMs: number = 5000,
): Promise<void> {
  logger.info('Stopping cron jobs');
  const startTime = Date.now();

  try {
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(
        () => reject(new Error('Cron stop timeout')),
        timeoutMs,
      ),
    );

    await Promise.race([stopFn(), timeoutPromise]);
    logger.info('Cron jobs stopped', {
      elapsedMs: Date.now() - startTime,
    });
  } catch (err) {
    logger.warn('Cron stop incomplete', {
      error: err instanceof Error ? err.message : String(err),
    });
  }
}
