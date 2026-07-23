import type { Request, Response } from 'express';
import { z } from 'zod';
import { generateQueue } from '../lib/queue.js';
import { progressBus } from '../lib/events.js';
import { renderPoster } from '../services/image.service.js';
import { styleForTemplate, runAiGeneration, runInspirationGeneration } from '../services/generate.service.js';
import { aiConfigured } from '../services/ai-image.service.js';
import { formatRepo, clientRepo, templateRepo, posterSetRepo } from '../repositories/index.js';
import { badRequest, notFound, serviceUnavailable, conflict } from '../lib/errors.js';
import { withDeadline } from '../lib/timeout.js';
import { tryAcquireLock, releaseLock } from '../lib/distributed-lock.js';
import { requestCancellation } from '../lib/cancellation.js';
import { logger } from '../lib/logger.js';
import { logAuditEvent } from '../services/audit.service.js';
import type { SafeZone } from '@poster/shared';

const generateSchema = z.object({
  templateId: z.string(),
  formatIds: z.array(z.string()).min(1),
  rows: z.array(z.number()).optional(),
  rowHashes: z.array(z.string()).optional(),
  caption: z.string().optional(),
  frequency: z.enum(['once', 'daily', 'weekly', 'monthly', 'yearly']).optional(),
  waFormatId: z.string().optional(),
  mode: z.enum(['template', 'ai']).optional(),
  prompt: z.string().optional(),
});

/** Kick off a BullMQ generation job. */
export async function generate(req: Request, res: Response) {
  const client = await clientRepo.byId(req.params.id);
  if (!client) throw notFound('Client not found');
  const parsed = generateSchema.safeParse(req.body);
  if (!parsed.success) throw badRequest(parsed.error.message);

  // Acquire generation lock (30 minute TTL)
  const lockKey = `generation:${client.id}`;
  const lockToken = await tryAcquireLock(lockKey, 1800);
  if (!lockToken) {
    throw conflict('Generation already in progress for this client');
  }

  try {
    const job = await withDeadline(
      generateQueue.add('generate', { clientId: client.id, ...parsed.data }),
      3000,
      () => serviceUnavailable('Job queue unavailable — Redis is not running. Start Redis (or set REDIS_URL) and try again.', 'QUEUE_DOWN'),
    );
    logger.info('Generation job queued', { jobId: job.id, clientId: client.id });
    res.status(202).json({ jobId: job.id });
  } finally {
    // Always release the lock
    await releaseLock(lockKey, lockToken).catch(err => {
      logger.error('Failed to release generation lock', { lockKey, err: String(err) });
    });
  }
}

const aiGenerateSchema = z.object({
  prompt: z.string().min(1, 'Prompt is required'),
  formatIds: z.array(z.string()).min(1, 'Select at least one format'),
  caption: z.string().optional(),
  scheduledFor: z.string().optional(),
  frequency: z.enum(['once', 'daily', 'weekly', 'monthly', 'yearly']).optional(),
});

/** Standalone AI poster generation from a prompt. Runs inline (no queue/Redis). */
export async function aiGenerate(req: Request, res: Response) {
  const client = await clientRepo.byId(req.params.id);
  if (!client) throw notFound('Client not found');
  if (!aiConfigured()) throw serviceUnavailable('AI generation is not configured — set OPENAI_API_KEY in backend/.env.', 'AI_NOT_CONFIGURED');
  const parsed = aiGenerateSchema.safeParse(req.body);
  if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? 'Invalid request');

  // Acquire generation lock (30 minute TTL)
  const lockKey = `generation:${client.id}`;
  const lockToken = await tryAcquireLock(lockKey, 1800);
  if (!lockToken) {
    throw conflict('Generation already in progress for this client');
  }

  let when: Date | null = null;
  if (parsed.data.scheduledFor) {
    const d = new Date(parsed.data.scheduledFor);
    if (!Number.isNaN(d.getTime())) when = d;
  }

  try {
    const result = await runAiGeneration({
      clientId: client.id,
      prompt: parsed.data.prompt,
      formatIds: parsed.data.formatIds,
      caption: parsed.data.caption,
      scheduledFor: when,
      frequency: parsed.data.frequency,
    });
    logger.info('AI generation completed', { clientId: client.id });
    res.status(201).json(result);
  } catch (err) {
    // Surface the real reason (bad key, unverified org, rate limit) to the UI.
    throw badRequest(err instanceof Error ? err.message : 'AI generation failed', 'AI_FAILED');
  } finally {
    // Always release the lock
    await releaseLock(lockKey, lockToken).catch(err => {
      logger.error('Failed to release generation lock', { lockKey, err: String(err) });
    });
  }
}

