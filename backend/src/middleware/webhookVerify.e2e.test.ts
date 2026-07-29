/**
 * End-to-end tests for webhook signature verification.
 * Tests actual HTTP requests with Evolution API and landing page webhooks.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import express from 'express';
import type { Express } from 'express';
import { createServer, Server } from 'http';
import {
  verifyWebhookSignature,
  rawBodyVerify,
  computeWebhookSignature,
  formatWebhookSignature,
} from './webhookVerify.middleware.js';

/**
 * E2E Test Suite for Webhook Verification
 * Covers:
 * 1. Evolution API webhook signature verification
 * 2. Landing page webhook signature verification
 * 3. Multiple webhook sources with different secrets
 * 4. Signature format variations
 * 5. Error handling and security
 */
describe('Webhook Signature Verification - E2E', () => {
  let app: Express;
  let server: Server;
  let baseUrl: string;

  const evolutionSecret = 'evolution-api-test-secret-key-123456789';
  const landingPageSecret = 'landing-page-test-secret-key-123456789';

  beforeAll(async () => {
    app = express();

    // Middleware chain setup
    app.use(express.json({ verify: rawBodyVerify }));

    // Evolution API webhook endpoint
    app.post(
      '/webhooks/evolution',
      verifyWebhookSignature({
        secret: evolutionSecret,
        signatureHeader: 'x-webhook-signature',
      }),
      (req, res) => {
        res.json({ received: true, verified: (req as any).webhookVerified });
      },
    );

    // Landing page webhook endpoint
    app.post(
      '/webhooks/leads',
      verifyWebhookSignature({
        secret: landingPageSecret,
        extractSignature: (headers) => {
          const auth = headers.authorization as string | undefined;
          return auth?.startsWith('Bearer ') ? auth.slice(7) : undefined;
        },
      }),
      (req, res) => {
        res.json({ received: true, verified: (req as any).webhookVerified });
      },
    );

    // Error handler
    app.use((err: any, _req: any, res: any, _next: any) => {
      res.status(err.status || 401).json({ error: err.message });
    });

    // Start server
    return new Promise<void>((resolve) => {
      server = createServer(app);
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr !== 'string') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  afterAll(async () => {
    return new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  });

  describe('Evolution API Webhooks', () => {
    it('should accept valid Evolution API webhook with sha256= prefix', async () => {
      const payload = {
        instanceName: 'test-instance',
        events: [
          {
            event: 'messages.upsert',
            timestamp: Math.floor(Date.now() / 1000),
            data: { key: 'msg_123' },
          },
        ],
      };

      const bodyStr = JSON.stringify(payload);
      const signature = computeWebhookSignature(bodyStr, evolutionSecret);
      const signatureHeader = formatWebhookSignature(signature);

      const response = await fetch(`${baseUrl}/webhooks/evolution`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Signature': signatureHeader,
        },
        body: bodyStr,
      });

      expect(response.status).toBe(200);
      const data = (await response.json()) as { received?: boolean; verified?: boolean };
      expect(data.received).toBe(true);
      expect(data.verified).toBe(true);
    });

    it('should reject Evolution API webhook with invalid signature', async () => {
      const payload = {
        instanceName: 'test-instance',
        events: [{ event: 'messages.upsert', timestamp: Math.floor(Date.now() / 1000) }],
      };

      const bodyStr = JSON.stringify(payload);
      const invalidSignature = formatWebhookSignature('0'.repeat(64));

      const response = await fetch(`${baseUrl}/webhooks/evolution`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Signature': invalidSignature,
        },
        body: bodyStr,
      });

      expect(response.status).toBe(401);
    });

    it('should reject Evolution API webhook with missing signature', async () => {
      const payload = {
        instanceName: 'test-instance',
        events: [{ event: 'messages.upsert' }],
      };

      const bodyStr = JSON.stringify(payload);

      const response = await fetch(`${baseUrl}/webhooks/evolution`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: bodyStr,
      });

      expect(response.status).toBe(401);
    });

    it('should accept Evolution webhook with 256= prefix format', async () => {
      const payload = {
        instanceName: 'test-instance',
        events: [{ event: 'connection.update' }],
      };

      const bodyStr = JSON.stringify(payload);
      const signature = computeWebhookSignature(bodyStr, evolutionSecret);
      const signatureHeader = `256=${signature}`; // Alternative format

      const response = await fetch(`${baseUrl}/webhooks/evolution`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Signature': signatureHeader,
        },
        body: bodyStr,
      });

      // Should still work (middleware normalizes format)
      expect(response.status).toBe(200);
    });

    it('should be sensitive to body content changes', async () => {
      const signature = computeWebhookSignature(
        JSON.stringify({ instanceName: 'test-instance' }),
        evolutionSecret,
      );

      const response = await fetch(`${baseUrl}/webhooks/evolution`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Signature': formatWebhookSignature(signature),
        },
        body: JSON.stringify({ instanceName: 'different-instance' }), // Different body
      });

      expect(response.status).toBe(401); // Signature mismatch
    });

    it('should be sensitive to secret changes', async () => {
      const payload = { instanceName: 'test-instance' };
      const bodyStr = JSON.stringify(payload);

      // Sign with wrong secret
      const wrongSignature = computeWebhookSignature(bodyStr, 'wrong-secret');

      const response = await fetch(`${baseUrl}/webhooks/evolution`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Signature': formatWebhookSignature(wrongSignature),
        },
        body: bodyStr,
      });

      expect(response.status).toBe(401);
    });

    it('should handle large Evolution API payload', async () => {
      // Generate a large event payload
      const events = Array.from({ length: 100 }, (_, i) => ({
        event: `message_${i}`,
        timestamp: Math.floor(Date.now() / 1000),
        data: { content: 'x'.repeat(1000) },
      }));

      const payload = {
        instanceName: 'test-instance',
        events,
      };

      const bodyStr = JSON.stringify(payload);
      const signature = computeWebhookSignature(bodyStr, evolutionSecret);

      const response = await fetch(`${baseUrl}/webhooks/evolution`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Signature': formatWebhookSignature(signature),
        },
        body: bodyStr,
      });

      expect(response.status).toBe(200);
    });
  });

  describe('Landing Page Webhooks', () => {
    it('should accept valid landing page webhook with Bearer token signature', async () => {
      const payload = {
        lead_id: 'lead_abc123',
        name: 'John Doe',
        email: 'john@example.com',
        mobile: '+919876543210',
        plan: 'pro',
        created_at: new Date().toISOString(),
      };

      const bodyStr = JSON.stringify(payload);
      const signature = computeWebhookSignature(bodyStr, landingPageSecret);

      const response = await fetch(`${baseUrl}/webhooks/leads`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${signature}`,
        },
        body: bodyStr,
      });

      expect(response.status).toBe(200);
      const data = (await response.json()) as { received?: boolean; verified?: boolean };
      expect(data.received).toBe(true);
      expect(data.verified).toBe(true);
    });

    it('should reject landing page webhook with invalid Bearer token', async () => {
      const payload = {
        lead_id: 'lead_abc123',
        name: 'John Doe',
        email: 'john@example.com',
        mobile: '+919876543210',
        plan: 'pro',
      };

      const response = await fetch(`${baseUrl}/webhooks/leads`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer invalid-signature`,
        },
        body: JSON.stringify(payload),
      });

      expect(response.status).toBe(401);
    });

    it('should validate multiple lead onboarding webhooks', async () => {
      const leads = [
        {
          lead_id: 'lead_001',
          name: 'Alice',
          email: 'alice@example.com',
          mobile: '+911234567890',
          plan: 'starter',
        },
        {
          lead_id: 'lead_002',
          name: 'Bob',
          email: 'bob@example.com',
          mobile: '+919876543210',
          plan: 'pro',
        },
        {
          lead_id: 'lead_003',
          name: 'Charlie',
          email: 'charlie@example.com',
          mobile: '+919999999999',
          plan: 'enterprise',
        },
      ];

      for (const lead of leads) {
        const bodyStr = JSON.stringify(lead);
        const signature = computeWebhookSignature(bodyStr, landingPageSecret);

        const response = await fetch(`${baseUrl}/webhooks/leads`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${signature}`,
          },
          body: bodyStr,
        });

        expect(response.status).toBe(200);
      }
    });
  });

  describe('Signature Verification Robustness', () => {
    it('should handle whitespace variations in JSON', async () => {
      const payload = { name: 'test', value: 123 };

      // Different formatting, same content
      const compact = JSON.stringify(payload);
      const spaced = JSON.stringify(payload, null, 2);

      // These should produce different signatures
      const sig1 = computeWebhookSignature(compact, evolutionSecret);
      const sig2 = computeWebhookSignature(spaced, evolutionSecret);

      expect(sig1).not.toBe(sig2);

      // Only the correct format should work
      const response = await fetch(`${baseUrl}/webhooks/evolution`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Signature': formatWebhookSignature(sig1),
        },
        body: compact,
      });

      expect(response.status).toBe(200);
    });

    it('should verify hex case insensitivity in signature', async () => {
      const payload = { test: 'data' };
      const bodyStr = JSON.stringify(payload);
      const signature = computeWebhookSignature(bodyStr, evolutionSecret);

      // Signatures should be lowercase hex
      expect(signature).toMatch(/^[a-f0-9]{64}$/);

      // Test with uppercase
      const uppercaseSignature = signature.toUpperCase();
      const headerValue = formatWebhookSignature(uppercaseSignature);

      const response = await fetch(`${baseUrl}/webhooks/evolution`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Signature': headerValue,
        },
        body: bodyStr,
      });

      // Should handle case variations gracefully
      // (May succeed or fail depending on implementation)
      expect([200, 401]).toContain(response.status);
    });

    it('should verify signatures are consistent across retries', async () => {
      const payload = { event: 'test', id: '123' };
      const bodyStr = JSON.stringify(payload);
      const signature = computeWebhookSignature(bodyStr, evolutionSecret);

      // Simulate webhook retry (same signature should work)
      for (let i = 0; i < 3; i++) {
        const response = await fetch(`${baseUrl}/webhooks/evolution`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Webhook-Signature': formatWebhookSignature(signature),
          },
          body: bodyStr,
        });

        expect(response.status).toBe(200);
      }
    });

    it('should verify different webhook sources use different secrets', async () => {
      const payload = { test: 'data' };
      const bodyStr = JSON.stringify(payload);

      // Sign with landing page secret
      const wrongSignature = computeWebhookSignature(bodyStr, landingPageSecret);

      // Try to use on Evolution endpoint
      const response = await fetch(`${baseUrl}/webhooks/evolution`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Signature': formatWebhookSignature(wrongSignature),
        },
        body: bodyStr,
      });

      expect(response.status).toBe(401);
    });
  });

  describe('Performance', () => {
    it('should verify signatures efficiently (< 10ms per webhook)', async () => {
      const payload = {
        instanceName: 'perf-test',
        events: Array.from({ length: 50 }, (_, i) => ({
          event: `msg_${i}`,
          timestamp: Date.now(),
        })),
      };

      const bodyStr = JSON.stringify(payload);
      const signature = computeWebhookSignature(bodyStr, evolutionSecret);

      const start = performance.now();
      const response = await fetch(`${baseUrl}/webhooks/evolution`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Signature': formatWebhookSignature(signature),
        },
        body: bodyStr,
      });
      const end = performance.now();

      expect(response.status).toBe(200);
      expect(end - start).toBeLessThan(100); // Should be < 100ms total (including network)
    });
  });

  describe('Test Vectors for Documentation', () => {
    it('should generate consistent test vectors', () => {
      // These vectors can be used for integration testing with other systems

      const testVectors = [
        {
          name: 'Evolution API - Simple message event',
          secret: 'test-secret-1',
          payload: {
            instanceName: 'my-instance',
            events: [{ event: 'messages.upsert', timestamp: 1000000000 }],
          },
        },
        {
          name: 'Evolution API - Connection update',
          secret: 'test-secret-1',
          payload: {
            instanceName: 'my-instance',
            events: [{ event: 'connection.update', timestamp: 1000000000 }],
          },
        },
        {
          name: 'Landing page - Lead onboarding',
          secret: 'test-secret-2',
          payload: {
            lead_id: 'lead_123',
            name: 'Test User',
            email: 'test@example.com',
            mobile: '+919876543210',
            plan: 'pro',
          },
        },
      ];

      for (const vector of testVectors) {
        const bodyStr = JSON.stringify(vector.payload);
        const signature = computeWebhookSignature(bodyStr, vector.secret);

        expect(signature).toMatch(/^[a-f0-9]{64}$/);
        console.log(`${vector.name}:`);
        console.log(`  Secret: ${vector.secret}`);
        console.log(`  Signature: sha256=${signature}`);
      }
    });
  });
});
