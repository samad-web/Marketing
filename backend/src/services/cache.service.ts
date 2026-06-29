import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';
import { signMediaToken } from '../lib/crypto.js';

/**
 * Local cache that `/uploads/*` and Evolution fetch from. After Drive upload we
 * keep a copy here; on cache miss the caller re-downloads from Drive. A simple
 * mtime-based LRU prunes entries older than CACHE_TTL_DAYS.
 */
function clientDir(clientId: string): string {
  return path.resolve(env.cacheDir, clientId);
}
function posterPath(clientId: string, posterId: string): string {
  return path.join(clientDir(clientId), `${posterId}.png`);
}

export async function put(clientId: string, posterId: string, buffer: Buffer): Promise<string> {
  const dir = clientDir(clientId);
  await fs.mkdir(dir, { recursive: true });
  const p = posterPath(clientId, posterId);
  await fs.writeFile(p, buffer);
  return p;
}

export async function get(clientId: string, posterId: string): Promise<Buffer | null> {
  try {
    const buf = await fs.readFile(posterPath(clientId, posterId));
    // touch to mark recently-used
    const now = new Date();
    await fs.utimes(posterPath(clientId, posterId), now, now);
    return buf;
  } catch {
    return null;
  }
}

export function publicCacheUrl(posterId: string): string {
  return `${env.baseUrl}/cache/${posterId}.png?t=${signMediaToken(posterId)}`;
}

/* -------- inspiration reference images (global library, not per-client) -------- */
function inspirationDir(): string {
  return path.resolve(env.cacheDir, '..', 'inspirations');
}
function inspirationPath(id: string): string {
  return path.join(inspirationDir(), id);
}

export async function putInspiration(id: string, buffer: Buffer): Promise<string> {
  const dir = inspirationDir();
  await fs.mkdir(dir, { recursive: true });
  const p = inspirationPath(id);
  await fs.writeFile(p, buffer);
  return p;
}

export async function getInspiration(id: string): Promise<Buffer | null> {
  try {
    return await fs.readFile(inspirationPath(id));
  } catch {
    return null;
  }
}

export async function removeInspiration(id: string): Promise<void> {
  await fs.unlink(inspirationPath(id)).catch(() => {});
}

/** Tokenized public URL for an inspiration image (used in <img> thumbnails). */
export function publicInspirationUrl(id: string): string {
  return `${env.baseUrl}/inspirations/${id}/raw?t=${signMediaToken(id)}`;
}

/** Prune cache entries older than the TTL. Run periodically by the scheduler. */
export async function prune(): Promise<number> {
  const root = path.resolve(env.cacheDir);
  const ttlMs = env.cacheTtlDays * 24 * 60 * 60 * 1000;
  const cutoff = Date.now() - ttlMs;
  let removed = 0;
  let clients: string[] = [];
  try {
    clients = await fs.readdir(root);
  } catch {
    return 0;
  }
  for (const c of clients) {
    const dir = path.join(root, c);
    let files: string[] = [];
    try {
      files = await fs.readdir(dir);
    } catch {
      continue;
    }
    for (const f of files) {
      const fp = path.join(dir, f);
      const stat = await fs.stat(fp).catch(() => null);
      if (stat && stat.mtimeMs < cutoff) {
        await fs.unlink(fp).catch(() => {});
        removed += 1;
      }
    }
  }
  return removed;
}
