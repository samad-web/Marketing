import type { Client, SocialFormat } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import type { PrismaClient } from '@prisma/client';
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
import { validateSheetStructure, formatValidationError } from '../lib/sheet-validator.js';
import { clientRepo, posterSetRepo, posterRepo, templateRepo, formatRepo, inspirationCategoryRepo } from '../repositories/index.js';
import { loadRefImages } from './inspiration.service.js';
import { checkCredits, recordUsage, recordFailedUsage } from './ai-credit.service.js';
import { isCancelled, clearCancellation } from '../lib/cancellation.js';
import { createSession, checkpointRow, completeSession, failSession, cancelSession } from './generation-session.service.js';
import { logAuditEvent } from './audit.service.js';
import { classifyDriveError, shouldRetryBackup } from '../lib/error-classifier.js';
import type { SafeZone, Frequency } from '@poster/shared';

export interface GenerateInput {
  jobId?: string;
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
  if (!template.currentVersion) throw new Error(`Template ${input.templateId} has no versions`);

  const formats = await formatRepo.byIds(input.formatIds);
  if (!formats.length) throw new Error('No valid formats selected');

  const templateVersion = template.currentVersion;
  const style = styleForTemplate(template.name);
  const safe = (templateVersion.safeZoneJson as unknown as SafeZone) ?? { top: 7, right: 7, bottom: 7, left: 7 };

  // Log generation started
  await logAuditEvent({
    clientId: client.id,
    eventType: 'GENERATION_STARTED',
    action: 'start',
    description: `Generation started for template "${template.name}" with ${formats.length} formats`,
    entityType: 'template',
    entityId: template.id,
    details: {
      jobId: input.jobId,
      mode: input.mode,
      formatCount: formats.length,
    },
  }).catch(() => {});

  // Create or resume generation session
  let sessionId: string | null = null;
  let resumeFromRowIndex = 0;

  if (input.jobId) {
    try {
      sessionId = await createSession({
        clientId: client.id,
        jobId: input.jobId,
        templateId: template.id,
        formatIds: input.formatIds,
        mode: (input.mode as 'template' | 'ai') || 'template',
        prompt: input.prompt,
        totalRows: 0, // Will update after fetching rows
      });
      logger.info('Generation session created', { sessionId, jobId: input.jobId });
    } catch (err) {
      logger.warn('Failed to create generation session, continuing without session tracking', {
        err: String(err),
      });
    }
  }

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

