/**
 * INTEGRATION GUIDE: Webhook Signature Verification for EVOKZ Platform
 *
 * This file provides examples of how to integrate the webhook verification middleware
 * into your Express application for Evolution API and other webhooks.
 *
 * ISSUE #36: Evolution API webhooks not cryptographically verified
 * SOLUTION: HMAC-SHA256 signature verification with constant-time comparison
 */

import type { Express } from 'express';
import express from 'express';
import {
  verifyWebhookSignature,
  rawBodyVerify,
  computeWebhookSignature,
  formatWebhookSignature,
} from './webhookVerify.middleware.js';
import { env } from '../config/env.js';

/**
 * STEP 1: Update environment configuration to include webhook secrets.
 *
 * Add to .env:
 * ```
 * # Evolution API webhook signature verification
 * EVOLUTION_WEBHOOK_SECRET=your-evolution-webhook-secret-key-here
 *
 * # Landing page webhook signature verification (if needed)
 * LANDING_PAGE_WEBHOOK_SECRET=your-landing-page-webhook-secret-key-here
 * ```
 *
 * Update env.ts:
 * ```
 * export const env = {
 *   // ... existing config
 *
 *   webhookSecrets: {
 *     evolution: process.env.EVOLUTION_WEBHOOK_SECRET ?? '',
 *     landingPage: process.env.LANDING_PAGE_WEBHOOK_SECRET ?? '',
 *   },
 * };
 * ```
 */

/**
 * STEP 2: Integrate into Express app setup.
 *
 * Place this BEFORE route registration:
 * ```typescript
 * import { setupWebhookVerification } from './middleware/webhookVerify.integration.js';
 *
 * const app = express();
 *
 * // Capture raw body via express.json()'s verify hook
 * app.use(express.json({ verify: rawBodyVerify }));
 *
 * // Setup webhook verification middleware
 * setupWebhookVerification(app);
 *
 * // Then register routes...
 * app.use('/api', apiRouter);
 * ```
 */

/**
 * STEP 3: Apply middleware to webhook routes.
 *
 * Old way (no verification):
 * ```typescript
 * api.post('/webhooks/leads', webhookLimiter, requireWebhookSecret, wrap(webhooks.onboardLead));
 * ```
 *
 * New way (cryptographic verification):
 * ```typescript
 * api.post(
 *   '/webhooks/leads',
 *   webhookLimiter,
 *   verifyWebhookSignature({ secret: env.webhookSecrets.landingPage }),
 *   wrap(webhooks.onboardLead)
 * );
 * ```
 */

/**
 * Setup webhook verification middleware for common webhook sources.
 *
 * This configures:
 * 1. Evolution API webhooks (X-Webhook-Signature header)
 * 2. Landing page webhooks (Bearer token signature)
 * 3. Custom webhook signature verification
 */
export function setupWebhookVerification(app: Express) {
  console.log('🔐 Setting up webhook signature verification...');

  // Middleware for Evolution API webhooks
  // Signature format: X-Webhook-Signature: sha256=<hex>
  app.use(
    '/api/webhooks/evolution',
    verifyWebhookSignature({
      secret: env.webhookSecret,
      signatureHeader: 'x-webhook-signature',
      algorithm: 'sha256',
    }),
  );

  // Middleware for landing page webhooks
  // Accepts either a Bearer token or the X-Webhook-Signature header
  if (env.webhookSecret) {
    app.use(
      '/api/webhooks/leads',
      verifyWebhookSignature({
        secret: env.webhookSecret,
        extractSignature: (headers) => {
          // Try Bearer token first
          const auth = headers.authorization as string | undefined;
          if (auth?.startsWith('Bearer ')) return auth.slice(7);
          // Fall back to X-Webhook-Signature header
          const sig = headers['x-webhook-signature'] as string | undefined;
          return sig;
        },
        algorithm: 'sha256',
      }),
    );
  }

  console.log('✅ Webhook signature verification configured');
}

