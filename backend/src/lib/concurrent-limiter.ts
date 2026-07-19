import { logger } from './logger.js';

/**
 * In-memory concurrent request limiter using semaphores.
 * Queues requests instead of rejecting them.
 * Useful for protecting external APIs with limited concurrency.
 */
class ConcurrentLimiter {
  private semaphores: Map<string, number> = new Map();
  private limits: Map<string, number> = new Map();
  private queues: Map<string, Array<() => void>> = new Map();

  /**
   * Create or update a limiter for a resource.
   * @param resource - Resource name (e.g., 'openai', 'google-sheets')
   * @param concurrency - Max concurrent requests
   */
  setLimit(resource: string, concurrency: number) {
    this.limits.set(resource, concurrency);
    if (!this.semaphores.has(resource)) {
      this.semaphores.set(resource, concurrency);
      this.queues.set(resource, []);
    }
    logger.info('Concurrent limit set', { resource, concurrency });
  }

  /**
   * Acquire a permit for a resource. Waits if at capacity.
   * Returns a release function to be called when done.
   */
  async acquire(resource: string): Promise<() => void> {
    const limit = this.limits.get(resource);
    if (!limit) {
      throw new Error(`No concurrency limit configured for "${resource}"`);
    }

    let permits = this.semaphores.get(resource) ?? limit;

    if (permits > 0) {
      // Permit available: acquire immediately
      permits--;
      this.semaphores.set(resource, permits);
      logger.debug('Permit acquired', { resource, remaining: permits });

      // Return release function
      return () => this.release(resource);
    }

    // No permit available: queue this request
    return new Promise((resolve) => {
      const queue = this.queues.get(resource) ?? [];
      queue.push(() => {
        logger.debug('Queued request acquired permit', { resource });
        resolve(() => this.release(resource));
      });
      this.queues.set(resource, queue);
      logger.info('Request queued (at capacity)', { resource, queueLength: queue.length });
    });
  }

  /**
   * Release a permit back to the semaphore.
   * Allows next queued request to proceed.
   */
  private release(resource: string) {
    const queue = this.queues.get(resource) ?? [];
    if (queue.length > 0) {
      // Process next queued request
      const nextRequest = queue.shift();
      if (nextRequest) {
        setImmediate(nextRequest);
      }
    } else {
      // No queue: increment available permits
      let permits = this.semaphores.get(resource) ?? 0;
      const limit = this.limits.get(resource) ?? 0;
      if (permits < limit) {
        permits++;
        this.semaphores.set(resource, permits);
        logger.debug('Permit released', { resource, available: permits });
      }
    }
  }

  /**
   * Execute a function while holding a permit for a resource.
   * Automatically acquires and releases the permit.
   */
  async run<T>(resource: string, fn: () => Promise<T>): Promise<T> {
    const release = await this.acquire(resource);
    try {
      return await fn();
    } finally {
      release();
    }
  }

  /**
   * Get current status of all limiters.
   */
  status(): Record<string, { limit: number; available: number; queued: number }> {
    const result: Record<string, any> = {};
    for (const [resource, limit] of this.limits) {
      const available = this.semaphores.get(resource) ?? limit;
      const queued = (this.queues.get(resource) ?? []).length;
      result[resource] = { limit, available, queued };
    }
    return result;
  }
}

export const concurrentLimiter = new ConcurrentLimiter();

// Initialize standard API limits
concurrentLimiter.setLimit('openai', 5);
concurrentLimiter.setLimit('google-sheets', 10);
concurrentLimiter.setLimit('google-drive', 10);
concurrentLimiter.setLimit('evolution-api', 20);
