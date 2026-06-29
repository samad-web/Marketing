import { Redis } from 'ioredis';
import type { Store, IncrementResponse, Options } from 'express-rate-limit';
import { env } from '../config/env.js';
import { logger } from './logger.js';

/**
 * Redis-backed store for express-rate-limit so limits are shared across API
 * instances (the default memory store is per-process and resets on restart).
 *
 * A dedicated connection with `enableOfflineQueue: false` means commands reject
 * immediately when Redis is unreachable instead of buffering; every store method
 * then **fails open** (treats the request as under the limit) so a Redis outage
 * degrades to "no rate limiting" rather than a hard 500 on every request.
 */
let client: Redis | null = null;
function redis(): Redis {
  if (!client) {
    client = new Redis(env.redisUrl, {
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
    });
    let lastWarn = 0;
    client.on('error', (err: Error) => {
      const now = Date.now();
      if (now - lastWarn > 30_000) {
        lastWarn = now;
        logger.warn('Rate-limit Redis unavailable — failing open (limits not enforced)', { err: err.message });
      }
    });
  }
  return client;
}

export class RedisRateStore implements Store {
  /** Set by express-rate-limit via init(); fallback covers pre-init calls. */
  private windowMs = 60_000;
  private readonly keyPrefix: string;

  constructor(keyPrefix: string) {
    this.keyPrefix = keyPrefix;
  }

  init(options: Options): void {
    this.windowMs = options.windowMs;
  }

  private key(key: string): string {
    return this.keyPrefix + key;
  }

  async increment(key: string): Promise<IncrementResponse> {
    try {
      const k = this.key(key);
      const res = (await redis().multi().incr(k).pttl(k).exec()) as Array<[Error | null, unknown]> | null;
      const totalHits = Number(res?.[0]?.[1] ?? 1);
      let pttl = Number(res?.[1]?.[1] ?? -1);
      // First hit in a window (or a key with no TTL): (re)arm the expiry.
      if (pttl < 0) {
        await redis().pexpire(k, this.windowMs);
        pttl = this.windowMs;
      }
      return { totalHits, resetTime: new Date(Date.now() + pttl) };
    } catch {
      return { totalHits: 1, resetTime: new Date(Date.now() + this.windowMs) };
    }
  }

  async decrement(key: string): Promise<void> {
    try {
      await redis().decr(this.key(key));
    } catch {
      /* fail open */
    }
  }

  async resetKey(key: string): Promise<void> {
    try {
      await redis().del(this.key(key));
    } catch {
      /* fail open */
    }
  }
}