/**
 * STEP 4: Update routes/index.ts to use signature verification.
 *
 * Before:
 * ```typescript
 * api.post('/webhooks/leads', webhookLimiter, requireWebhookSecret, wrap(webhooks.onboardLead));
 * api.post('/webhooks/clients', webhookLimiter, requireWebhookSecret, wrap(webhooks.createClient));
 * ```
 *
 * After (cryptographic verification replaces shared-secret):
 * ```typescript
 * // If using setupWebhookVerification() globally:
 * api.post('/webhooks/leads', webhookLimiter, wrap(webhooks.onboardLead));
 * api.post('/webhooks/clients', webhookLimiter, wrap(webhooks.createClient));
 *
 * // Or per-route:
 * api.post(
 *   '/webhooks/leads',
 *   webhookLimiter,
 *   verifyWebhookSignature({ secret: env.webhookSecrets.landingPage }),
 *   wrap(webhooks.onboardLead)
 * );
 * ```
 */

/**
 * STEP 5: Testing webhook signatures.
 *
 * Use these utilities to generate test signatures:
 */

export class WebhookTestHelper {
  /**
   * Generate a test webhook with valid signature.
   * Useful for manual testing of webhook handlers.
   */
  static generateTestWebhook(
    secret: string,
    payload: object,
  ): {
    body: object;
    headers: Record<string, string>;
  } {
    const bodyStr = JSON.stringify(payload);
    const signature = computeWebhookSignature(bodyStr, secret);
    const signatureHeader = formatWebhookSignature(signature);

    return {
      body: payload,
      headers: {
        'x-webhook-signature': signatureHeader,
        'content-type': 'application/json',
      },
    };
  }

  /**
   * Generate test webhook request for curl/postman.
   * Example:
   * ```bash
   * $ curl -X POST http://localhost:3000/api/webhooks/leads \
   *   -H "Content-Type: application/json" \
   *   -H "X-Webhook-Signature: sha256=<signature>" \
   *   -d '{"lead_id":"test1",...}'
   * ```
   */
  static generateCurlCommand(
    endpoint: string,
    secret: string,
    payload: object,
  ): string {
    const bodyStr = JSON.stringify(payload);
    const signature = computeWebhookSignature(bodyStr, secret);

    return (
      `curl -X POST "${endpoint}" ` +
      `-H "Content-Type: application/json" ` +
      `-H "X-Webhook-Signature: sha256=${signature}" ` +
      `-d '${bodyStr}'`
    );
  }
}

/**
 * STEP 6: Migration from shared-secret to signature verification.
 *
 * The system can run both methods during transition:
 *
 * ```typescript
 * // During migration period, support both:
 * api.post('/webhooks/leads',
 *   webhookLimiter,
 *   (req, res, next) => {
 *     // Try signature verification first
 *     verifyWebhookSignature({ secret: env.webhookSecrets.landingPage })(req, res, () => {
 *       // If signature verified, proceed
 *       if ((req as any).webhookVerified) {
 *         next();
 *       } else {
 *         // Fall back to shared secret
 *         requireWebhookSecret(req, res, next);
 *       }
 *     });
 *   },
 *   wrap(webhooks.onboardLead)
 * );
 * ```
 *
 * Once all callers are updated to use signatures, remove requireWebhookSecret.
 */

/**
 * STEP 7: Evolution API webhook signature example.
 *
 * Evolution API sends webhooks with this format:
 *
 * ```
 * POST /api/webhooks/evolution
 * Host: api.evokz.in
 * Content-Type: application/json
 * X-Webhook-Signature: sha256=abc123def456...
 *
 * {
 *   "instanceName": "my-instance",
 *   "events": [
 *     {
 *       "event": "messages.upsert",
 *       "timestamp": 1234567890,
 *       "data": { "key": "msg_12345" }
 *     }
 *   ]
 * }
 * ```
 *
 * To generate signatures for testing:
 * ```typescript
 * const evolutionSecret = process.env.EVOLUTION_WEBHOOK_SECRET;
 * const payload = {
 *   instanceName: 'my-instance',
 *   events: [{ event: 'messages.upsert', timestamp: Date.now() }]
 * };
 *
 * const test = WebhookTestHelper.generateTestWebhook(evolutionSecret, payload);
 * console.log('Headers:', test.headers);
 * // Use in curl/postman
 * ```
 */

