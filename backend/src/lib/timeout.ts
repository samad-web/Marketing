/**
 * Race a promise against a timer so a hung/slow dependency (Redis that's down,
 * a slow Google API) can't leave an HTTP request — and thus a UI spinner —
 * pending forever. Returns `fallback` if `p` doesn't settle within `ms` or rejects.
 */
export async function withTimeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeout = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(fallback), ms);
  });
  try {
    return await Promise.race([p.catch(() => fallback), timeout]);
  } finally {
    clearTimeout(timer!);
  }
}

/**
 * Like `withTimeout`, but *rejects* with `onTimeout()` if `p` doesn't settle in
 * time. Use when there's no sensible fallback and the caller should surface a
 * clear error (e.g. enqueuing a job when Redis is unreachable) instead of a
 * request — and UI spinner — that hangs forever.
 */
export async function withDeadline<T>(p: Promise<T>, ms: number, onTimeout: () => Error): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(onTimeout()), ms);
  });
  try {
    return await Promise.race([p, timeout]);
  } finally {
    clearTimeout(timer!);
  }
}