const inspirationGenerateSchema = z.object({
  categoryId: z.string().min(1, 'Pick an inspiration category'),
  prompt: z.string().min(1, 'Prompt is required'),
  formatIds: z.array(z.string()).min(1, 'Select at least one format'),
  caption: z.string().optional(),
  scheduledFor: z.string().optional(),
  frequency: z.enum(['once', 'daily', 'weekly', 'monthly', 'yearly']).optional(),
});

/** Generate posters from an inspiration category (image-to-image). Inline, no queue. */
export async function inspirationGenerate(req: Request, res: Response) {
  const client = await clientRepo.byId(req.params.id);
  if (!client) throw notFound('Client not found');
  if (!aiConfigured()) throw serviceUnavailable('AI generation is not configured — set OPENAI_API_KEY in backend/.env.', 'AI_NOT_CONFIGURED');
  const parsed = inspirationGenerateSchema.safeParse(req.body);
  if (!parsed.success) throw badRequest(parsed.error.issues[0]?.message ?? 'Invalid request');

  // Acquire generation lock (30 minute TTL)
  const lockKey = `generation:${client.id}`;
  const lockToken = await tryAcquireLock(lockKey, 1800);
  if (!lockToken) {
    throw conflict('Generation already in progress for this client');
  }

  let when: Date | null = null;
  if (parsed.data.scheduledFor) {
    const d = new Date(parsed.data.scheduledFor);
    if (!Number.isNaN(d.getTime())) when = d;
  }

  try {
    const result = await runInspirationGeneration({
      clientId: client.id,
      categoryId: parsed.data.categoryId,
      prompt: parsed.data.prompt,
      formatIds: parsed.data.formatIds,
      caption: parsed.data.caption,
      scheduledFor: when,
      frequency: parsed.data.frequency,
    });
    logger.info('Inspiration generation completed', { clientId: client.id });
    res.status(201).json(result);
  } catch (err) {
    throw badRequest(err instanceof Error ? err.message : 'Inspiration generation failed', 'AI_FAILED');
  } finally {
    // Always release the lock
    await releaseLock(lockKey, lockToken).catch(err => {
      logger.error('Failed to release generation lock', { lockKey, err: String(err) });
    });
  }
}

/** Render single-row previews for each selected format — no Drive, no DB. */
export async function preview(req: Request, res: Response) {
  const parsed = generateSchema.safeParse(req.body);
  if (!parsed.success) throw badRequest(parsed.error.message);
  const template = await templateRepo.byId(parsed.data.templateId);
  if (!template) throw notFound('Template not found');
  if (!template.currentVersion) throw notFound('Template has no versions');
  const formats = await formatRepo.byIds(parsed.data.formatIds);
  const style = styleForTemplate(template.name);
  const safe = (template.currentVersion.safeZoneJson as unknown as SafeZone) ?? { top: 7, right: 7, bottom: 7, left: 7 };

  const sample = {
    slug: 'preview',
    kicker: 'Limited time',
    headline: 'Summer Sale\nup to 40% off',
    sub: 'Everything in the store. Ends Sunday.',
    cta: 'Shop now',
    badge: '40%',
    logo: 'NOVA',
    palette: ['#E6197C', '#FF7AB6', '#2A0A1B'] as [string, string, string],
    on: '#fff',
  };

  const previews = await Promise.all(
    formats.map(async (f) => ({
      formatId: f.id,
      slug: f.slug,
      width: f.width,
      height: f.height,
      dataUrl: `data:image/png;base64,${(await renderPoster(sample, { width: f.width, height: f.height, style, safeZone: safe })).toString('base64')}`,
    })),
  );
  res.json({ previews });
}

