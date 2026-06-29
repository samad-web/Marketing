import type { Request, Response } from 'express';
import { z } from 'zod';
import { generateQueue } from '../lib/queue.js';
import { progressBus } from '../lib/events.js';
import { renderPoster } from '../services/image.service.js';
import { styleForTemplate, runAiGeneration, runInspirationGeneration } from '../services/generate.service.js';
import { aiConfigured } from '../services/ai-image.service.js';
import { formatRepo, clientRepo, templateRepo } from '../repositories/index.js';
import { badRequest, notFound, serviceUnavailable } from '../lib/errors.js';
import { withDeadline } from '../lib/timeout.js';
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
  const job = await withDeadline(
    generateQueue.add('generate', { clientId: client.id, ...parsed.data }),
    3000,
    () => serviceUnavailable('Job queue unavailable — Redis is not running. Start Redis (or set REDIS_URL) and try again.', 'QUEUE_DOWN'),
  );
  res.status(202).json({ jobId: job.id });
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
    res.status(201).json(result);
  } catch (err) {
    // Surface the real reason (bad key, unverified org, rate limit) to the UI.
    throw badRequest(err instanceof Error ? err.message : 'AI generation failed', 'AI_FAILED');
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
    res.status(201).json(result);
  } catch (err) {
    throw badRequest(err instanceof Error ? err.message : 'Inspiration generation failed', 'AI_FAILED');
  }
}

/** Render single-row previews for each selected format — no Drive, no DB. */
export async function preview(req: Request, res: Response) {
  const parsed = generateSchema.safeParse(req.body);
  if (!parsed.success) throw badRequest(parsed.error.message);
  const template = await templateRepo.byId(parsed.data.templateId);
  if (!template) throw notFound('Template not found');
  const formats = await formatRepo.byIds(parsed.data.formatIds);
  const style = styleForTemplate(template.name);
  const safe = (template.safeZoneJson as unknown as SafeZone) ?? { top: 7, right: 7, bottom: 7, left: 7 };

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
    if (event.type === 'done' || event.type === 'error') {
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
