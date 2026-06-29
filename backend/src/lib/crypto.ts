import crypto from 'node:crypto';
import { env } from '../config/env.js';

const ALGO = 'aes-256-gcm';

function key(): Buffer {
  const k = Buffer.from(env.encryptionKey, 'hex');
  if (k.length !== 32) {
    throw new Error('ENCRYPTION_KEY must be 32 bytes (64 hex chars)');
  }
  return k;
}

/** Encrypt a secret (e.g. Google OAuth refresh token) for storage at rest. */
export function encryptSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, key(), iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv, tag, enc].map((b) => b.toString('base64')).join('.');
}

export function decryptSecret(payload: string): string {
  const [ivB, tagB, encB] = payload.split('.');
  const decipher = crypto.createDecipheriv(ALGO, key(), Buffer.from(ivB, 'base64'));
  decipher.setAuthTag(Buffer.from(tagB, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(encB, 'base64')), decipher.final()]).toString('utf8');
}

/** HMAC key for short-lived public media tokens, derived from the JWT secret so
 *  it rotates with it and needs no separate config. */
function mediaKey(): Buffer {
  return crypto.createHash('sha256').update(`media:${env.jwtSecret}`).digest();
}

const MEDIA_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

/** Sign a time-limited token authorizing public fetch of one poster's bytes.
 *  Format: `<expiryMs>.<hmac>`. Used by the `/cache/:posterId` endpoint so the
 *  media URL handed to Evolution is not an open, enumerable resource. */
export function signMediaToken(posterId: string, ttlMs: number = MEDIA_TOKEN_TTL_MS): string {
  const exp = Date.now() + ttlMs;
  const sig = crypto.createHmac('sha256', mediaKey()).update(`${posterId}:${exp}`).digest('hex');
  return `${exp}.${sig}`;
}

export function verifyMediaToken(posterId: string, token: string | undefined): boolean {
  if (!token) return false;
  const [expStr, sig] = token.split('.');
  const exp = Number(expStr);
  if (!expStr || !sig || Number.isNaN(exp) || exp < Date.now()) return false;
  const expected = crypto.createHmac('sha256', mediaKey()).update(`${posterId}:${exp}`).digest('hex');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Stable hash of a sheet row, used for diffing + idempotency. */
export function rowHash(values: Record<string, unknown>): string {
  const canonical = JSON.stringify(values, Object.keys(values).sort());
  return crypto.createHash('sha256').update(canonical).digest('hex').slice(0, 32);
}

/** Idempotency key for a scheduled occurrence (BullMQ job id). */
export function occurrenceKey(posterSetId: string, occurrenceTs: number): string {
  return crypto.createHash('sha1').update(`${posterSetId}:${occurrenceTs}`).digest('hex');
}