/**
 * STEP 8: Logging and monitoring.
 *
 * The middleware logs:
 * - Successful verifications (debug level)
 * - Signature mismatches (warn level)
 * - Verification errors (error level)
 *
 * Example log output:
 * ```
 * [DEBUG] Webhook signature verified { path: '/api/webhooks/evolution', algorithm: 'sha256' }
 * [WARN] Webhook signature verification failed { path: '/api/webhooks/evolution', provided: '0000000...', expected: 'abc1234...' }
 * ```
 *
 * Monitor these in production via:
 * - CloudWatch/DataDog: `event=webhook_signature_verification_failed`
 * - Sentry: Alert on verification failures
 * - PagerDuty: Escalate repeated failures
 */

/**
 * STEP 9: Security checklist.
 *
 * When deploying webhook signature verification:
 *
 * ✅ Use strong webhook secrets (32+ characters, random)
 * ✅ Store secrets in .env (never commit to repo)
 * ✅ Use HTTPS only (TLS 1.2+) for webhook transport
 * ✅ Verify signatures on EVERY webhook (no exceptions)
 * ✅ Use constant-time comparison (prevents timing attacks)
 * ✅ Log signature failures for security monitoring
 * ✅ Rotate secrets periodically (quarterly recommended)
 * ✅ Update webhook sources with new secrets during rotation
 * ✅ Use separate secrets for each webhook source
 * ✅ Never log the actual signature or secret
 */

/**
 * STEP 10: Testing in different environments.
 */

export const WEBHOOK_TEST_SCENARIOS = {
  // Development: Use a test secret
  development: {
    secret: 'dev-webhook-secret-for-testing-only-change-in-production',
    payload: {
      lead_id: 'dev_123',
      name: 'Test User',
      email: 'test@example.com',
      mobile: '+919876543210',
      plan: 'test',
    },
  },

  // Staging: Use staging secret
  staging: {
    secret: process.env.EVOLUTION_WEBHOOK_SECRET || '',
    payload: {
      instanceName: 'staging-instance',
      events: [
        {
          event: 'messages.upsert',
          timestamp: Math.floor(Date.now() / 1000),
        },
      ],
    },
  },

  // Production: Use prod secret (MUST be different from dev/staging)
  production: {
    secret: process.env.EVOLUTION_WEBHOOK_SECRET || '',
    payload: {
      instanceName: 'production-instance',
      events: [
        {
          event: 'messages.upsert',
          timestamp: Math.floor(Date.now() / 1000),
        },
      ],
    },
  },
};

/**
 * STEP 11: Webhook verification in tests.
 *
 * ```typescript
 * import { computeWebhookSignature, formatWebhookSignature } from './webhookVerify.middleware';
 *
 * describe('Webhook endpoints', () => {
 *   it('should accept valid webhook signature', async () => {
 *     const testSecret = 'test-secret';
 *     const payload = { lead_id: 'test1', name: 'Test' };
 *     const signature = formatWebhookSignature(computeWebhookSignature(JSON.stringify(payload), testSecret));
 *
 *     const res = await request(app)
 *       .post('/api/webhooks/leads')
 *       .set('X-Webhook-Signature', signature)
 *       .send(payload);
 *
 *     expect(res.status).toBe(201);
 *   });
 *
 *   it('should reject invalid signature', async () => {
 *     const res = await request(app)
 *       .post('/api/webhooks/leads')
 *       .set('X-Webhook-Signature', 'sha256=invalid')
 *       .send({ lead_id: 'test1' });
 *
 *     expect(res.status).toBe(401);
 *   });
 * });
 * ```
 */

// Export for use in tests and setup
export { verifyWebhookSignature, rawBodyVerify, computeWebhookSignature, formatWebhookSignature };
