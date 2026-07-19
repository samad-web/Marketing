import { Router } from 'express';
import multer from 'multer';
import {
  requireAuth, requireRole, requireClientAccess, requireWebhookSecret, wrap,
  authLimiter, generateLimiter, syncLimiter, webhookLimiter,
} from '../middleware/index.js';
import { createRateLimitMiddleware } from '../middleware/rate-limit.js';
import * as auth from '../controllers/auth.controller.js';
import * as clients from '../controllers/clients.controller.js';
import * as gen from '../controllers/generate.controller.js';
import * as posters from '../controllers/posters.controller.js';
import * as misc from '../controllers/misc.controller.js';
import * as assets from '../controllers/assets.controller.js';
import * as webhooks from '../controllers/webhooks.controller.js';
import * as inspirations from '../controllers/inspiration.controller.js';

const upload = multer({ limits: { fileSize: 10 * 1024 * 1024 }, storage: multer.memoryStorage() });
export const api = Router();

// Rate limiters
const oauthRateLimiter = createRateLimitMiddleware({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyPrefix: 'rl:oauth',
});

/* ---- auth ---- */
api.post('/auth/login', authLimiter, wrap(auth.login));
api.get('/auth/me', requireAuth, wrap(auth.me));

/* ---- inbound webhooks (external systems; secured by a shared secret) ---- */
api.post('/webhooks/clients', webhookLimiter, requireWebhookSecret, wrap(webhooks.createClient));
// Landing-page lead onboarding (app.evokz.in): { lead_id, name, email, mobile, plan, created_at }
api.post('/webhooks/leads', webhookLimiter, requireWebhookSecret, wrap(webhooks.onboardLead));

/* ---- global admin / system ---- */
api.get('/social-formats', requireAuth, wrap(misc.listFormats));
api.post('/social-formats', requireAuth, requireRole('Admin'), wrap(misc.createFormat));
api.patch('/social-formats/:formatId', requireAuth, requireRole('Admin'), wrap(misc.updateFormat));
api.get('/users', requireAuth, requireRole('Admin'), wrap(misc.listUsers));
api.get('/health', wrap(misc.health));
api.get('/stats', requireAuth, wrap(misc.stats));

/* ---- inspiration library (global; shared across clients) ---- */
api.get('/inspirations/categories', requireAuth, wrap(inspirations.listCategories));
api.post('/inspirations/categories', requireAuth, requireRole('Admin', 'Editor'), wrap(inspirations.createCategory));
api.get('/inspirations/categories/:categoryId', requireAuth, wrap(inspirations.getCategory));
api.patch('/inspirations/categories/:categoryId', requireAuth, requireRole('Admin', 'Editor'), wrap(inspirations.updateCategory));
api.delete('/inspirations/categories/:categoryId', requireAuth, requireRole('Admin'), wrap(inspirations.deleteCategory));
api.post('/inspirations/categories/:categoryId/images', requireAuth, requireRole('Admin', 'Editor'), upload.single('file'), wrap(inspirations.uploadImage));
api.delete('/inspirations/images/:inspirationId', requireAuth, requireRole('Admin', 'Editor'), wrap(inspirations.deleteImage));

/* ---- clients ---- */
api.get('/clients', requireAuth, wrap(clients.list));
api.post('/clients', requireAuth, requireRole('Admin'), wrap(clients.create));

// OAuth callback is hit by Google (no bearer); validated via state param.
api.get('/clients/oauth/google/callback', oauthRateLimiter, wrap(clients.oauthCallback));

// everything below scoped to a client the user can access
const c = Router({ mergeParams: true });
api.use('/clients/:id', requireAuth, requireClientAccess, c);

c.patch('/', wrap(clients.update));
c.post('/archive', requireRole('Admin'), wrap(clients.archive));
c.get('/overview', wrap(clients.overview));

c.post('/test-evolution', wrap(clients.testEvolution));
c.post('/test-sheet', wrap(clients.testSheet));
c.post('/test-drive', wrap(clients.testDrive));
c.get('/oauth/google/start', wrap(clients.oauthStart));

c.post('/sync', syncLimiter, wrap(clients.sync));
c.get('/sync-logs', wrap(clients.syncLogs));

c.post('/generate', generateLimiter, wrap(gen.generate));
c.post('/generate/ai', generateLimiter, wrap(gen.aiGenerate));
c.post('/generate/inspiration', generateLimiter, wrap(gen.inspirationGenerate));
c.post('/generate/preview', generateLimiter, wrap(gen.preview));
c.post('/generate/cancel', wrap(gen.cancelGeneration));
c.post('/generate/retry-formats', wrap(gen.retryFailedFormats));
c.get('/generate/progress', gen.progress);

c.get('/recipients', wrap(misc.listRecipients));
c.post('/recipients', wrap(misc.createRecipient));
c.post('/recipients/bulk', upload.none(), wrap(misc.bulkRecipients));
c.patch('/recipients/:recipientId', wrap(misc.updateRecipient));
c.delete('/recipients/:recipientId', wrap(misc.deleteRecipient));

c.get('/templates', wrap(misc.listTemplates));
c.post('/templates', wrap(misc.createTemplate));
c.patch('/templates/:templateId', wrap(misc.updateTemplate));

c.get('/posters', wrap(posters.listSets));
c.post('/posters/bulk-download', wrap(posters.bulkDownload));
c.get('/posters/:posterId/download', wrap(posters.downloadPoster));
c.post('/posters/:posterId/send-now', wrap(posters.sendNow));

c.get('/poster-sets/:setId', wrap(posters.getSet));
c.patch('/poster-sets/:setId/schedule', wrap(posters.updateSetSchedule));
c.get('/poster-sets/:setId/download', wrap(posters.downloadSet));
c.delete('/poster-sets/:setId', wrap(posters.deleteSet));

c.get('/schedule', wrap(misc.getSchedule));
c.patch('/schedule', wrap(misc.updateSchedule));

/* ---- Drive assets: view + upload + scheduled send (the new workflow) ---- */
c.get('/assets', wrap(assets.listAssets));
c.post('/assets/sync', syncLimiter, wrap(assets.syncAssets));
c.post('/assets/upload', upload.single('file'), wrap(assets.uploadAsset));
c.delete('/assets/:assetId', wrap(assets.deleteAsset));

c.get('/asset-schedules', wrap(assets.listAssetSchedules));
c.post('/asset-schedules', wrap(assets.createAssetSchedule));
c.delete('/asset-schedules/:scheduleId', wrap(assets.deleteAssetSchedule));

/* sheet rows — read + write from the app */
c.get('/sheet/rows', wrap(assets.sheetRows));
c.put('/sheet/rows', wrap(assets.updateSheet));

c.get('/logs', wrap(misc.listLogs));

/* ---- audit logs ---- */
c.get('/audit-logs', wrap(misc.listAuditLogs));
c.get('/audit-logs/entity', wrap(misc.getEntityAuditLog));
c.get('/audit-logs/user', wrap(misc.getUserAuditLog));
c.get('/audit-logs/summary', wrap(misc.getAuditSummary));
c.get('/audit-logs/export', wrap(misc.exportAuditLog));
