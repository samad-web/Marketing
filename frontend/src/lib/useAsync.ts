import { useState, useEffect, useCallback, type DependencyList } from 'react';

export interface AsyncState<T> {
  data: T | undefined;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

interface AsyncOpts {
  /**
   * Stable cache key. When provided, the last successful result is kept in an
   * in-memory cache and served *immediately* on the next mount (stale-while-
   * revalidate) so navigating between views no longer flashes a spinner.
   */
  key?: string;
}

// Module-level cache: survives component unmount/remount for the page lifetime.
const cache = new Map<string, unknown>();

/** Minimal data-fetching hook: runs `fn` on mount + when deps change, exposes refetch. */
export function useAsync<T>(fn: () => Promise<T>, deps: DependencyList, opts?: AsyncOpts): AsyncState<T> {
  const key = opts?.key;
  const cached = key !== undefined && cache.has(key) ? (cache.get(key) as T) : undefined;

  const [data, setData] = useState<T | undefined>(cached);
  const [loading, setLoading] = useState(cached === undefined);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fn, deps);

  useEffect(() => {
    let cancelled = false;
    // Seed from cache so a remount/dep-change shows stale data instead of a
    // spinner, and only spin when we have nothing to show yet.
    const seed = key !== undefined && cache.has(key) ? (cache.get(key) as T) : undefined;
    if (seed !== undefined) { setData(seed); setLoading(false); } else { setData(undefined); setLoading(true); }
    setError(null);
    // Defer into a promise chain so a *synchronous* throw in `fn`
    // (e.g. dereferencing a not-yet-loaded `client!.id`) becomes a caught
    // rejection instead of escaping the effect and unmounting the app.
    Promise.resolve()
      .then(() => run())
      .then((d) => { if (!cancelled) { setData(d); if (key !== undefined) cache.set(key, d); } })
      .catch((e) => { if (!cancelled) setError(extractError(e)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, tick, key]);

  const refetch = useCallback(() => setTick((t) => t + 1), []);
  return { data, loading, error, refetch };
}

export function extractError(e: unknown): string {
  const anyE = e as { response?: { data?: { error?: string } }; message?: string };
  return anyE?.response?.data?.error ?? anyE?.message ?? 'Something went wrong';
}
