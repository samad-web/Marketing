import { Router } from 'express';
import multer from 'multer';
import {
  requireAuth, requireRole, requireClientAccess, wrap,
  authLimiter, generateLimiter, syncLimiter, webhookLimiter, oauthLimiter,
} from '../middleware/index.js';
import { verifyWebhookSignature } from '../middleware/webhookVerify.middleware.js';
import { env } from '../config/env.js';
import * as auth from '../controllers/auth.controller.js';
import * as clients from '../controllers/clients.controller.js';
import * as gen from '../controllers/generate.controller.js';
import * as posters from '../controllers/posters.controller.js';
import * as misc from '../controllers/misc.controller.js';
import * as assets from '../controllers/assets.controller.js';
import * as webhooks from '../controllers/webhooks.controller.js';
import * as inspirations from '../controllers/inspiration.controller.js';
import { brandProfileController } from '../controllers/ai/brand-profile.controller.js';
import { industryController, presetController } from '../controllers/ai/industry.controller.js';
import { promptController } from '../controllers/ai/prompt.controller.js';
import { styleController } from '../controllers/ai/style.controller.js';
import { compositionController } from '../controllers/ai/composition.controller.js';
import { qualityValidationController } from '../controllers/ai/quality-validation.controller.js';
import { brandOverlayController } from '../controllers/ai/brand-overlay.controller.js';
import { aiReviewController } from '../controllers/ai/ai-review.controller.js';
import { learningEngineController } from '../controllers/ai/learning-engine.controller.js';
import * as approvalController from '../controllers/approval.controller.js';
import * as brandKitController from '../controllers/brand-kit.controller.js';
import * as contentCalendarController from '../controllers/content-calendar.controller.js';
import * as bulkGeneratorController from '../controllers/bulk-generator.controller.js';
import { brandKitEnhancedController } from '../controllers/brand-kit-enhanced.controller.js';
import { qualityTrackerController } from '../controllers/quality-tracker.controller.js';
import { smartCalendarEnhancedController } from '../controllers/smart-calendar-enhanced.controller.js';
import { promptTemplatesController } from '../controllers/prompt-templates.controller.js';
import { jobQueueController } from '../controllers/job-queue.controller.js';
import { orchestratorController } from '../controllers/brand-memory-orchestrator.controller.js';
import memoryExplorerRouter from '../controllers/memory-explorer.controller.js';
import { aiAnalyticsController } from '../controllers/ai/ai-analytics.controller.js';
import { aiCopilotController } from '../controllers/ai/ai-copilot.controller.js';

const upload = multer({ limits: { fileSize: 10 * 1024 * 1024 }, storage: multer.memoryStorage() });
export const api = Router();

/* ---- auth ---- */
api.post('/auth/login', authLimiter, wrap(auth.login));
api.get('/auth/me', requireAuth, wrap(auth.me));

/* ---- inbound webhooks (external systems; secured by HMAC-SHA256 signature) ---- */
// Webhook signature verification middleware
const verifyWebhook = verifyWebhookSignature({ secret: env.webhookSecret });

api.post('/webhooks/clients', webhookLimiter, verifyWebhook, wrap(webhooks.createClient));
// Landing-page lead onboarding (app.evokz.in): { lead_id, name, email, mobile, plan, created_at }
api.post('/webhooks/leads', webhookLimiter, verifyWebhook, wrap(webhooks.onboardLead));

/* ---- public image serving (no auth required for img tags) ---- */
api.get('/files/:posterId', wrap(posters.serveFile));
api.get('/clients/:id/posters/:posterId/view', wrap(posters.viewPoster));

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
// Rate limited to 10 requests per 15 minutes to prevent DoS attacks
api.get('/clients/oauth/google/callback', oauthLimiter, wrap(clients.oauthCallback));

// everything below scoped to a client the user can access
const c = Router({ mergeParams: true });
api.use('/clients/:id', requireAuth, requireClientAccess, c);

c.patch('/', requireAuth, wrap(clients.update));
c.post('/archive', requireAuth, requireRole('Admin'), wrap(clients.archive));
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
c.post('/poster-sets/:setId/reset', wrap(posters.resetSetSchedule));
c.post('/poster-sets/:setId/send-now', wrap(posters.sendSetNow));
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

/* ---- PHASE 1 MODULES ---- */

