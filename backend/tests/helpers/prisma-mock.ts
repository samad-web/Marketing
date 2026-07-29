import { vi } from 'vitest';

/**
 * A PrismaClient stand-in for unit tests.
 *
 * Vitest's automock can't reach Prisma's model delegates — `prisma` is a Proxy
 * around a client instance, so `vi.mock('../lib/prisma.js')` leaves
 * `prisma.approval.create` as a plain value rather than a spy. This builds the
 * delegates lazily instead: every `prisma.<model>.<method>` is a `vi.fn()`
 * created on first access and memoised, so the test and the code under test
 * share the same spy. `vi.clearAllMocks()` resets them like any other mock.
 *
 * Usage:
 *   vi.mock('../../src/lib/prisma.js', async () => {
 *     const { createPrismaMock } = await import('../helpers/prisma-mock.js');
 *     return { prisma: createPrismaMock(), ensurePrismaConnected: vi.fn() };
 *   });
 */
export function createPrismaMock(): any {
  const delegates = new Map<string, any>();

  return new Proxy({} as any, {
    get(_target, prop) {
      if (typeof prop !== 'string') return undefined;
      // Never let the mock look like a Promise — awaiting it must not recurse.
      if (prop === 'then') return undefined;

      if (!delegates.has(prop)) {
        // Client-level helpers ($transaction, $connect, …) are functions;
        // everything else is a model delegate holding methods.
        delegates.set(
          prop,
          prop.startsWith('$')
            ? vi.fn()
            : new Proxy({} as Record<string, any>, {
                get(methods, method) {
                  if (typeof method !== 'string') return undefined;
                  if (method === 'then') return undefined;
                  if (!(method in methods)) methods[method] = vi.fn();
                  return methods[method];
                },
              }),
        );
      }
      return delegates.get(prop);
    },
  });
}
