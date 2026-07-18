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
import { validateSheetStructure } from '../lib/sheet-validator.js';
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

/** Sanitize text input: truncate, escape HTML entities. */
function sanitizeText(input: string, maxLength: number = 500): string {
  if (!input) return '';
  let value = input.slice(0, maxLength).trim();
  // Escape HTML special characters
  value = value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
  return value;
}

/** Validate and sanitize hex color format. */
function sanitizeColor(input: string | undefined): string {
  if (!input) return '#000000';
  const trimmed = input.trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(trimmed)) return trimmed;
  logger.warn('Invalid color format, using fallback', { invalid: trimmed });
  return '#000000';
}

/** Build the render input from a sheet row's columns — each column is a field. */
function rowToPosterData(cells: Record<string, string>, fallbackSlug: string): PosterRowData {
  const get = (...names: string[]) => pickCell(cells, ...names);

  // Slug: alphanumeric + hyphens only, max 50 chars
  const slugSrc = (get('slug', 'template') || fallbackSlug).toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');

  return {
    slug: slugSrc.slice(0, 50) || 'poster',
    kicker: sanitizeText(get('kicker', 'tag', 'label', 'eyebrow') || '', 200),
    headline: sanitizeText(get('headline', 'title', 'concept', 'idea') || get('caption') || 'Untitled', 300),
    sub: sanitizeText(get('sub', 'subtitle', 'description', 'details', 'body') || '', 500),
    cta: sanitizeText(get('cta', 'call to action', 'button') || 'Learn more', 100),
    badge: sanitizeText(get('badge', 'discount', 'offer') || '', 100),
    logo: sanitizeText(get('logo', 'brand') || 'BRAND', 50),
    palette: [
      sanitizeColor(get('accent', 'color', 'primary') || '#E6197C'),
      sanitizeColor(get('accent_light', 'accentlight') || '#FF7AB6'),
      sanitizeColor(get('bg', 'background') || '#2A0A1B'),
    ],
    on: sanitizeColor(get('on', 'text_color', 'ink') || '#ffffff'),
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
export async function runGeneration(input: GenerateInput): Promise<{ posters: number; sets: number; failed?: number; failedFormats?: string[] }> {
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
  const { header, rows: entries } = await fetchRawRows(client);

  if (!header || header.length === 0) {
    throw new Error('Sheet has no headers. Ensure first row contains column names.');
  }

  if (entries.length === 0) {
    throw new Error('Sheet has no data rows. Add content starting from row 2.');
  }

  // Validate sheet structure
  const validation = validateSheetStructure(header);
  if (!validation.valid) {
    const missing = validation.missingRequired.join(', ');
    throw new Error(
      `Sheet is missing required columns: ${missing}. ` +
      `Required columns are: ${validation.missingRequired.join(', ')}`
    );
  }

  if (validation.warnings.length > 0) {
    logger.warn('Sheet structure warnings', {
      clientId: client.id,
      warnings: validation.warnings,
    });
  }

  logger.info('Sheet fetched successfully', {
    clientId: client.id,
    headers: header.length,
    rows: entries.length,
  });

  let filteredEntries = entries;
  const explicit = Boolean(input.rowHashes?.length || input.rows?.length);
  if (input.rowHashes?.length) filteredEntries = filteredEntries.filter((e) => input.rowHashes!.includes(e.hash));
  else if (input.rows?.length) filteredEntries = filteredEntries.filter((_, i) => input.rows!.includes(i));
  if (!explicit) {
    const existing = await posterSetRepo.existingHashes(client.id);
    filteredEntries = filteredEntries.filter((e) => !existing.has(e.hash));
  }
  const targetRows = filteredEntries;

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
  let totalFailed = 0;
  const allFailedFormats: string[] = [];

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
    // Atomic upsert by (clientId, sourceRowHash) — prevents race condition on concurrent calls
    // This operation is transactional at the DB level (Prisma upsert is atomic)
    const set = await posterSetRepo.upsertByRowHash(client.id, row.hash, {
      client: { connect: { id: client.id } },
      template: { connect: { id: template.id } },
      sourceRowHash: row.hash,
      ...setData,
    });

    progressBus.publish(client.id, { type: 'set-start', setSlug: data.slug, formats: formats.length });

    // AI mode: build the prompt once per row (same image scaled per format).
    const aiPrompt = input.mode === 'ai' ? (input.prompt?.trim() || ai.promptFromCells(row.cells)) : null;

    interface RenderResult {
      formatId: string;
      success: boolean;
      error?: string;
    }
    const renderResults: RenderResult[] = [];

    for (const fmt of formats) {
      const fileName = posterFileName(data.slug, dateStr ?? 'undated', fmt.slug);
      try {
        const buffer = aiPrompt
          ? await ai.generatePoster(aiPrompt, fmt.width, fmt.height)
          : await renderPoster(data, { width: fmt.width, height: fmt.height, style, safeZone: safe });
        await storeBuffer(client, fmt, set.id, fileName, buffer, data.slug);
        renderResults.push({ formatId: fmt.id, success: true });
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : String(err);
        logger.warn('Format render failed', {
          formatId: fmt.id,
          fileName,
          error: errorMessage,
        });
        renderResults.push({
          formatId: fmt.id,
          success: false,
          error: errorMessage,
        });
      }
      done += 1;
      progressBus.publish(client.id, { type: 'poster', fileName, setSlug: data.slug, formatSlug: fmt.slug });
      progressBus.publish(client.id, { type: 'progress', done, total, sets: targetRows.length, setsDone });
    }

    // Aggregate results and determine status
    const successCount = renderResults.filter(r => r.success).length;
    const failedResults = renderResults.filter(r => !r.success);

    let newStatus: 'pending' | 'partial' | 'failed';
    if (successCount === renderResults.length) {
      newStatus = 'pending';
    } else if (successCount > 0) {
      newStatus = 'partial';
    } else {
      newStatus = 'failed';
    }

    // Store errors if any
    if (failedResults.length > 0) {
      const errors = failedResults.map(r => ({
        formatId: r.formatId,
        error: r.error || 'Unknown error',
      }));
      await posterSetRepo.update(set.id, {
        renderErrors: JSON.stringify(errors),
      });
      totalFailed += failedResults.length;
      failedResults.forEach(r => {
        if (!allFailedFormats.includes(r.formatId)) {
          allFailedFormats.push(r.formatId);
        }
      });
    }

    await posterSetRepo.updateStatus(set.id, newStatus);
    setsDone += 1;
  }

  progressBus.publish(client.id, { type: 'done', total: done, sets: targetRows.length });
  return {
    posters: done,
    sets: targetRows.length,
    failed: totalFailed,
    failedFormats: allFailedFormats,
  };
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
  // Hash based on prompt only (deterministic) so same prompt reuses the set
  // and retry doesn't create duplicates. UX: idempotent generation.
  const sourceRowHash = `ai:${rowHash({ prompt })}`;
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
  // Deterministic hash based on category + prompt so same combination reuses the set
  const sourceRowHash = `insp:${rowHash({ categoryId: category.id, prompt: userPrompt })}`;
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
  let driveResult: drive.DriveUploadResult | null = null;
  let backupLocation = 'cache_only';
  let backupReason: string | null = null;

  // 1. Try Drive upload (with retries)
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

      if (driveResult) {
        backupLocation = 'drive';
        logger.info('Drive upload succeeded', { fileName, fileId: driveResult.fileId });
      }
    } catch (err) {
      backupReason = `Drive upload failed: ${err instanceof Error ? err.message : String(err)}`;
      logger.warn('Drive upload failed, using cache only', { fileName, error: backupReason });
    }
  }

  // 2. Always keep local cache copy for fast serving + Evolution fetches
  let cachePath: string | null = null;
  try {
    cachePath = await cache.put(client.id, setId, buffer);
  } catch (err) {
    backupLocation = 'failed';
    backupReason = `Cache write failed: ${err instanceof Error ? err.message : String(err)}`;
    logger.error('Could not store poster in cache', { fileName, error: backupReason });
    throw new Error(`Could not store poster: ${backupReason}`);
  }

  // 3. Create poster record with explicit backup location
  const poster = await posterRepo.upsertRender(setId, client.id, fmt.id, {
    fileName,
    width: fmt.width,
    height: fmt.height,
    fileSizeBytes: buffer.length,
    driveFileId: driveResult?.fileId,
    driveViewUrl: driveResult?.webViewLink,
    driveDownloadUrl: driveResult?.webContentLink,
    backupLocation,
    backupReason,
  });

  // 4. Store cache path
  await posterRepo.setCachePath(poster.id, cachePath);
}