/* ---- Approval Workflow ---- */
c.get('/approvals', wrap(approvalController.getApprovalQueue));
c.get('/approvals/:approvalId', wrap(approvalController.getApproval));
c.get('/approvals/:approvalId/context', wrap(approvalController.getApprovalContext));
c.post('/approvals/:approvalId/approve', wrap(approvalController.approveContent));
c.post('/approvals/:approvalId/reject', wrap(approvalController.rejectContent));
c.post('/approvals/:approvalId/reopen', wrap(approvalController.reopenApproval));
c.post('/approvals/:approvalId/comments', wrap(approvalController.addComment));
c.post('/approvals/:approvalId/publish', wrap(approvalController.publishContent));
c.get('/approvals/history/all', wrap(approvalController.getApprovalHistory));
c.get('/approvals/stats/pending', wrap(approvalController.getPendingCount));
c.get('/approvals/stats/analytics', wrap(approvalController.getApprovalAnalytics));

/* ---- Brand Kit (Module 2) ---- */
c.get('/brand-kit', wrap(brandKitController.getBrandKitSummary));

// Brand Assets
c.post('/brand-kit/assets', wrap(brandKitController.createBrandAsset));
c.get('/brand-kit/assets', wrap(brandKitController.getBrandAssets));
c.patch('/brand-kit/assets/:assetId', wrap(brandKitController.updateBrandAsset));
c.delete('/brand-kit/assets/:assetId', wrap(brandKitController.deleteBrandAsset));

// Color Palettes
c.post('/brand-kit/colors', wrap(brandKitController.createColorPalette));
c.get('/brand-kit/colors', wrap(brandKitController.getColorPalettes));
c.patch('/brand-kit/colors/:paletteId', wrap(brandKitController.updateColorPalette));

// Font Configurations
c.post('/brand-kit/fonts', wrap(brandKitController.createFontConfiguration));
c.get('/brand-kit/fonts', wrap(brandKitController.getFontConfigurations));
c.patch('/brand-kit/fonts/:configId', wrap(brandKitController.updateFontConfiguration));

// Tone of Voice
c.post('/brand-kit/tone', wrap(brandKitController.createToneOfVoice));
c.get('/brand-kit/tone', wrap(brandKitController.getToneOfVoice));
c.patch('/brand-kit/tone', wrap(brandKitController.updateToneOfVoice));

// Company Info
c.post('/brand-kit/company', wrap(brandKitController.createOrUpdateCompanyInfo));
c.get('/brand-kit/company', wrap(brandKitController.getCompanyInfo));

/* ---- Smart Calendar (Module 4) ---- */
c.get('/calendar', wrap(contentCalendarController.getCalendar));
c.post('/calendar/create', wrap(contentCalendarController.getOrCreateCalendar));

// Scheduled Content
c.post('/calendar/schedule', wrap(contentCalendarController.scheduleContent));
c.get('/calendar/scheduled', wrap(contentCalendarController.getScheduledContent));
c.patch('/calendar/scheduled/:contentId', wrap(contentCalendarController.updateScheduledContent));
c.delete('/calendar/scheduled/:contentId', wrap(contentCalendarController.deleteScheduledContent));

// Recurring Posts
c.post('/calendar/recurring', wrap(contentCalendarController.createRecurringPost));
c.get('/calendar/recurring', wrap(contentCalendarController.getRecurringPosts));
c.patch('/calendar/recurring/:postId', wrap(contentCalendarController.updateRecurringPost));
c.delete('/calendar/recurring/:postId', wrap(contentCalendarController.deleteRecurringPost));

// Holiday Events
c.post('/calendar/holidays', wrap(contentCalendarController.createHolidayEvent));
c.get('/calendar/holidays', wrap(contentCalendarController.getHolidaysForMonth));

// Posting Time Metrics
c.post('/calendar/metrics', wrap(contentCalendarController.trackPostingTime));
c.get('/calendar/best-times', wrap(contentCalendarController.getBestPostingTimes));

/* ---- Bulk Generation (Module 5) ---- */
c.post('/bulk-generate', wrap(bulkGeneratorController.createBulkJob));
c.get('/bulk-generate/:jobId', wrap(bulkGeneratorController.getJobStatus));
c.get('/bulk-generate', wrap(bulkGeneratorController.getBulkJobs));
c.patch('/bulk-generate/:jobId/progress', wrap(bulkGeneratorController.updateJobProgress));
c.post('/bulk-generate/:jobId/fail', wrap(bulkGeneratorController.markJobFailed));
c.post('/bulk-generate/:jobId/complete', wrap(bulkGeneratorController.markJobComplete));
c.post('/bulk-generate/:jobId/resume', wrap(bulkGeneratorController.resumeJob));
c.post('/bulk-generate/:jobId/cancel', wrap(bulkGeneratorController.cancelJob));
c.get('/bulk-generate/pending/queue', wrap(bulkGeneratorController.getPendingJobs));

