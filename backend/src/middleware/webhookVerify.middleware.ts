import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { unauthorized, badRequest } from '../lib/errors.js';
import { logger } from '../lib/logger.js';

/**
 * Options for webhook verification middleware.
 */
export interface WebhookVerifyOptions {
  /** Secret key used to verify HMAC-SHA256 signatures. */
  secret: string;

  /** Header name containing the signature (default: 'x-webhook-signature'). */
  signatureHeader?: string;

  /** Algorithm for HMAC (default: 'sha256'). */
  algorithm?: string;

  /** Whether to include headers in the signature (default: false). */
  includeHeaders?: boolean;

  /** Custom function to extract signature from request headers. */
  extractSignature?: (headers: Record<string, string | string[] | undefined>) => string | undefined;

  /** Custom function to compute the signing string (default: raw body). */
  getSigningString?: (body: string) => string;
}

/**
 * Default signature extraction from x-webhook-signature header.
 */
function defaultExtractSignature(headers: Record<string, string | string[] | undefined>): string | undefined {
  const sig = headers['x-webhook-signature'];
  return typeof sig === 'string' ? sig : Array.isArray(sig) ? sig[0] : undefined;
}

/**
 * Constant-time comparison for HMAC signatures.
 * Prevents timing attacks that could leak information about the correct signature.
 */
function timingSafeEqualHex(a: string, b: string): boolean {
  const ab = Buffer.from(a, 'hex');
  const bb = Buffer.from(b, 'hex');
  try {
    return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
  } catch {
    // timingSafeEqual throws if lengths differ; return false safely
    return false;
  }
}

/**
 * Middleware to verify webhook signatures using HMAC-SHA256.
 *
 * This middleware:
 * 1. Extracts the signature from a request header (default: x-webhook-signature)
 * 2. Computes an HMAC-SHA256 signature of the raw request body
 * 3. Compares using constant-time comparison (prevents timing attacks)
 * 4. Returns 401 Unauthorized if verification fails
 *
 * Usage:
 * ```
 * import { verifyWebhookSignature } from './middleware/webhookVerify.middleware.js';
 *
 * app.post('/webhooks/evolution', verifyWebhookSignature({ secret: env.evolution.webhookSecret }), (req, res) => {
 *   // Signature verified; process trusted request
 * });
 * ```
 *
 * The middleware stores the raw body on `req.rawBody` for signature verification.
 * When used with express.json(), ensure raw body capture is done first:
 * ```
 * app.use(express.raw({ type: 'application/json' }), (req, res, next) => {
 *   req.rawBody = req.body;
 *   express.json()(req, res, next);
 * });
 * app.post('/webhooks/evolution', verifyWebhookSignature(...));
 * ```
 *
 * For Evolution API specifically, signatures are usually:
 * - Header: X-Webhook-Signature
 * - Format: 256=<hex-encoded-sha256>
 * - Signing String: raw JSON body
 */
export function verifyWebhookSignature(options: WebhookVerifyOptions) {
  const {
    secret,
    signatureHeader = 'x-webhook-signature',
    algorithm = 'sha256',
    includeHeaders = false,
    extractSignature = defaultExtractSignature,
    getSigningString,
  } = options;

  if (!secret || secret.length === 0) {
    throw new Error('Webhook secret is required and cannot be empty');
  }

  return (req: Request, _res: Response, next: NextFunction) => {
    try {
      // Get raw body (must be captured before express.json() middleware)
      const rawBody: string = (req as any).rawBody || (req.body ? JSON.stringify(req.body) : '');
      if (!rawBody) {
        return next(badRequest('Webhook body is empty'));
      }

      // Extract signature from headers
      const providedSignature = extractSignature(req.headers as Record<string, string | string[] | undefined>);
      if (!providedSignature) {
        logger.warn('Webhook signature missing', {
          path: req.path,
          headers: Object.keys(req.headers),
          expectedHeader: signatureHeader,
        });
        return next(unauthorized('Missing webhook signature header'));
      }

      // Build signing string
      const signingString = getSigningString ? getSigningString(rawBody) : rawBody;

      // Compute expected signature
      const hmac = crypto.createHmac(algorithm, secret);
      hmac.update(signingString);
      const expectedSignature = hmac.digest('hex');

      // Extract hex signature from provider format (e.g., "256=<hex>" -> "<hex>")
      const normalizedProvided = normalizeSignature(providedSignature);

      // Constant-time comparison
      if (!timingSafeEqualHex(normalizedProvided, expectedSignature)) {
        logger.warn('Webhook signature verification failed', {
          path: req.path,
          algorithm,
          provided: normalizedProvided.slice(0, 16) + '...',
          expected: expectedSignature.slice(0, 16) + '...',
        });
        return next(unauthorized('Invalid webhook signature'));
      }

      // Signature valid; store on request for logging/debugging
      (req as any).webhookVerified = true;
      (req as any).webhookSignatureAlgorithm = algorithm;

      logger.debug('Webhook signature verified', {
        path: req.path,
        algorithm,
      });

      next();
    } catch (err) {
      logger.error('Webhook signature verification error', {
        path: req.path,
        error: err instanceof Error ? err.message : String(err),
      });
      next(unauthorized('Webhook signature verification failed'));
    }
  };
}

/**
 * Normalize signature from provider format.
 * Handles formats like:
 * - "sha256=abc123..." -> "abc123..."
 * - "256=abc123..." -> "abc123..."
 * - "abc123..." -> "abc123..." (pass-through)
 */
function normalizeSignature(signature: string): string {
  const match = signature.match(/^(?:\w+?=)?(.+)$/);
  return match ? match[1] : signature;
}

/**
 * Capture the exact request bytes for HMAC verification.
 *
 * Pass this as express.json()'s `verify` option — do NOT write a separate
 * middleware that reads the stream itself. body-parser hands `verify` the raw
 * Buffer it already read, so nothing else touches the stream. A middleware
 * mounted ahead of express.json() that calls req.setEncoding() and drains
 * 'data' events breaks JSON parsing app-wide: raw-body rejects an encoded
 * stream outright ("stream encoding should not be set") and the body is gone
 * by the time the parser runs.
 *
 * Usage:
 * ```
 * app.use(express.json({ limit: '2mb', verify: rawBodyVerify }));
 * app.post('/webhooks/evolution', verifyWebhookSignature(...));
 * ```
 */
export function rawBodyVerify(req: Request, _res: Response, buf: Buffer, encoding?: string) {
  (req as any).rawBody = buf.toString((encoding as BufferEncoding) || 'utf8');
}

/**
 * Utility to compute a webhook signature for testing or outbound webhooks.
 */
export function computeWebhookSignature(
  body: string | object,
  secret: string,
  algorithm: string = 'sha256',
): string {
  const bodyStr = typeof body === 'string' ? body : JSON.stringify(body);
  const hmac = crypto.createHmac(algorithm, secret);
  hmac.update(bodyStr);
  return hmac.digest('hex');
}

/**
 * Utility to generate the full signature header value in common formats.
 */
export function formatWebhookSignature(signature: string, prefix: string = 'sha256'): string {
  return `${prefix}=${signature}`;
}

/**
 * Type extension for Express Request to include webhook verification fields.
 */
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Exact request bytes, captured by express.json()'s rawBodyVerify hook. */
      rawBody?: string;
      /** Whether webhook signature was verified (set by verifyWebhookSignature middleware). */
      webhookVerified?: boolean;
      /** Algorithm used for signature verification. */
      webhookSignatureAlgorithm?: string;
    }
  }
}
