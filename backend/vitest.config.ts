import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    // Integration tests talk to a hosted Postgres and Redis; a single round trip
    // can cost most of vitest's 5s default, and these tests make many.
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // Run test files one at a time. They share external state — the same Redis
    // DB, the same Postgres, and several boot the whole app (which opens its
    // own Redis client and BullMQ queues on import). In parallel forks those
    // collide and a worker gets torn down mid-run, losing that file's results.
    // The suite is latency-bound rather than CPU-bound, so this costs little.
    fileParallelism: false,
  },
});