// Content Variations
c.post('/bulk-generate/variations', wrap(bulkGeneratorController.createVariation));
c.get('/bulk-generate/variations', wrap(bulkGeneratorController.getVariations));
c.patch('/bulk-generate/variations/:variationId/metrics', wrap(bulkGeneratorController.updateVariationMetrics));

// Analytics
c.get('/bulk-generate/stats/analytics', wrap(bulkGeneratorController.getGenerationStats));

/* ---- audit logs ---- */
c.get('/audit-logs', wrap(misc.listAuditLogs));
c.get('/audit-logs/entity', wrap(misc.getEntityAuditLog));
c.get('/audit-logs/user', wrap(misc.getUserAuditLog));
c.get('/audit-logs/summary', wrap(misc.getAuditSummary));
c.get('/audit-logs/export', wrap(misc.exportAuditLog));

/* ---- AI Generation: Brand Profile ---- */
c.post('/ai/brand-profile', wrap(brandProfileController.create));
c.get('/ai/brand-profile', wrap(brandProfileController.get));
c.patch('/ai/brand-profile', wrap(brandProfileController.update));
c.delete('/ai/brand-profile', wrap(brandProfileController.delete));
c.post('/ai/brand-profile/generate-ai', wrap(brandProfileController.generateAI));

/* ---- AI Generation: Industry & Presets ---- */
api.get('/ai/v1/industries', requireAuth, wrap(industryController.listIndustries));
api.post('/ai/v1/industries/detect', requireAuth, wrap(industryController.detectIndustry));
api.get('/ai/v1/industries/:industryId/presets', requireAuth, wrap(industryController.getIndustryPresets));

api.get('/ai/v1/styles', requireAuth, wrap(presetController.listStyles));
api.get('/ai/v1/styles/:styleId', requireAuth, wrap(presetController.getStyle));

api.get('/ai/v1/compositions', requireAuth, wrap(presetController.listCompositions));
api.get('/ai/v1/compositions/:compositionId', requireAuth, wrap(presetController.getComposition));

/* ---- AI Generation: Prompt Optimization ---- */
c.post('/ai/prompt/optimize', wrap(promptController.optimizePrompt));
c.post('/ai/prompt/system-prompt', wrap(promptController.buildSystemPrompt));
api.post('/ai/v1/prompt/validate', requireAuth, wrap(promptController.validatePrompt));

/* ---- AI Generation: Style Engine ---- */
api.get('/ai/v1/styles', requireAuth, wrap(styleController.listStyles));
api.get('/ai/v1/styles/:styleId', requireAuth, wrap(styleController.getStyle));
api.post('/ai/v1/styles/validate', requireAuth, wrap(styleController.validateStyle));
api.post('/ai/v1/styles/:styleId/apply', requireAuth, wrap(styleController.applyStyle));
c.post('/ai/styles/recommend', wrap(styleController.recommendStyles));
api.get('/ai/v1/styles/industries/:industry', requireAuth, wrap(styleController.getStylesForIndustry));
api.post('/ai/v1/styles/compare', requireAuth, wrap(styleController.compareStyles));
c.post('/ai/styles/create', wrap(styleController.createCustomStyle));
api.get('/ai/v1/styles/:styleId/metadata', requireAuth, wrap(styleController.getStyleMetadata));

/* ---- AI Generation: Composition Engine ---- */
api.get('/ai/v1/compositions', requireAuth, wrap(compositionController.listCompositions));
api.get('/ai/v1/compositions/:compositionId', requireAuth, wrap(compositionController.getComposition));
api.post('/ai/v1/compositions/validate', requireAuth, wrap(compositionController.validateComposition));
api.post('/ai/v1/compositions/:compositionId/apply', requireAuth, wrap(compositionController.applyComposition));
api.get('/ai/v1/compositions/aspect-ratio/:aspectRatio', requireAuth, wrap(compositionController.getCompositionForAspectRatio));
c.post('/ai/compositions/recommend', wrap(compositionController.recommendCompositions));
api.get('/ai/v1/compositions/:compositionId/preview', requireAuth, wrap(compositionController.getCompositionPreview));
api.get('/ai/v1/aspect-ratios', requireAuth, wrap(compositionController.listAspectRatios));
api.get('/ai/v1/aspect-ratios/:aspectRatio', requireAuth, wrap(compositionController.getAspectRatioDetails));
api.post('/ai/v1/aspect-ratios/responsive-size', requireAuth, wrap(compositionController.calculateResponsiveSize));

