import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import express from 'express';
import type { Express } from 'express';
import { createApp } from '../../src/app.js';
import { closeQueues } from '../../src/lib/queue.js';
import { redis } from '../../src/lib/redis.js';
import { rawBodyVerify, computeWebhookSignature } from '../../src/middleware/webhookVerify.middleware.js';

/**
 * Regression guard for a whole-API outage.
 *
 * Capturing the raw body in a middleware mounted ahead of express.json() —
 * req.setEncoding('utf8') plus draining 'data' events — made body-parser throw
 * "stream encoding should not be set" on *every* request with a JSON body.
 * Login, client creation, template saves and generation all returned 500 while
 * GET routes kept working, so health checks stayed green.
 *
 * These tests drive real POSTs through the actual app stack. Unit tests over
 * hand-built req objects cannot catch this class of failure.
 */
describe('JSON body parsing through the full app stack', () => {
  let app: Express;

  beforeAll(() => {
    app = createApp();
  });

  // Importing the app connects Redis (top-level await in lib/redis.ts) and
  // constructs BullMQ queues. Left open, those handles keep the vitest worker
  // alive past the run and it gets killed — taking this file's results with it.
  afterAll(async () => {
    await closeQueues().catch(() => {});
    if (typeof (redis as any).quit === 'function') await (redis as any).quit().catch(() => {});
  });

  it('should parse a JSON body instead of 500ing in body-parser', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'wrong-password' });

    // Any auth verdict is fine — what must not happen is a body-parser 500.
    expect(res.status).not.toBe(500);
    expect([400, 401, 403, 422]).toContain(res.status);
  });

  it('should reach the route handler with the parsed body', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com' }); // password missing

    // A validation complaint proves the handler saw a parsed body.
    expect(res.status).not.toBe(500);
    expect(res.body).toBeDefined();
  });

  it('should still reject malformed JSON with 400, not 500', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "broken"');

    expect(res.status).toBe(400);
  });

  it('should leave GET routes working', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
  });
});

describe('rawBodyVerify preserves bytes for webhook signatures', () => {
  it('should expose the exact payload express.json() parsed', async () => {
    const secret = 'test-webhook-secret-key-minimum-32-chars';
    const probe = express();
    probe.use(express.json({ verify: rawBodyVerify }));
    probe.post('/echo', (req, res) => {
      res.json({
        rawBody: (req as any).rawBody,
        parsed: req.body,
        signature: computeWebhookSignature((req as any).rawBody ?? '', secret),
      });
    });

    // Deliberately odd spacing: signing a re-serialised body would change the
    // digest and every inbound webhook would fail verification.
    const payload = '{ "event" : "messages.upsert" ,  "id" : 7 }';

    const res = await request(probe)
      .post('/echo')
      .set('Content-Type', 'application/json')
      .send(payload);

    expect(res.status).toBe(200);
    expect(res.body.rawBody).toBe(payload);
    expect(res.body.parsed).toEqual({ event: 'messages.upsert', id: 7 });
    expect(res.body.signature).toBe(computeWebhookSignature(payload, secret));
  });
});