/** Cancel an in-progress generation job. */
export async function cancelGeneration(req: Request, res: Response) {
  const client = await clientRepo.byId(req.params.id);
  if (!client) throw notFound('Client not found');

  const { jobId } = req.body;
  if (!jobId || typeof jobId !== 'string') {
    throw badRequest('jobId is required');
  }

  const cancelled = await requestCancellation(jobId);
  if (!cancelled) {
    throw serviceUnavailable('Could not request cancellation');
  }

  logger.info('Generation cancellation requested', { jobId, clientId: client.id });

  // Log audit event
  await logAuditEvent({
    clientId: client.id,
    eventType: 'GENERATION_CANCELLED',
    action: 'cancel',
    description: `Generation cancelled (jobId: ${jobId})`,
    entityType: 'job',
    entityId: jobId,
    severity: 'info',
  }).catch(() => {});

  res.json({ cancelled: true, jobId });
}

/** Retry failed formats for a PosterSet. */
export async function retryFailedFormats(req: Request, res: Response) {
  const client = await clientRepo.byId(req.params.id);
  if (!client) throw notFound('Client not found');

  const { posterSetId } = req.body;
  if (!posterSetId || typeof posterSetId !== 'string') {
    throw badRequest('posterSetId is required');
  }

  const set = await posterSetRepo.byIdForClient(client.id, posterSetId);
  if (!set) throw notFound('PosterSet not found');

  // Check if there are actually failed formats
  const renderErrors = set.renderErrors ? JSON.parse(set.renderErrors as string) : [];
  if (!Array.isArray(renderErrors) || renderErrors.length === 0) {
    throw badRequest('No failed formats to retry');
  }

  const failedFormatIds = renderErrors.map((e: any) => e.formatId);
  const formats = await formatRepo.byIds(failedFormatIds);
  if (!formats.length) {
    throw badRequest('Failed formats no longer exist');
  }

  // Queue retry job with failed formats only
  const job = await withDeadline(
    generateQueue.add(
      'retry-formats',
      {
        posterSetId: set.id,
        clientId: client.id,
        templateId: set.templateId,
        formatIds: failedFormatIds,
        mode: (set.dataJson as any)?.mode || 'template',
        prompt: (set.dataJson as any)?.prompt,
      },
      { attempts: 1 }
    ),
    3000,
    () => serviceUnavailable('Job queue unavailable')
  );

  logger.info('Retry failed formats job queued', {
    jobId: job.id,
    posterSetId: set.id,
    failedFormats: failedFormatIds.length,
  });

  res.status(202).json({
    jobId: job.id,
    posterSetId: set.id,
    failedFormats: failedFormatIds.length,
  });
}

/** SSE stream of generation progress for a client. */
export function progress(req: Request, res: Response) {
  const clientId = req.params.id;
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });
  res.flushHeaders?.();
  const send = (event: unknown) => res.write(`data: ${JSON.stringify(event)}\n\n`);
  send({ type: 'connected' });

  const unsub = progressBus.subscribe(clientId, (event) => {
    send(event);
    if (event.type === 'done' || event.type === 'error' || event.type === 'cancelled') {
      // keep stream open for subsequent runs; client decides when to close
    }
  });
  const ping = setInterval(() => res.write(': ping\n\n'), 15_000);

  req.on('close', () => {
    clearInterval(ping);
    unsub();
    res.end();
  });
}