/* ---- AI Generation: Quality Validation ---- */
api.post('/ai/v1/validation/validate-image', requireAuth, wrap(qualityValidationController.validateImage));
api.post('/ai/v1/validation/validate-batch', requireAuth, wrap(qualityValidationController.validateImageBatch));
api.post('/ai/v1/validation/report', requireAuth, wrap(qualityValidationController.getValidationReport));

/* ---- AI Generation: Brand Overlay ---- */
api.post('/ai/v1/overlay/apply', requireAuth, wrap(brandOverlayController.applyOverlay));
api.post('/ai/v1/overlay/validate', requireAuth, wrap(brandOverlayController.validateElements));
api.post('/ai/v1/overlay/preview', requireAuth, wrap(brandOverlayController.getOverlayPreview));

/* ---- AI Generation: AI Review ---- */
api.post('/ai/v1/review/poster', requireAuth, wrap(aiReviewController.reviewPoster));
api.post('/ai/v1/review/quick', requireAuth, wrap(aiReviewController.quickReview));
api.post('/ai/v1/review/batch', requireAuth, wrap(aiReviewController.batchReview));

/* ---- AI Generation: Learning Engine ---- */
api.post('/ai/v1/learning/feedback', requireAuth, wrap(learningEngineController.recordFeedback));
api.get('/ai/v1/learning/styles', requireAuth, wrap(learningEngineController.getStylePreferences));
api.get('/ai/v1/learning/compositions', requireAuth, wrap(learningEngineController.getCompositionInsights));
api.get('/ai/v1/learning/prompts', requireAuth, wrap(learningEngineController.getPromptPatterns));
api.get('/ai/v1/learning/colors', requireAuth, wrap(learningEngineController.getColorPreferences));
api.get('/ai/v1/learning/insights', requireAuth, wrap(learningEngineController.getLatestInsights));
api.get('/ai/v1/learning/insights-by-type', requireAuth, wrap(learningEngineController.getInsightsByType));
api.get('/ai/v1/learning/trends', requireAuth, wrap(learningEngineController.getPerformanceTrends));

/* ---- ENHANCED FEATURES (Phase 2) ---- */

/* ---- Brand Kit Enhanced: Versioning & History ---- */
c.get('/brand-kit/history', wrap(brandKitEnhancedController.getHistory));
c.post('/brand-kit/versions', wrap(brandKitEnhancedController.createVersion));
c.get('/brand-kit/versions', wrap(brandKitEnhancedController.getVersions));
c.post('/brand-kit/versions/:versionId/restore', wrap(brandKitEnhancedController.restoreVersion));
c.post('/brand-kit/validate', wrap(brandKitEnhancedController.validateBrandKit));
c.get('/brand-kit/summary', wrap(brandKitEnhancedController.getSummary));

/* ---- Quality Tracking & Trending ---- */
c.get('/quality/trends/:metric', wrap(qualityTrackerController.getQualityTrend));
c.get('/quality/distribution', wrap(qualityTrackerController.getQualityDistribution));
c.get('/quality/by-method', wrap(qualityTrackerController.getQualityByMethod));
c.get('/quality/lowest', wrap(qualityTrackerController.getLowestQuality));
c.get('/quality/recommendations', wrap(qualityTrackerController.getRecommendations));
c.get('/quality/report', wrap(qualityTrackerController.generateReport));
c.post('/quality/record', wrap(qualityTrackerController.recordMetrics));

/* ---- Smart Calendar Enhanced: AI Recommendations & Holidays ---- */
c.get('/calendar/optimal-times', wrap(smartCalendarEnhancedController.getOptimalTimes));
c.get('/calendar/holiday-suggestions', wrap(smartCalendarEnhancedController.getHolidaySuggestions));
c.get('/calendar/content-gaps', wrap(smartCalendarEnhancedController.analyzeContentGaps));
c.post('/calendar/optimize/:posterSetId', wrap(smartCalendarEnhancedController.optimizeSchedule));

