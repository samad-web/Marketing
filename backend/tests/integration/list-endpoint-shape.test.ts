import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../../src/app.js';
import { signToken } from '../../src/lib/auth.js';
import { closeQueues } from '../../src/lib/queue.js';
import { redis } from '../../src/lib/redis.js';

/**
 * Contract guard for list endpoints.
 *
 * The UI's api client types these as plain arrays (`Promise<SocialFormatDTO[]>`)
 * and calls .map()/.filter() straight on the response. Every time one of these
 * handlers has been "improved" into a { items, pagination } envelope, the page
 * consuming it has died with "x.map is not a function" — the clients list, the
 * templates page, assets, inspiration categories, and most recently AI Studio
 * via /social-formats. Assert the shape so the next one fails here instead.
 */
describe('list endpoints return bare arrays', () => {
  let app: Express;
  let token: string;

  beforeAll(() => {
    app = createApp();
    token = signToken({ id: 'test-user', email: 'test@example.com', role: 'Admin' } as any);
  });

  afterAll(async () => {
    await closeQueues().catch(() => {});
    if (typeof (redis as any).quit === 'function') await (redis as any).quit().catch(() => {});
  });

  // Endpoints the frontend api client declares as returning T[].
  const arrayEndpoints = ['/api/clients', '/api/social-formats', '/api/inspirations/categories'];

  for (const path of arrayEndpoints) {
    it(`${path} responds with an array, not a pagination envelope`, async () => {
      const res = await request(app).get(path).set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      // The envelope regression looks exactly like this — catch it explicitly.
      expect(res.body).not.toHaveProperty('items');
      expect(res.body).not.toHaveProperty('pagination');
    });
  }

  it('should let a consumer call .map() on the formats response', async () => {
    const res = await request(app)
      .get('/api/social-formats')
      .set('Authorization', `Bearer ${token}`);

    // Mirrors AiStudioInner: `formats.map((f) => [f.id, f])`.
    expect(() => (res.body as any[]).map((f) => f?.id)).not.toThrow();
  });
});
