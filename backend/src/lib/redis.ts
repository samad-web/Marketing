import { createClient } from 'redis';
import { logger } from './logger.js';

const REDIS_URL = process.env.REDIS_URL;

type RedisClient = ReturnType<typeof createClient>;

// Mock Redis client for when Redis is not available
class MockRedis {
  async incr(key: string): Promise<number> {
    return 1;
  }

  async expire(key: string, seconds: number): Promise<void> {
    // no-op
  }

  async get(key: string): Promise<string | null> {
    return null;
  }

  async set(key: string, value: string, ...args: any[]): Promise<string | null> {
    return 'OK';
  }

  async del(key: string): Promise<number> {
    return 0;
  }

  async eval(script: string, numKeys: number, ...args: any[]): Promise<any> {
    return 0;
  }

  async exists(key: string): Promise<number> {
    return 0;
  }

  async rpush(key: string, ...values: string[]): Promise<number> {
    return 0;
  }

  async lpop(key: string, count?: number): Promise<string | string[] | null> {
    return null;
  }

  async lrange(key: string, start: number, stop: number): Promise<string[]> {
    return [];
  }

  async llen(key: string): Promise<number> {
    return 0;
  }

  async flushDb(): Promise<void> {
    // no-op
  }

  async quit(): Promise<void> {
    // no-op
  }

  async ping(): Promise<string> {
    return 'PONG';
  }
}

let redis: any;

async function initRedis() {
  if (!REDIS_URL) {
    logger.info('Redis disabled (REDIS_URL not set)');
    return new MockRedis();
  }

  try {
    const client = createClient({
      url: REDIS_URL,
      socket: {
        reconnectStrategy: (retries: number) => Math.min(retries * 50, 500),
      },
    });

    client.on('error', (err: Error) => logger.error('Redis error', { err: String(err) }));
    client.on('connect', () => logger.info('Redis connected'));
    client.on('disconnect', () => logger.warn('Redis disconnected'));

    await client.connect();
    logger.info('Redis initialized');
    return client;
  } catch (err) {
    logger.error('Failed to connect to Redis', { err: String(err) });
    logger.warn('Using mock Redis (rate limiting will not persist)');
    return new MockRedis();
  }
}

// Initialize Redis on module load
redis = await initRedis();

export { redis };
