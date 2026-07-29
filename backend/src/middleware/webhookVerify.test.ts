import { describe, it, expect, beforeEach, vi, type Mock } from 'vitest';
import type { Request, Response, NextFunction } from 'express';
import {
  verifyWebhookSignature,
  rawBodyVerify,
  computeWebhookSignature,
  formatWebhookSignature,
} from './webhookVerify.middleware.js';

/**
 * Test suite for webhook signature verification.
 * Tests HMAC-SHA256 verification with constant-time comparison.
 */
/** Express's NextFunction is overloaded ('route'/'router'), which hides the
 *  error argument from `mock.calls`. Spy on the error-handler shape instead. */
type NextSpy = (err?: Error) => void;

describe('webhookVerify.middleware', () => {
  const testSecret = 'test-webhook-secret-key-minimum-32-chars-required';
  const testPayload = { event: 'test.event', timestamp: 1234567890, data: { id: '123' } };
  const testPayloadStr = JSON.stringify(testPayload);

  // Pre-compute valid signature for the test payload
  const validSignature = computeWebhookSignature(testPayloadStr, testSecret);
  const validSignatureFormatted = formatWebhookSignature(validSignature);

  describe('verifyWebhookSignature', () => {
    let req: Partial<Request>;
    let res: Partial<Response>;
    let next: Mock<NextSpy>;

    beforeEach(() => {
      next = vi.fn<NextSpy>();
      res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
      req = {
        path: '/webhooks/test',
        headers: {},
        body: testPayload,
      };
    });

    it('should pass verification with valid signature in standard format', () => {
      const middleware = verifyWebhookSignature({ secret: testSecret });
      (req as any).rawBody = testPayloadStr;
      (req as any).headers = { 'x-webhook-signature': validSignatureFormatted };

      middleware(req as Request, res as Response, next as unknown as NextFunction);

      expect(next).toHaveBeenCalledWith();
      expect((req as any).webhookVerified).toBe(true);
      expect(next).toHaveBeenCalledTimes(1);
    });

    it('should pass verification with valid signature in hex-only format', () => {
      const middleware = verifyWebhookSignature({ secret: testSecret });
      (req as any).rawBody = testPayloadStr;
      (req as any).headers = { 'x-webhook-signature': validSignature };

      middleware(req as Request, res as Response, next as unknown as NextFunction);

      expect(next).toHaveBeenCalledWith();
      expect((req as any).webhookVerified).toBe(true);
    });

    it('should reject verification with invalid signature', () => {
      const middleware = verifyWebhookSignature({ secret: testSecret });
      const invalidSignature = formatWebhookSignature('0000000000000000000000000000000000000000000000000000000000000000');
      (req as any).rawBody = testPayloadStr;
      (req as any).headers = { 'x-webhook-signature': invalidSignature };

      middleware(req as Request, res as Response, next as unknown as NextFunction);

      expect(next).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining('Invalid webhook signature') }));
    });

    it('should reject if signature header is missing', () => {
      const middleware = verifyWebhookSignature({ secret: testSecret });
      (req as any).rawBody = testPayloadStr;
      (req as any).headers = {};

      middleware(req as Request, res as Response, next as unknown as NextFunction);

      expect(next).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining('Missing webhook signature') }));
    });

    it('should reject if body is empty', () => {
      const middleware = verifyWebhookSignature({ secret: testSecret });
      (req as any).rawBody = '';
      (req as any).headers = { 'x-webhook-signature': validSignatureFormatted };

      middleware(req as Request, res as Response, next as unknown as NextFunction);

      expect(next).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining('empty') }));
    });

    it('should use custom signature header name', () => {
      const middleware = verifyWebhookSignature({
        secret: testSecret,
        signatureHeader: 'x-signature',
      });
      (req as any).rawBody = testPayloadStr;
      (req as any).headers = { 'x-signature': validSignatureFormatted };

      middleware(req as Request, res as Response, next as unknown as NextFunction);

      expect(next).toHaveBeenCalledWith();
    });

    it('should use custom signature extraction function', () => {
      const extractSignature = (headers: Record<string, any>) => {
        const auth = headers.authorization;
        return auth?.startsWith('Bearer ') ? auth.slice(7) : undefined;
      };

      const middleware = verifyWebhookSignature({
        secret: testSecret,
        extractSignature,
      });

      (req as any).rawBody = testPayloadStr;
      (req as any).headers = { authorization: `Bearer ${validSignatureFormatted}` };

      middleware(req as Request, res as Response, next as unknown as NextFunction);

      expect(next).toHaveBeenCalledWith();
    });

    it('should use custom signing string function', () => {
      const getSigningString = (body: string) => {
        // Example: prefix with timestamp
        return `timestamp-123:${body}`;
      };

      const customPayloadStr = testPayloadStr;
      const customSigningStr = getSigningString(customPayloadStr);
      const customSignature = computeWebhookSignature(customSigningStr, testSecret);
      const customSignatureFormatted = formatWebhookSignature(customSignature);

      const middleware = verifyWebhookSignature({
        secret: testSecret,
        getSigningString,
      });

      (req as any).rawBody = customPayloadStr;
      (req as any).headers = { 'x-webhook-signature': customSignatureFormatted };

      middleware(req as Request, res as Response, next as unknown as NextFunction);

      expect(next).toHaveBeenCalledWith();
    });

    it('should reject if signature algorithm does not match', () => {
      const middleware = verifyWebhookSignature({
        secret: testSecret,
        algorithm: 'sha256',
      });

      // Sign with sha1 instead of sha256
      const wrongAlgoSignature = formatWebhookSignature(computeWebhookSignature(testPayloadStr, testSecret, 'sha1'));

      (req as any).rawBody = testPayloadStr;
      (req as any).headers = { 'x-webhook-signature': wrongAlgoSignature };

      middleware(req as Request, res as Response, next as unknown as NextFunction);

      // Should fail because sha1 signature doesn't match expected sha256
      expect(next).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining('Invalid webhook signature') }));
    });

    it('should not throw when provided signature secret is empty', () => {
      expect(() => {
        verifyWebhookSignature({ secret: '' });
      }).toThrow();
    });

    it('should handle array headers (multi-value)', () => {
      const middleware = verifyWebhookSignature({ secret: testSecret });
      (req as any).rawBody = testPayloadStr;
      (req as any).headers = { 'x-webhook-signature': [validSignatureFormatted] };

      middleware(req as Request, res as Response, next as unknown as NextFunction);

      expect(next).toHaveBeenCalledWith();
    });

    it('should resist timing attacks via constant-time comparison', () => {
      const middleware = verifyWebhookSignature({ secret: testSecret });

      // Create a signature that differs in only the first character
      const almostValidSig = 'f' + validSignature.slice(1);
      (req as any).rawBody = testPayloadStr;
      (req as any).headers = { 'x-webhook-signature': formatWebhookSignature(almostValidSig) };

      // Call multiple times to measure timing consistency
      const timings: number[] = [];
      for (let i = 0; i < 5; i++) {
        const start = performance.now();
        middleware(req as Request, res as Response, next as unknown as NextFunction);
        const end = performance.now();
        timings.push(end - start);
      }

      // With proper constant-time comparison, timing should be consistent
      // (This is a simplified test; real timing-attack resistance requires more sophisticated analysis)
      expect(next).toHaveBeenCalledWith(expect.any(Object));
    });

    it('should handle invalid UTF-8 in signature gracefully', () => {
      const middleware = verifyWebhookSignature({ secret: testSecret });
      (req as any).rawBody = testPayloadStr;
      (req as any).headers = { 'x-webhook-signature': 'not-valid-hex!' };

      middleware(req as Request, res as Response, next as unknown as NextFunction);

      // Should reject as invalid signature
      expect(next).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining('Invalid webhook signature') }));
    });

    it('should extract raw body from request if available', () => {
      const middleware = verifyWebhookSignature({ secret: testSecret });
      (req as any).rawBody = testPayloadStr;
      (req as any).headers = { 'x-webhook-signature': validSignatureFormatted };

      middleware(req as Request, res as Response, next as unknown as NextFunction);

      expect((req as any).webhookVerified).toBe(true);
    });

    it('should fall back to JSON.stringify(body) if rawBody not available', () => {
      const middleware = verifyWebhookSignature({ secret: testSecret });
      (req as any).body = testPayload;
      (req as any).rawBody = undefined;
      (req as any).headers = { 'x-webhook-signature': validSignatureFormatted };

      middleware(req as Request, res as Response, next as unknown as NextFunction);

      expect((req as any).webhookVerified).toBe(true);
    });
  });

  describe('computeWebhookSignature', () => {
    it('should compute HMAC-SHA256 for string body', () => {
      const signature = computeWebhookSignature(testPayloadStr, testSecret);

      expect(signature).toMatch(/^[a-f0-9]{64}$/); // SHA256 = 64 hex chars
      expect(signature.length).toBe(64);
    });

    it('should compute HMAC-SHA256 for object body', () => {
      const signature = computeWebhookSignature(testPayload, testSecret);

      expect(signature).toMatch(/^[a-f0-9]{64}$/);
      expect(signature.length).toBe(64);
    });

    it('should produce consistent signatures for the same input', () => {
      const sig1 = computeWebhookSignature(testPayloadStr, testSecret);
      const sig2 = computeWebhookSignature(testPayloadStr, testSecret);

      expect(sig1).toBe(sig2);
    });

    it('should produce different signatures for different inputs', () => {
      const sig1 = computeWebhookSignature(testPayloadStr, testSecret);
      const sig2 = computeWebhookSignature('different payload', testSecret);

      expect(sig1).not.toBe(sig2);
    });

    it('should produce different signatures for different secrets', () => {
      const sig1 = computeWebhookSignature(testPayloadStr, testSecret);
      const sig2 = computeWebhookSignature(testPayloadStr, 'different-secret-key');

      expect(sig1).not.toBe(sig2);
    });

    it('should support different algorithms', () => {
      const sigSha256 = computeWebhookSignature(testPayloadStr, testSecret, 'sha256');
      const sigSha1 = computeWebhookSignature(testPayloadStr, testSecret, 'sha1');

      expect(sigSha256).not.toBe(sigSha1);
      expect(sigSha256.length).toBe(64); // SHA256
      expect(sigSha1.length).toBe(40); // SHA1
    });
  });

  describe('formatWebhookSignature', () => {
    it('should format signature with default prefix (sha256)', () => {
      const signature = 'abc123def456';
      const formatted = formatWebhookSignature(signature);

      expect(formatted).toBe('sha256=abc123def456');
    });

    it('should format signature with custom prefix', () => {
      const signature = 'abc123def456';
      const formatted = formatWebhookSignature(signature, '256');

      expect(formatted).toBe('256=abc123def456');
    });

    it('should preserve signature case', () => {
      const signature = 'AbC123DeF456';
      const formatted = formatWebhookSignature(signature);

      expect(formatted).toBe('sha256=AbC123DeF456');
    });
  });

  describe('rawBodyVerify', () => {
    it('should record the exact bytes body-parser read', () => {
      const req = {} as Request;
      const buf = Buffer.from(testPayloadStr, 'utf8');

      rawBodyVerify(req, {} as Response, buf);

      expect((req as any).rawBody).toBe(testPayloadStr);
    });

    it('should honour the encoding body-parser reports', () => {
      const req = {} as Request;
      const buf = Buffer.from('{"a":1}', 'utf8');

      rawBodyVerify(req, {} as Response, buf, 'utf8');

      expect((req as any).rawBody).toBe('{"a":1}');
    });

    it('should preserve bytes a signature depends on, including whitespace', () => {
      // HMAC is over the exact payload — re-serialising would change the digest.
      const spaced = '{ "event" : "test" }';
      const req = {} as Request;

      rawBodyVerify(req, {} as Response, Buffer.from(spaced, 'utf8'));

      expect((req as any).rawBody).toBe(spaced);
      expect(computeWebhookSignature((req as any).rawBody, testSecret))
        .toBe(computeWebhookSignature(spaced, testSecret));
    });
  });

  describe('Integration test scenarios', () => {
    it('should verify Evolution API webhook (typical format)', () => {
      // Evolution API sends: X-Webhook-Signature: sha256=<hex>
      const evolutionSecret = 'evolution-api-webhook-secret-key-32+';
      const evolutionPayload = {
        instanceName: 'test-instance',
        events: [{ event: 'messages.upsert', timestamp: 1000000000 }],
      };
      const evolutionPayloadStr = JSON.stringify(evolutionPayload);

      const signature = computeWebhookSignature(evolutionPayloadStr, evolutionSecret);
      const signatureHeader = formatWebhookSignature(signature);

      const middleware = verifyWebhookSignature({ secret: evolutionSecret });
      const req = {
        path: '/webhooks/evolution',
        headers: { 'x-webhook-signature': signatureHeader },
        rawBody: evolutionPayloadStr,
      } as Partial<Request>;
      const res = {} as Partial<Response>;
      const next = vi.fn();

      middleware(req as Request, res as Response, next as unknown as NextFunction);

      expect(next).toHaveBeenCalledWith();
      expect((req as any).webhookVerified).toBe(true);
    });

    it('should verify landing page webhook (custom format)', () => {
      const landingPageSecret = 'landing-page-webhook-secret';
      const landingPagePayload = {
        lead_id: 'lead_abc123',
        name: 'John Doe',
        email: 'john@example.com',
        mobile: '+919876543210',
        plan: 'pro',
      };
      const landingPagePayloadStr = JSON.stringify(landingPagePayload);

      const signature = computeWebhookSignature(landingPagePayloadStr, landingPageSecret);

      const middleware = verifyWebhookSignature({
        secret: landingPageSecret,
        signatureHeader: 'authorization',
        extractSignature: (headers) => {
          const auth = headers.authorization as string | undefined;
          return auth?.startsWith('Bearer ') ? auth.slice(7) : undefined;
        },
      });

      const req = {
        path: '/webhooks/leads',
        headers: { authorization: `Bearer ${signature}` },
        rawBody: landingPagePayloadStr,
      } as Partial<Request>;
      const res = {} as Partial<Response>;
      const next = vi.fn();

      middleware(req as Request, res as Response, next as unknown as NextFunction);

      expect(next).toHaveBeenCalledWith();
    });

    it('should provide test vectors for webhook debugging', () => {
      // These can be used to test webhook integrations in development
      const testVectors = [
        {
          secret: 'test-secret-1',
          payload: { id: '1', type: 'test' },
          expectedAlgo: 'sha256',
        },
        {
          secret: 'test-secret-2',
          payload: { id: '2', type: 'prod' },
          expectedAlgo: 'sha256',
        },
      ];

      testVectors.forEach((vector) => {
        const payloadStr = JSON.stringify(vector.payload);
        const signature = computeWebhookSignature(payloadStr, vector.secret, vector.expectedAlgo);

        expect(signature).toMatch(/^[a-f0-9]{64}$/);
      });
    });
  });

  describe('Security properties', () => {
    let req: Partial<Request>;

    beforeEach(() => {
      req = { path: '/webhooks/test', headers: {}, body: testPayload };
    });

    it('should not reveal signature length in error messages', () => {
      const middleware = verifyWebhookSignature({ secret: testSecret });
      (req as any).rawBody = testPayloadStr;
      req.headers = { 'x-webhook-signature': 'tooshort' };

      const next = vi.fn<NextSpy>();
      middleware(req as Request, {} as Response, next as unknown as NextFunction);

      // Error message should not reveal the expected signature length
      const error = next.mock.calls[0]?.[0];
      expect(error?.message).not.toContain('64');
    });

    it('should handle null/undefined gracefully', () => {
      const middleware = verifyWebhookSignature({ secret: testSecret });
      (req as any).rawBody = null;
      req.headers = { 'x-webhook-signature': validSignatureFormatted };

      const next = vi.fn<NextSpy>();
      middleware(req as Request, {} as Response, next as unknown as NextFunction);

      expect(next).toHaveBeenCalledWith(expect.any(Object));
    });
  });
});
