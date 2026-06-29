import type { Client, SocialFormat } from '@prisma/client';
import { logger } from '../lib/logger.js';
import { progressBus } from '../lib/events.js';
import { renderPoster, type PosterRowData, type TemplateStyle } from './image.service.js';
import { fetchRawRows, pickCell, type SheetEntry } from './sheet.service.js';
import * as ai from './ai-image.service.js';
import type { Frequency as Freq } from '@poster/shared';
import * as drive from './drive.service.js';
import * as cache from './cache.service.js';
import { posterFileName } from './layout.service.js';
import { env } from '../config/env.js';
import { rowHash } from '../lib/crypto.js';
import { clientRepo, posterSetRepo, posterRepo, templateRepo, formatRepo, inspirationCategoryRepo } from '../repositories/index.js';
import { loadRefImages } from './inspiration.service.js';
import type { SafeZone, Frequency } from '@poster/shared';

export interface GenerateInput {
  clientId: string;
  templateId: string;
  formatIds: string[];
  /** Select rows by their stable sheet hash (preferred) … */
  rowHashes?: string[];
  /** … or by index into the sheet (legacy). */
  rows?: number[];
  caption?: string;
  frequency?: Frequency;
  /** 'template' = SVG/sharp engine (default); 'ai' = OpenAI image generation. */
  mode?: 'template' | 'ai';
  /** Prompt for AI mode. If omitted, built from the row's columns. */
  prompt?: string;
}

const FREQ_VALUES: Freq[] = ['once', 'daily', 'weekly', 'monthly', 'yearly'];