/* ---- Prompt Template Library & Cost Estimation ---- */
c.get('/prompts/templates', wrap(promptTemplatesController.getTemplates));
c.get('/prompts/industry-templates/:industry', wrap(promptTemplatesController.getIndustryTemplates));
c.get('/prompts/top', wrap(promptTemplatesController.getTopTemplates));
c.post('/prompts/templates', wrap(promptTemplatesController.createTemplate));
c.post('/prompts/templates/:templateId/metrics', wrap(promptTemplatesController.updateMetrics));
c.post('/prompts/save-successful', wrap(promptTemplatesController.saveSuccessful));
api.post('/prompts/estimate-cost', requireAuth, wrap(promptTemplatesController.estimateCost));
c.post('/prompts/estimate-bulk-cost', wrap(promptTemplatesController.estimateBulkCost));

/* ---- Job Queue Management: Persistence & Recovery ---- */
c.get('/jobs', wrap(jobQueueController.getClientJobs));
api.get('/jobs/:jobId', requireAuth, wrap(jobQueueController.getJob));
c.post('/jobs', wrap(jobQueueController.createJob));
c.patch('/jobs/:jobId/progress', wrap(jobQueueController.updateProgress));
c.post('/jobs/:jobId/pause', wrap(jobQueueController.pauseJob));
c.post('/jobs/:jobId/resume', wrap(jobQueueController.resumeJob));
c.post('/jobs/:jobId/cancel', wrap(jobQueueController.cancelJob));
c.post('/jobs/:jobId/record-success', wrap(jobQueueController.recordSuccess));
c.post('/jobs/:jobId/record-failure', wrap(jobQueueController.recordFailure));
api.get('/jobs/queue/length', requireAuth, wrap(jobQueueController.getQueueLength));
c.get('/jobs/can-start/:maxConcurrent', wrap(jobQueueController.canStartJob));
api.post('/jobs/archive', requireAuth, requireRole('Admin'), wrap(jobQueueController.archiveOldJobs));

/* ---- PHASE 3: Brand Memory & AI Intelligence (Chunk 1) ---- */

/* ---- Brand Memory Orchestrator — Core Testing Endpoints ---- */
c.post('/ai/orchestrator/generate', wrap(orchestratorController.generateWithMemory));
c.post('/ai/orchestrator/generation/:contextId/outcome', wrap(orchestratorController.recordOutcome));
c.get('/ai/orchestrator/status', wrap(orchestratorController.getStatus));

/* ---- PHASE 3: Learning & Memory Management (Chunk 2 & 3) ---- */
c.use(memoryExplorerRouter);

/* ---- PHASE 9: AI Analytics Dashboard ---- */
c.get('/analytics/dashboard', wrap(aiAnalyticsController.getExecutiveDashboard));
c.get('/analytics/generations', wrap(aiAnalyticsController.getGenerationAnalytics));
c.get('/analytics/memory', wrap(aiAnalyticsController.getBrandMemoryAnalytics));
c.get('/analytics/prompts', wrap(aiAnalyticsController.getPromptAnalytics));
c.get('/analytics/quality', wrap(aiAnalyticsController.getQualityAnalytics));
c.get('/analytics/learning', wrap(aiAnalyticsController.getLearningAnalytics));
c.get('/analytics/cost', wrap(aiAnalyticsController.getCostAnalytics));
c.get('/analytics/performance', wrap(aiAnalyticsController.getPerformanceAnalytics));
c.get('/analytics/pipeline-health', wrap(aiAnalyticsController.getPipelineHealth));
c.get('/analytics/recommendations', wrap(aiAnalyticsController.getRecommendations));

/* ---- PHASE 10: AI Copilot ---- */
c.post('/copilot/:clientId/message', wrap(aiCopilotController.processMessage));
c.post('/copilot/:clientId/generate-content', wrap(aiCopilotController.generateContent));
c.post('/copilot/:clientId/analyse-prompt', wrap(aiCopilotController.analysePrompt));
c.post('/copilot/:clientId/check-alignment', wrap(aiCopilotController.checkBrandAlignment));
c.post('/copilot/:clientId/improve-content', wrap(aiCopilotController.improveContent));
c.get('/copilot/:clientId/recommendations', wrap(aiCopilotController.getRecommendations));
