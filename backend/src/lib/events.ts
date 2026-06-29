import { Redis } from 'ioredis';
import { env } from '../config/env.js';
import type { GenerateProgressEvent } from '@poster/shared';

/**
 * Progress bus for SSE, backed by Redis pub/sub so it works across processes:
 * the generation worker (which may be a separate `npm run worker` process)
 * publishes, and whichever API instance is serving the client's SSE stream
 * receives and forwards. A dedicated subscriber connection is required because
 * a Redis client in subscribe mode cannot issue normal commands.
 */
const channel = (clientId: string) => `progress:${clientId}`;

const publisher = new Redis(env.redisUrl, { maxRetriesPerRequest: null });
const subscriber = new Redis(env.redisUrl, { maxRetriesPerRequest: null });

// Swallow connection errors (Redis down) so they don't crash the process via an
// unhandled 'error' event; progress events simply won't flow until Redis is up.
publisher.on('error', () => {});
subscriber.on('error', () => {});

type Handler = (event: GenerateProgressEvent) => void;
const handlers = new Map<string, Set<Handler>>();

subscriber.on('message', (chan, message) => {
  const set = handlers.get(chan);
  if (!set) return;
  let event: GenerateProgressEvent;
  try {
    event = JSON.parse(message);
  } catch {
    return;
  }
  for (const fn of set) fn(event);
});

export const progressBus = {
  publish(clientId: string, event: GenerateProgressEvent) {
    void publisher.publish(channel(clientId), JSON.stringify(event));
  },
  subscribe(clientId: string, fn: Handler): () => void {
    const chan = channel(clientId);
    let set = handlers.get(chan);
    if (!set) {
      set = new Set();
      handlers.set(chan, set);
      void subscriber.subscribe(chan);
    }
    set.add(fn);
    return () => {
      const s = handlers.get(chan);
      if (!s) return;
      s.delete(fn);
      if (s.size === 0) {
        handlers.delete(chan);
        void subscriber.unsubscribe(chan);
      }
    };
  },
};