  // Validate sheet structure with detailed error messages
  const validation = validateSheetStructure(header);
  if (!validation.valid) {
    throw new Error(formatValidationError(validation));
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

  // Update session with total rows
  if (sessionId) {
    await checkpointRow(sessionId, resumeFromRowIndex, 0, 0).catch((err) => {
      logger.error('Failed to update session totalRows', { err: String(err) });
    });
  }

  for (let rowIndex = 0; rowIndex < targetRows.length; rowIndex++) {
    const row = targetRows[rowIndex];

    // Skip already-processed rows when resuming
    if (sessionId && rowIndex < resumeFromRowIndex) {
      logger.debug('Skipping already-processed row (resuming)', { rowIndex, sessionId });
      setsDone += 1;
      done += formats.length;
      continue;
    }
    // Check for cancellation before processing each row
    if (input.jobId && await isCancelled(input.jobId)) {
      logger.info('Generation cancelled', { jobId: input.jobId, clientId: client.id, processedSets: setsDone });
      progressBus.publish(client.id, { type: 'cancelled', sets: setsDone, total: targetRows.length });
      // Mark session as cancelled
      if (sessionId) {
        await cancelSession(sessionId).catch((err) => {
          logger.error('Failed to mark session as cancelled', { err: String(err) });
        });
      }
      await clearCancellation(input.jobId).catch((err) => {
        logger.error('Failed to clear cancellation flag', { jobId: input.jobId, err: String(err) });
      });
      return { posters: done, sets: setsDone, failed: totalFailed, failedFormats: allFailedFormats };
    }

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

    /**
     * Issue #6 FIX: Atomic UPSERT by (clientId, sourceRowHash)
     *
     * This prevents race condition when two workers process the same row:
     * - Both workers check if PosterSet exists → both see "not found"
     * - Both workers try to create → "Unique constraint failed"
     *
     * Solution: Use Prisma upsert() backed by unique constraint.
     * The database handles race condition atomically:
     * - First INSERT succeeds, creates row
     * - Second INSERT hits constraint → converted to UPDATE
     * - Both workers get same PosterSet, both succeed
     *
     * Key: This is atomic at DB level, not application level.
     * No check-then-act pattern, no application race window.
     *
     * See: posterSetRepo.upsertByRowHash() for full documentation
     */
    const set = await posterSetRepo.upsertByRowHash(client.id, row.hash, {
      client: { connect: { id: client.id } },
      template: { connect: { id: template.id } },
      templateVersion: { connect: { id: templateVersion.id } },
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

    /**
     * Phase 1 — render each format and push it to Drive. Slow (image work plus
     * a Google round trip per format) and deliberately OUTSIDE any database
     * transaction: Prisma's interactive transactions expire after 5s by
     * default, so doing this inside one meant every real generation blew the
     * budget and rolled back all its posters.
     */
    interface PreparedFormat {
      fmt: SocialFormat;
      fileName: string;
      buffer?: Buffer;
      upload?: UploadOutcome;
      error?: string;
    }

    const prepared: PreparedFormat[] = [];
    for (const fmt of formats) {
      const fileName = posterFileName(data.slug, dateStr ?? 'undated', fmt.slug);
      try {
        const buffer = aiPrompt
          ? await ai.generatePoster(aiPrompt, fmt.width, fmt.height)
          : await renderPoster(data, { width: fmt.width, height: fmt.height, style, safeZone: safe });

        const upload = await uploadBuffer(client, fileName, buffer, data.slug);
        prepared.push({ fmt, fileName, buffer, upload });
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : String(err);
        logger.warn('Format render failed', {
          formatId: fmt.id,
          fileName,
          error: errorMessage,
          setId: set.id,
        });
        prepared.push({ fmt, fileName, error: errorMessage });
      }
      done += 1;
      progressBus.publish(client.id, { type: 'poster', fileName, setSlug: data.slug, formatSlug: fmt.slug });
      progressBus.publish(client.id, { type: 'progress', done, total, sets: targetRows.length, setsDone });
    }

    /**
     * Phase 2 — write everything to the database in one short transaction.
     * Issue #4's all-or-nothing guarantee is preserved: either every poster row
     * for this set lands together with the set's final status, or none does.
     */
    try {
      const renderResults = await prisma.$transaction(async (tx) => {
        const txRenderResults: RenderResult[] = [];

        for (const item of prepared) {
          if (item.error || !item.buffer || !item.upload) {
            txRenderResults.push({ formatId: item.fmt.id, success: false, error: item.error });
            continue;
          }
          try {
            await storeBuffer(client, item.fmt, set.id, item.fileName, item.buffer, item.upload, tx);
            txRenderResults.push({ formatId: item.fmt.id, success: true });
            logger.info('Format rendered successfully', {
              formatId: item.fmt.id,
              fileName: item.fileName,
              setId: set.id,
            });
          } catch (err) {
            const errorMessage = err instanceof Error ? err.message : String(err);
            logger.warn('Format persist failed', {
              formatId: item.fmt.id,
              fileName: item.fileName,
              error: errorMessage,
              setId: set.id,
            });
            txRenderResults.push({ formatId: item.fmt.id, success: false, error: errorMessage });
            // Do NOT throw here — allow partial completion, but mark status appropriately below
          }
        }

        // Aggregate results and determine status
        const successCount = txRenderResults.filter(r => r.success).length;
        const failedResults = txRenderResults.filter(r => !r.success);

        let newStatus: 'pending' | 'partial' | 'failed';
        if (successCount === txRenderResults.length) {
          // All formats succeeded
          newStatus = 'pending';
          logger.info('All formats rendered successfully', { setId: set.id, formatCount: formats.length });
        } else if (successCount > 0) {
          // Some formats succeeded, some failed
          newStatus = 'partial';
          logger.warn('Partial format rendering success', {
            setId: set.id,
            successful: successCount,
            failed: failedResults.length,
            total: txRenderResults.length,
          });
        } else {
          // All formats failed
          newStatus = 'failed';
          logger.error('All formats failed to render', { setId: set.id, formatCount: formats.length });
        }

        // Store errors if any (within transaction)
        if (failedResults.length > 0) {
          const errors = failedResults.map(r => ({
            formatId: r.formatId,
            error: r.error || 'Unknown error',
          }));
          await tx.posterSet.update({
            where: { id: set.id },
            data: { renderErrors: JSON.stringify(errors) },
          });
          totalFailed += failedResults.length;
          failedResults.forEach(r => {
            if (!allFailedFormats.includes(r.formatId)) {
              allFailedFormats.push(r.formatId);
            }
          });
        }

        // Update status atomically (within transaction)
        await tx.posterSet.update({
          where: { id: set.id },
          data: { status: newStatus },
        });
        setsDone += 1;

        logger.info('Format set generation completed', {
          setId: set.id,
          status: newStatus,
          successCount,
          failureCount: failedResults.length,
        });

        return txRenderResults;
      });
    } catch (rowError) {
      // If an unexpected error occurs during the entire set's rendering or transaction
      logger.error('Unexpected error during set rendering, marking as failed', {
        setId: set.id,
        error: rowError instanceof Error ? rowError.message : String(rowError),
      });
      await posterSetRepo.updateStatus(set.id, 'failed').catch((updateErr) => {
        logger.error('Failed to mark set as failed', { setId: set.id, error: String(updateErr) });
      });
      await posterSetRepo.update(set.id, {
        renderErrors: JSON.stringify([{
          error: rowError instanceof Error ? rowError.message : 'Unexpected error during rendering',
        }]),
      }).catch((updateErr) => {
        logger.error('Failed to store render error', { setId: set.id, error: String(updateErr) });
      });
      setsDone += 1;
      done += formats.length;
      totalFailed += formats.length;
    }

    // Checkpoint progress after each row (for resumable generation)
    if (sessionId) {
      await checkpointRow(sessionId, rowIndex + 1, setsDone, done).catch((err) => {
        logger.error('Failed to checkpoint session', { sessionId, err: String(err) });
      });
    }
  }

  // Clear cancellation flag on successful completion
  if (input.jobId) {
    await clearCancellation(input.jobId).catch((err) => {
      logger.error('Failed to clear cancellation flag', { jobId: input.jobId, err: String(err) });
    });
  }

  // Mark session as completed
  if (sessionId) {
    await completeSession(sessionId).catch((err) => {
      logger.error('Failed to mark session as completed', { sessionId, err: String(err) });
    });
  }

  // Log generation completed
  await logAuditEvent({
    clientId: client.id,
    eventType: 'GENERATION_COMPLETED',
    action: 'complete',
    description: `Generation completed: ${done} posters from ${targetRows.length} sets`,
    entityType: 'template',
    entityId: template.id,
    severity: totalFailed > 0 ? 'warning' : 'info',
    details: {
      jobId: input.jobId,
      postersGenerated: done,
      setsProcessed: targetRows.length,
      failedFormats: totalFailed,
    },
  }).catch(() => {});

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

  // Check credits before generation
  const hasCredits = await checkCredits(client.id, formats.length);
  if (!hasCredits) {
    throw new Error('Insufficient credits for this generation');
  }

  // PosterSet requires a template FK; AI ignores its style. Reuse the client's
  // first template, or create a minimal placeholder if they have none.
  let templates = await templateRepo.listByClient(client.id);
  let template = templates[0];

  if (!template) {
    // Create minimal template for AI generation
    const { createVersion } = await import('./template-version.service.js');
    const newTemplate = await templateRepo.create({
      client: { connect: { id: client.id } },
      name: 'AI',
    });
    // Create Version 1 for the new template
    await createVersion({
      templateId: newTemplate.id,
      description: 'AI template v1',
      createdBy: 'system',
    });
    const fetchedTemplate = await templateRepo.byId(newTemplate.id);
    if (!fetchedTemplate) throw new Error('Failed to fetch created template');
    template = fetchedTemplate;
  }

  if (!template || !template.currentVersion) {
    throw new Error(`Template ${template?.id} has no versions`);
  }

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

  /**
   * Issue #6 FIX: Atomic UPSERT by (clientId, sourceRowHash)
   * Same atomic pattern as sheet generation, ensures idempotency.
   * Multiple calls with same prompt safely reuse or update the set.
   */
  const set = await posterSetRepo.upsertByRowHash(client.id, sourceRowHash, {
    client: { connect: { id: client.id } },
    template: { connect: { id: template.id } },
    templateVersion: { connect: { id: template.currentVersion.id } },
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
  const renderResults: Array<{ formatId: string; success: boolean; error?: string }> = [];

  try {
    for (const fmt of formats) {
      const fileName = posterFileName(slug, dateStr, fmt.slug);
      try {
        const buffer = await ai.generatePoster(prompt, fmt.width, fmt.height);
        await storeBuffer(client, fmt, set.id, fileName, buffer, await uploadBuffer(client, fileName, buffer, slug));
        renderResults.push({ formatId: fmt.id, success: true });
        done += 1;
        logger.info('AI format rendered successfully', { formatId: fmt.id, fileName, setId: set.id });
        progressBus.publish(client.id, { type: 'poster', fileName, setSlug: slug, formatSlug: fmt.slug });
      } catch (err) {
        lastErr = err;
        const errorMessage = err instanceof Error ? err.message : String(err);
        logger.error('AI render failed', { fileName, err: errorMessage, setId: set.id });
        renderResults.push({ formatId: fmt.id, success: false, error: errorMessage });
      }
      progressBus.publish(client.id, { type: 'progress', done, total, sets: 1, setsDone: 0 });
    }

    // Determine final status
    const successCount = renderResults.filter(r => r.success).length;
    const failedResults = renderResults.filter(r => !r.success);

    let finalStatus: 'pending' | 'partial' | 'failed';
    if (successCount === renderResults.length) {
      finalStatus = 'pending';
      logger.info('All AI formats rendered successfully', { setId: set.id, formatCount: formats.length });
    } else if (successCount > 0) {
      finalStatus = 'partial';
      logger.warn('Partial AI format rendering success', {
        setId: set.id,
        successful: successCount,
        failed: failedResults.length,
      });
    } else {
      finalStatus = 'failed';
      logger.error('All AI formats failed to render', { setId: set.id, formatCount: formats.length });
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
    }

    // If nothing rendered, roll back the empty set and surface the reason
    if (done === 0) {
      const errorMsg = lastErr instanceof Error ? lastErr.message : 'AI generation failed';
      await recordFailedUsage(client.id, set.id, prompt, 'gpt-image-1', errorMsg, formats.length).catch((err) => {
        logger.error('Failed to record failed AI usage', { err: String(err) });
      });
      await posterSetRepo.delete(set.id).catch(() => {});
      throw lastErr instanceof Error ? lastErr : new Error('AI generation failed');
    }

    // Record successful usage (deduct credits) — count only successful renders
    await recordUsage(client.id, set.id, prompt, 'gpt-image-1', done).catch((err) => {
      logger.error('Failed to record AI usage', { err: String(err) });
    });

    await posterSetRepo.updateStatus(set.id, finalStatus);
    progressBus.publish(client.id, { type: 'done', total: done, sets: 1 });
    return { setId: set.id, posters: done };
  } catch (err) {
    logger.error('Unexpected error in AI generation', {
      setId: set.id,
      error: err instanceof Error ? err.message : String(err),
    });
    await posterSetRepo.updateStatus(set.id, 'failed').catch(() => {});
    throw err;
  }
}

export interface RetryFailedFormatsInput {
  posterSetId: string;
  clientId: string;
  templateId: string;
  formatIds: string[];
  mode?: 'template' | 'ai';
  prompt?: string;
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

  // Check credits before generation
  const hasCredits = await checkCredits(client.id, formats.length);
  if (!hasCredits) {
    throw new Error('Insufficient credits for this generation');
  }

  const refs = await loadRefImages(category.id);
  // Combine the category's style guidance with the user's prompt.
  const prompt = [category.stylePrompt?.trim(), userPrompt].filter(Boolean).join('\n\n');

  // PosterSet requires a template FK; reuse the client's first template or make a
  // minimal placeholder (the image engine is bypassed for AI/inspiration runs).
  const templates = await templateRepo.listByClient(client.id);
  let template = templates[0];
  if (!template) {
    const newTemplate = await templateRepo.create({
      client: { connect: { id: client.id } },
      name: 'Inspiration',
      versions: {
        create: {
          versionNumber: 1,
          safeZoneJson: { top: 7, right: 7, bottom: 7, left: 7 },
          layersJson: [],
          defaultFormats: [],
        },
      },
    });
    // Fetch the template with currentVersion included
    const fetchedTemplate = await templateRepo.byId(newTemplate.id);
    if (!fetchedTemplate) throw new Error('Failed to fetch created template');
    template = fetchedTemplate;
  }
  if (!template) throw new Error('Failed to create or fetch template');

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

  /**
   * Issue #6 FIX: Atomic UPSERT by (clientId, sourceRowHash)
   * Same atomic pattern ensures inspiration generation is idempotent.
   * Multiple calls with same category+prompt safely reuse the set.
   */
  const set = await posterSetRepo.upsertByRowHash(client.id, sourceRowHash, {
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
  const renderResults: Array<{ formatId: string; success: boolean; error?: string }> = [];

  try {
    for (const fmt of formats) {
      const fileName = posterFileName(slug, dateStr, fmt.slug);
      try {
        const buffer = await ai.generatePosterFromRefs(prompt, refs, fmt.width, fmt.height);
        await storeBuffer(client, fmt, set.id, fileName, buffer, await uploadBuffer(client, fileName, buffer, slug));
        renderResults.push({ formatId: fmt.id, success: true });
        done += 1;
        logger.info('Inspiration format rendered successfully', { formatId: fmt.id, fileName, setId: set.id });
        progressBus.publish(client.id, { type: 'poster', fileName, setSlug: slug, formatSlug: fmt.slug });
      } catch (err) {
        lastErr = err;
        const errorMessage = err instanceof Error ? err.message : String(err);
        logger.error('Inspiration render failed', { fileName, err: errorMessage, setId: set.id });
        renderResults.push({ formatId: fmt.id, success: false, error: errorMessage });
      }
      progressBus.publish(client.id, { type: 'progress', done, total, sets: 1, setsDone: 0 });
    }

    // Determine final status
    const successCount = renderResults.filter(r => r.success).length;
    const failedResults = renderResults.filter(r => !r.success);

    let finalStatus: 'pending' | 'partial' | 'failed';
    if (successCount === renderResults.length) {
      finalStatus = 'pending';
      logger.info('All inspiration formats rendered successfully', { setId: set.id, formatCount: formats.length });
    } else if (successCount > 0) {
      finalStatus = 'partial';
      logger.warn('Partial inspiration format rendering success', {
        setId: set.id,
        successful: successCount,
        failed: failedResults.length,
      });
    } else {
      finalStatus = 'failed';
      logger.error('All inspiration formats failed to render', { setId: set.id, formatCount: formats.length });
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
    }

    if (done === 0) {
      // Record failed attempt (no credit deduction)
      const errorMsg = lastErr instanceof Error ? lastErr.message : 'Inspiration generation failed';
      await recordFailedUsage(client.id, set.id, prompt, 'gpt-image-1', errorMsg, formats.length).catch((err) => {
        logger.error('Failed to record failed AI usage', { err: String(err) });
      });
      await posterSetRepo.delete(set.id).catch(() => {});
      throw lastErr instanceof Error ? lastErr : new Error('Inspiration generation failed');
    }

    // Record successful usage (deduct credits) — count only successful renders
    await recordUsage(client.id, set.id, prompt, 'gpt-image-1', done).catch((err) => {
      logger.error('Failed to record AI usage', { err: String(err) });
    });

    await posterSetRepo.updateStatus(set.id, finalStatus);
    progressBus.publish(client.id, { type: 'done', total: done, sets: 1 });
    return { setId: set.id, posters: done };
  } catch (err) {
    logger.error('Unexpected error in inspiration generation', {
      setId: set.id,
      error: err instanceof Error ? err.message : String(err),
    });
    await posterSetRepo.updateStatus(set.id, 'failed').catch(() => {});
    throw err;
  }
}

/**
 * Retry only the failed formats for a PosterSet.
 * Regenerates missing/failed formats, clears renderErrors on success.
 */
export async function retryFailedFormats(input: RetryFailedFormatsInput): Promise<{ posters: number }> {
  if (!input.posterSetId) throw new Error('posterSetId is required for retry operation');

  const client = await clientRepo.byId(input.clientId);
  if (!client) throw new Error(`Client ${input.clientId} not found`);

  const set = await posterSetRepo.byId(input.posterSetId);
  if (!set) throw new Error(`PosterSet ${input.posterSetId} not found`);

  const template = await templateRepo.byId(input.templateId);
  if (!template) throw new Error(`Template ${input.templateId} not found`);

  // Use the ORIGINAL template version that created this set (for consistency)
  // In future, we can add an option to use current version for "fresh branding"
  const { getVersion } = await import('./template-version.service.js');
  if (!set.templateVersionId) throw new Error('PosterSet has no templateVersionId');
  const templateVersion = await getVersion(set.templateVersionId);

  const formats = await formatRepo.byIds(input.formatIds);
  if (!formats.length) throw new Error('No formats to retry');

  const style = styleForTemplate(template.name);
  const safe = (templateVersion.safeZoneJson as unknown as SafeZone) ?? { top: 7, right: 7, bottom: 7, left: 7 };

  logger.info('Retrying failed formats', {
    posterSetId: set.id,
    failedFormats: input.formatIds.length,
  });

  progressBus.publish(client.id, { type: 'set-start', setSlug: 'retry', formats: formats.length });

  const aiPrompt =
    input.mode === 'ai' ? (input.prompt?.trim() || ai.promptFromCells((set.dataJson as any) || {})) : null;

  let done = 0;
  const renderResults: Array<{ formatId: string; success: boolean; error?: string }> = [];

  try {
    for (const fmt of formats) {
      const fileName = posterFileName('retry', new Date().toISOString().slice(0, 10), fmt.slug);
      try {
        const buffer = aiPrompt
          ? await ai.generatePoster(aiPrompt, fmt.width, fmt.height)
          : await renderPoster((set.dataJson as any) || {}, {
              width: fmt.width,
              height: fmt.height,
              style,
              safeZone: safe,
            });

        await storeBuffer(client, fmt, set.id, fileName, buffer, await uploadBuffer(client, fileName, buffer, 'retry'));
        renderResults.push({ formatId: fmt.id, success: true });
        done += 1;
        logger.info('Format retry rendered successfully', { formatId: fmt.id, fileName, setId: set.id });
        progressBus.publish(client.id, { type: 'poster', fileName, setSlug: 'retry', formatSlug: fmt.slug });
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : String(err);
        logger.warn('Format retry failed', { formatId: fmt.id, error: errorMessage, setId: set.id });
        renderResults.push({ formatId: fmt.id, success: false, error: errorMessage });
      }
    }

    // Determine new status
    const successCount = renderResults.filter(r => r.success).length;
    const failedResults = renderResults.filter(r => !r.success);
    let newStatus: 'pending' | 'partial' | 'failed';

    if (successCount === renderResults.length) {
      // All formats retried successfully
      newStatus = 'pending';
      // Clear renderErrors since all succeeded now
      await posterSetRepo.update(set.id, { renderErrors: null });
      logger.info('All retry formats succeeded, renderErrors cleared', { posterSetId: set.id });
    } else if (successCount > 0) {
      // Some still failing
      newStatus = 'partial';
      const errors = failedResults.map(r => ({
        formatId: r.formatId,
        error: r.error || 'Unknown error',
      }));
      await posterSetRepo.update(set.id, { renderErrors: JSON.stringify(errors) });
      logger.info('Partial retry success', { posterSetId: set.id, succeeded: successCount, failed: failedResults.length });
    } else {
      // All still failing
      newStatus = 'failed';
      const errors = failedResults.map(r => ({
        formatId: r.formatId,
        error: r.error || 'Unknown error',
      }));
      await posterSetRepo.update(set.id, { renderErrors: JSON.stringify(errors) });
      logger.error('All retry formats still failing', { posterSetId: set.id, formatCount: formats.length });
    }

    await posterSetRepo.updateStatus(set.id, newStatus);
    progressBus.publish(client.id, { type: 'done', total: done, sets: 1 });

    logger.info('Format retry completed', { posterSetId: set.id, status: newStatus, successCount });
    return { posters: done };
  } catch (err) {
    logger.error('Unexpected error in retry operation', {
      posterSetId: set.id,
      error: err instanceof Error ? err.message : String(err),
    });
    await posterSetRepo.updateStatus(set.id, 'failed').catch(() => {});
    throw err;
  }
}

/** Where a rendered buffer ended up before any database row exists for it. */
interface UploadOutcome {
  driveResult: drive.DriveUploadResult | null;
  backupLocation: string;
  backupReason: string | null;
}

/**
 * Best-effort Drive upload for a rendered buffer.
 *
 * Deliberately DB-free: this is a network call to Google that routinely takes
 * seconds, and it must not run inside a Prisma interactive transaction (whose
 * default budget is 5s) or the transaction expires and every poster write in it
 * is rolled back. Callers upload first, then persist.
 */
async function uploadBuffer(
  client: Client,
  fileName: string,
  buffer: Buffer,
  slug: string,
): Promise<UploadOutcome> {
  let driveResult: drive.DriveUploadResult | null = null;
  let backupLocation = 'cache_only';
  let backupReason: string | null = null;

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
      // Classify the Drive upload error
      const classified = classifyDriveError(err, 'drive_upload');
      backupReason = classified.message;

      logger.warn('Drive upload failed, using cache fallback', {
        fileName,
        error: classified.message,
        errorType: classified.type,
        errorCategory: classified.category,
        retryable: classified.retryable,
        userMessage: classified.userMessage,
      });

      backupLocation = 'cache_only';
    }
  }

  return { driveResult, backupLocation, backupReason };
}

/**
 * Persist an already-uploaded poster buffer: DB row + local cache.
 *
 * Fast enough to sit inside a transaction — the slow Drive round trip has
 * already happened in uploadBuffer().
 *
 * @param tx - Optional Prisma transaction client. If provided, all DB operations use this
 *             transaction, ensuring atomic all-or-nothing semantics with parent operation.
 *             Inside a transaction, the tx parameter is Omit<PrismaClient, ...> but has same interface.
 */
async function storeBuffer(
  client: Client,
  fmt: SocialFormat,
  setId: string,
  fileName: string,
  buffer: Buffer,
  upload: UploadOutcome,
  tx?: any, // Transaction client or PrismaClient
) {
  // Use provided transaction client, or fall back to global prisma
  const dbClient = tx || prisma;
  const { driveResult } = upload;
  let { backupLocation, backupReason } = upload;

  // 2. Create poster record first to get posterId for cache key (using tx if provided)
  logger.info('[DIAGNOSTIC] Creating poster record with transaction', {
    setId,
    clientId: client.id,
    formatId: fmt.id,
    fileName,
    width: fmt.width,
    height: fmt.height,
    fileSizeBytes: buffer.length,
    driveFileId: driveResult?.fileId || null,
    backupLocation,
    usingTransaction: !!tx,
  });

  let poster;
  try {
    poster = await dbClient.poster.upsert({
      where: { setId_formatId: { setId, formatId: fmt.id } },
      create: {
        set: { connect: { id: setId } },
        client: { connect: { id: client.id } },
        format: { connect: { id: fmt.id } },
        status: 'pending',
        fileName,
        width: fmt.width,
        height: fmt.height,
        fileSizeBytes: buffer.length,
        driveFileId: driveResult?.fileId || null,
        driveViewUrl: driveResult?.webViewLink || null,
        driveDownloadUrl: driveResult?.webContentLink || null,
        backupLocation,
        backupReason,
      },
      update: {
        status: 'pending',
        fileName,
        width: fmt.width,
        height: fmt.height,
        fileSizeBytes: buffer.length,
        driveFileId: driveResult?.fileId || null,
        driveViewUrl: driveResult?.webViewLink || null,
        driveDownloadUrl: driveResult?.webContentLink || null,
        backupLocation,
        backupReason,
      },
    });
    logger.info('[DIAGNOSTIC] Poster record created with transaction', {
      posterId: poster.id,
      usingTransaction: !!tx,
    });
  } catch (err) {
    logger.error('[DIAGNOSTIC] Poster upsert FAILED', {
      setId,
      clientId: client.id,
      formatId: fmt.id,
      fileName,
      errorType: err instanceof Error ? err.constructor.name : typeof err,
      errorMessage: err instanceof Error ? err.message : String(err),
      errorCode: (err as any)?.code || (err as any)?.meta?.code || 'UNKNOWN',
      errorStack: err instanceof Error ? err.stack : undefined,
      prismaMetadata: (err as any)?.meta || (err as any)?.cause || undefined,
    });
    throw err;
  }

  // 3. Always keep local cache copy for fast serving + Evolution fetches
  let cachePath: string | null = null;
  try {
    cachePath = await cache.put(client.id, poster.id, buffer);
  } catch (err) {
    backupLocation = 'failed';
    backupReason = `Cache write failed: ${err instanceof Error ? err.message : String(err)}`;

    logger.error('[BACKUP_TRACKING] Cache storage failed (poster is undeliverable)', {
      posterId: poster.id,
      fileName,
      error: backupReason,
    });

    try {
      await dbClient.poster.update({
        where: { id: poster.id },
        data: {
          backupLocation: 'failed',
          backupReason,
          backedUpAt: new Date(),
        },
      });
    } catch (updateErr) {
      logger.error('[BACKUP_TRACKING] Failed to mark poster as failed', {
        posterId: poster.id,
        error: updateErr instanceof Error ? updateErr.message : String(updateErr),
      });
    }

    throw new Error(`Could not store poster in cache: ${backupReason}`);
  }

  // 4. Store cache path and backup timestamp in database (using tx if provided)
  try {
    await dbClient.poster.update({
      where: { id: poster.id },
      data: {
        localCachePath: cachePath,
        backedUpAt: new Date(),
      },
    });
  } catch (err) {
    logger.warn('[BACKUP_TRACKING] Failed to record cache path', {
      posterId: poster.id,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}