/** Pull schedule + caption out of a sheet row's columns (case-insensitive). */
function scheduleFromCells(cells: Record<string, string>) {
  const date = pickCell(cells, 'date', 'send date', 'send_date', 'scheduled', 'scheduled_for');
  const time = pickCell(cells, 'time', 'send time', 'send_time') ?? '09:00';
  let scheduledFor: Date | null = null;
  if (date) {
    const iso = /^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date}T${time}:00` : date;
    const d = new Date(iso);
    if (!Number.isNaN(d.getTime())) scheduledFor = d;
  }
  const freqRaw = (pickCell(cells, 'frequency', 'repeat') ?? 'once').toLowerCase();
  const frequency = (FREQ_VALUES.includes(freqRaw as Freq) ? freqRaw : 'once') as Frequency;
  return {
    scheduledFor,
    frequency,
    recipientGroup: pickCell(cells, 'recipient_group', 'recipient group', 'recipients', 'group') ?? null,
    caption: pickCell(cells, 'caption', 'message', 'text') ?? null,
  };
}

/** Map a template to a render style. Layer-driven templates fall back to banner. */
export function styleForTemplate(name: string): TemplateStyle {
  const n = name.toLowerCase();
  if (n.includes('split') || n.includes('editorial')) return 'split';
  if (n.includes('spot') || n.includes('gradient')) return 'spot';
  if (n.includes('mono') || n.includes('minimal')) return 'mono';
  return 'banner';
}

/** Build the render input from a sheet row's columns — each column is a field. */
function rowToPosterData(cells: Record<string, string>, fallbackSlug: string): PosterRowData {
  const get = (...names: string[]) => pickCell(cells, ...names);
  const slugSrc = get('slug', 'template') || fallbackSlug;
  return {
    slug: slugSrc.toLowerCase().replace(/\s+/g, '-'),
    kicker: get('kicker', 'tag', 'label', 'eyebrow') || '',
    headline: get('headline', 'title', 'concept', 'idea') || get('caption') || 'Untitled',
    sub: get('sub', 'subtitle', 'description', 'details', 'body') || '',
    cta: get('cta', 'call to action', 'button') || 'Learn more',
    badge: get('badge', 'discount', 'offer'),
    logo: get('logo', 'brand') || 'BRAND',
    palette: [get('accent', 'color', 'primary') || '#E6197C', get('accent_light', 'accentlight') || '#FF7AB6', get('bg', 'background') || '#2A0A1B'],
    on: get('on', 'text_color', 'ink') || '#ffffff',
  };
}

/** Whether Drive uploads should be attempted (client folder or root configured). */
function driveConfigured(client: Client): boolean {
  return Boolean(client.driveFolderId || env.google.driveRootFolderId);
}

/**
 * Core generation pipeline — invoked by the BullMQ worker. Resumable: each
 * poster is upserted by (setId, formatId), so a crash mid-run continues where
 * it stopped. Streams progress over the progress bus for the SSE endpoint.
 */
export async function runGeneration(input: GenerateInput): Promise<{ posters: number; sets: number }> {
  let client = await clientRepo.byId(input.clientId);
  if (!client) throw new Error(`Client ${input.clientId} not found`);
  const template = await templateRepo.byId(input.templateId);
  if (!template) throw new Error(`Template ${input.templateId} not found`);
  const formats = await formatRepo.byIds(input.formatIds);
  if (!formats.length) throw new Error('No valid formats selected');

  const style = styleForTemplate(template.name);
  const safe = (template.safeZoneJson as unknown as SafeZone) ?? { top: 7, right: 7, bottom: 7, left: 7 };

  progressBus.publish(client.id, { type: 'queued', rows: 0 });

  // 1. pull rows from the sheet. If specific rows were requested (by hash or
  //    index) generate exactly those (explicit regeneration is allowed — the
  //    set is upserted by row hash). Otherwise generate only un-generated rows.
  let entries = (await fetchRawRows(client).catch((err) => {
    logger.warn('Sheet fetch failed, falling back to none', { err: String(err) });
    return { header: [], rows: [] as SheetEntry[] };
  })).rows;

  const explicit = Boolean(input.rowHashes?.length || input.rows?.length);
  if (input.rowHashes?.length) entries = entries.filter((e) => input.rowHashes!.includes(e.hash));
  else if (input.rows?.length) entries = entries.filter((_, i) => input.rows!.includes(i));
  if (!explicit) {
    const existing = await posterSetRepo.existingHashes(client.id);
    entries = entries.filter((e) => !existing.has(e.hash));
  }
  const targetRows = entries;

  progressBus.publish(client.id, { type: 'queued', rows: targetRows.length });

  // 2. ensure the client's Drive folder exists ONCE and persist its id, so we
  //    don't recreate it per poster.
  if (targetRows.length && driveConfigured(client) && !client.driveFolderId) {
    try {
      const folderId = await drive.ensureClientFolder(client);
      await clientRepo.update(client.id, { driveFolderId: folderId });
      client = { ...client, driveFolderId: folderId };
    } catch (err) {
      logger.warn('Could not ensure Drive folder; continuing with cache only', { err: String(err) });
    }
  }

  const total = targetRows.length * formats.length;
  let done = 0;
  let setsDone = 0;

  for (const row of targetRows) {
    const data = rowToPosterData(row.cells, `set-${row.hash.slice(0, 6)}`);
    const sched = scheduleFromCells(row.cells);
    const dateStr = pickCell(row.cells, 'date', 'send date', 'scheduled');
    const setData = {
      caption: input.caption ?? sched.caption ?? null,
      dataJson: row.cells as never,
      recipientGroup: sched.recipientGroup,
      scheduledFor: sched.scheduledFor,
      // seed the scheduler with the first occurrence; cron advances it thereafter
      nextFireAt: sched.scheduledFor,
      frequency: (input.frequency ?? sched.frequency) as never,
      status: 'pending' as const,
    };
    // upsert by row hash so re-generating a row updates its set instead of
    // violating the (clientId, sourceRowHash) unique constraint.
    const prior = await posterSetRepo.byRowHash(client.id, row.hash);
    const set = prior
      ? await posterSetRepo.update(prior.id, { ...setData, template: { connect: { id: template.id } } })
      : await posterSetRepo.create({
          client: { connect: { id: client.id } },
          template: { connect: { id: template.id } },
          sourceRowHash: row.hash,
          ...setData,
        });

    progressBus.publish(client.id, { type: 'set-start', setSlug: data.slug, formats: formats.length });

    // AI mode: build the prompt once per row (same image scaled per format).
    const aiPrompt = input.mode === 'ai' ? (input.prompt?.trim() || ai.promptFromCells(row.cells)) : null;

    for (const fmt of formats) {
      const fileName = posterFileName(data.slug, dateStr ?? 'undated', fmt.slug);
      try {
        const buffer = aiPrompt
          ? await ai.generatePoster(aiPrompt, fmt.width, fmt.height)
          : await renderPoster(data, { width: fmt.width, height: fmt.height, style, safeZone: safe });
        await storeBuffer(client, fmt, set.id, fileName, buffer, data.slug);
      } catch (err) {
        logger.error('Render failed', { fileName, err: String(err) });
      }
      done += 1;
      progressBus.publish(client.id, { type: 'poster', fileName, setSlug: data.slug, formatSlug: fmt.slug });
      progressBus.publish(client.id, { type: 'progress', done, total, sets: targetRows.length, setsDone });
    }
    await posterSetRepo.updateStatus(set.id, 'pending');
    setsDone += 1;
  }

  progressBus.publish(client.id, { type: 'done', total: done, sets: targetRows.length });
  return { posters: done, sets: targetRows.length };
}

export interface AiGenerateInput {
  clientId: string;
  prompt: string;
  formatIds: string[];
  caption?: string;
  /** Optional schedule — makes the generated set sendable by the dispatcher. */
  scheduledFor?: Date | null;
  frequency?: Frequency;
}

const slugFromPrompt = (p: string) =>
  p.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28) || 'poster';

/**
 * Standalone AI poster generation from a free-form prompt (no sheet row).
 * Runs INLINE (not via the BullMQ queue) so the AI section works without Redis
 * and can return the finished set to the HTTP caller. Persists a PosterSet +
 * posters just like the sheet pipeline, so results appear in Posters and can be
 * scheduled/sent. Still streams progress on the bus for the SSE endpoint.
 */
export async function runAiGeneration(input: AiGenerateInput): Promise<{ setId: string; posters: number }> {
  if (!ai.aiConfigured()) {
    throw new Error('OPENAI_API_KEY is not set — add it to backend/.env to use AI generation');
  }
  const prompt = input.prompt.trim();
  if (!prompt) throw new Error('Prompt is required');

  let client = await clientRepo.byId(input.clientId);
  if (!client) throw new Error(`Client ${input.clientId} not found`);
  const formats = await formatRepo.byIds(input.formatIds);
  if (!formats.length) throw new Error('No valid formats selected');

  // PosterSet requires a template FK; AI ignores its style. Reuse the client's
  // first template, or create a minimal placeholder if they have none.
  const templates = await templateRepo.listByClient(client.id);
  const template = templates[0] ?? await templateRepo.create({
    client: { connect: { id: client.id } },
    name: 'AI',
    safeZoneJson: { top: 7, right: 7, bottom: 7, left: 7 } as never,
    layersJson: [] as never,
    defaultFormats: [],
  });

  progressBus.publish(client.id, { type: 'queued', rows: 1 });

  // ensure the Drive folder once (best-effort — cache copy always succeeds)
  if (driveConfigured(client) && !client.driveFolderId) {
    try {
      const folderId = await drive.ensureClientFolder(client);
      await clientRepo.update(client.id, { driveFolderId: folderId });
      client = { ...client, driveFolderId: folderId };
    } catch (err) {
      logger.warn('Could not ensure Drive folder; continuing with cache only', { err: String(err) });
    }
  }

  const slug = `ai-${slugFromPrompt(prompt)}`;
  // unique per generation so each AI run is its own set (not an upsert)
  const sourceRowHash = `ai:${rowHash({ prompt, ts: Date.now() })}`;
  const dateStr = input.scheduledFor ? input.scheduledFor.toISOString().slice(0, 10) : 'undated';

  const set = await posterSetRepo.create({
    client: { connect: { id: client.id } },
    template: { connect: { id: template.id } },
    sourceRowHash,
    caption: input.caption ?? null,
    dataJson: { prompt, headline: input.caption || prompt.slice(0, 80), mode: 'ai' } as never,
    scheduledFor: input.scheduledFor ?? null,
    nextFireAt: input.scheduledFor ?? null,
    frequency: (input.frequency ?? 'once') as never,
    status: 'pending',
  });

  progressBus.publish(client.id, { type: 'set-start', setSlug: slug, formats: formats.length });

  let done = 0;
  let lastErr: unknown = null;
  const total = formats.length;
  for (const fmt of formats) {
    const fileName = posterFileName(slug, dateStr, fmt.slug);
    try {
      const buffer = await ai.generatePoster(prompt, fmt.width, fmt.height);
      await storeBuffer(client, fmt, set.id, fileName, buffer, slug);
      done += 1;
      progressBus.publish(client.id, { type: 'poster', fileName, setSlug: slug, formatSlug: fmt.slug });
    } catch (err) {
      lastErr = err;
      logger.error('AI render failed', { fileName, err: String(err) });
    }
    progressBus.publish(client.id, { type: 'progress', done, total, sets: 1, setsDone: 0 });
  }

  // If nothing rendered (e.g. bad key / unverified org), roll back the empty set
  // and surface the real reason to the caller.
  if (done === 0) {
    await posterSetRepo.delete(set.id).catch(() => {});
    throw lastErr instanceof Error ? lastErr : new Error('AI generation failed');
  }

  await posterSetRepo.updateStatus(set.id, 'pending');
  progressBus.publish(client.id, { type: 'done', total: done, sets: 1 });
  return { setId: set.id, posters: done };
}

export interface InspirationGenerateInput {
  clientId: string;
  categoryId: string;
  prompt: string;
  formatIds: string[];
  caption?: string;
  scheduledFor?: Date | null;
  frequency?: Frequency;
}

/**
 * Generate posters from an inspiration category — image-to-image using the
 * category's reference images + a style prompt (category.stylePrompt prepended
 * to the user's prompt). Runs INLINE (no queue) like runAiGeneration, persists a
 * PosterSet + posters so results flow into Posters → Schedule → Send unchanged.
 */
export async function runInspirationGeneration(
  input: InspirationGenerateInput,
): Promise<{ setId: string; posters: number }> {
  if (!ai.aiConfigured()) {
    throw new Error('OPENAI_API_KEY is not set — add it to backend/.env to use AI generation');
  }
  const userPrompt = input.prompt.trim();
  if (!userPrompt) throw new Error('Prompt is required');

  let client = await clientRepo.byId(input.clientId);
  if (!client) throw new Error(`Client ${input.clientId} not found`);
  const category = await inspirationCategoryRepo.byId(input.categoryId);
  if (!category) throw new Error('Inspiration category not found');
  const formats = await formatRepo.byIds(input.formatIds);
  if (!formats.length) throw new Error('No valid formats selected');

  const refs = await loadRefImages(category.id);
  // Combine the category's style guidance with the user's prompt.
  const prompt = [category.stylePrompt?.trim(), userPrompt].filter(Boolean).join('\n\n');

  // PosterSet requires a template FK; reuse the client's first template or make a
  // minimal placeholder (the image engine is bypassed for AI/inspiration runs).
  const templates = await templateRepo.listByClient(client.id);
  const template = templates[0] ?? await templateRepo.create({
    client: { connect: { id: client.id } },
    name: 'Inspiration',
    safeZoneJson: { top: 7, right: 7, bottom: 7, left: 7 } as never,
    layersJson: [] as never,
    defaultFormats: [],
  });

  progressBus.publish(client.id, { type: 'queued', rows: 1 });

  if (driveConfigured(client) && !client.driveFolderId) {
    try {
      const folderId = await drive.ensureClientFolder(client);
      await clientRepo.update(client.id, { driveFolderId: folderId });
      client = { ...client, driveFolderId: folderId };
    } catch (err) {
      logger.warn('Could not ensure Drive folder; continuing with cache only', { err: String(err) });
    }
  }

  const slug = `insp-${category.slug}-${slugFromPrompt(userPrompt)}`;
  const sourceRowHash = `insp:${rowHash({ categoryId: category.id, prompt: userPrompt, ts: Date.now() })}`;
  const dateStr = input.scheduledFor ? input.scheduledFor.toISOString().slice(0, 10) : 'undated';

  const set = await posterSetRepo.create({
    client: { connect: { id: client.id } },
    template: { connect: { id: template.id } },
    sourceRowHash,
    caption: input.caption ?? null,
    dataJson: {
      prompt: userPrompt,
      headline: input.caption || userPrompt.slice(0, 80),
      mode: 'inspiration',
      categoryId: category.id,
      categoryName: category.name,
    } as never,
    scheduledFor: input.scheduledFor ?? null,
    nextFireAt: input.scheduledFor ?? null,
    frequency: (input.frequency ?? 'once') as never,
    status: 'pending',
  });

  progressBus.publish(client.id, { type: 'set-start', setSlug: slug, formats: formats.length });

  let done = 0;
  let lastErr: unknown = null;
  const total = formats.length;
  for (const fmt of formats) {
    const fileName = posterFileName(slug, dateStr, fmt.slug);
    try {
      const buffer = await ai.generatePosterFromRefs(prompt, refs, fmt.width, fmt.height);
      await storeBuffer(client, fmt, set.id, fileName, buffer, slug);
      done += 1;
      progressBus.publish(client.id, { type: 'poster', fileName, setSlug: slug, formatSlug: fmt.slug });
    } catch (err) {
      lastErr = err;
      logger.error('Inspiration render failed', { fileName, err: String(err) });
    }
    progressBus.publish(client.id, { type: 'progress', done, total, sets: 1, setsDone: 0 });
  }

  if (done === 0) {
    await posterSetRepo.delete(set.id).catch(() => {});
    throw lastErr instanceof Error ? lastErr : new Error('Inspiration generation failed');
  }

  await posterSetRepo.updateStatus(set.id, 'pending');
  progressBus.publish(client.id, { type: 'done', total: done, sets: 1 });
  return { setId: set.id, posters: done };
}

/** Persist a rendered poster buffer: Drive (best-effort) + local cache + DB. */
async function storeBuffer(
  client: Client,
  fmt: SocialFormat,
  setId: string,
  fileName: string,
  buffer: Buffer,
  slug: string,
) {
  // upload to Drive (best-effort: cache always succeeds for in-app download)
  let driveResult: drive.DriveUploadResult | null = null;
  if (client.driveFolderId) {
    try {
      const d = new Date();
      const folder = await drive.generatedFolderPath(
        client,
        String(d.getFullYear()),
        String(d.getMonth() + 1).padStart(2, '0'),
        slug,
      );
      driveResult = await drive.uploadPng(client, folder, fileName, buffer);
    } catch (err) {
      logger.warn('Drive upload skipped/failed', { fileName, err: String(err) });
    }
  }

  const poster = await posterRepo.upsertRender(setId, client.id, fmt.id, {
    fileName,
    width: fmt.width,
    height: fmt.height,
    fileSizeBytes: buffer.length,
    driveFileId: driveResult?.fileId,
    driveViewUrl: driveResult?.webViewLink,
    driveDownloadUrl: driveResult?.webContentLink,
  });

  // keep a local cache copy for fast serving + Evolution fetches
  const cachePath = await cache.put(client.id, poster.id, buffer);
  await posterRepo.setCachePath(poster.id, cachePath);
}
