import type { Request, Response } from 'express';
import { z } from 'zod';
import { driveAssetRepo, assetScheduleRepo, clientRepo } from '../repositories/index.js';
import * as assetService from '../services/asset.service.js';
import { fetchRawRows, writeSheet, effectiveSheet } from '../services/sheet.service.js';
import { badRequest, notFound } from '../lib/errors.js';

/* ---------- Drive assets (view + upload) ---------- */

/** List cached asset rows. Pass ?sync=1 to re-scan the Drive folder first. */
export async function listAssets(req: Request, res: Response) {
  if (req.query.sync === '1' || req.query.sync === 'true') {
    res.json(await assetService.syncAssets(req.params.id));
    return;
  }
  const result = await driveAssetRepo.listByClientPaginated(req.params.id, 100, undefined, 'next');
  res.json(result.items);
}

export async function syncAssets(req: Request, res: Response) {
  res.json(await assetService.syncAssets(req.params.id));
}

export async function uploadAsset(req: Request, res: Response) {
  const file = req.file;
  if (!file) throw badRequest('No file uploaded (field name: file)');
  if (!file.mimetype.startsWith('image/')) throw badRequest('Only image files are allowed');
  res.status(201).json(await assetService.uploadAsset(req.params.id, file));
}

export async function deleteAsset(req: Request, res: Response) {
  await assetService.deleteAsset(req.params.id, req.params.assetId);
  res.json({ deleted: true });
}

/* ---------- asset schedules (scheduled send) ---------- */

export async function listAssetSchedules(req: Request, res: Response) {
  const result = await assetScheduleRepo.listByClientPaginated(req.params.id, 100, undefined, 'next');
  res.json(result.items);
}

const scheduleSchema = z.object({
  assetId: z.string().min(1),
  caption: z.string().optional(),
  recipientGroup: z.string().optional(),
  frequency: z.enum(['once', 'daily', 'weekly', 'monthly', 'yearly']).default('once'),
  scheduledFor: z.string().datetime({ offset: true }).or(z.string().min(1)),
});

export async function createAssetSchedule(req: Request, res: Response) {
  const p = scheduleSchema.safeParse(req.body);
  if (!p.success) throw badRequest(p.error.issues[0]?.message ?? 'Invalid schedule');

  const asset = await driveAssetRepo.byId(p.data.assetId);
  if (!asset || asset.clientId !== req.params.id) throw notFound('Asset not found');

  const when = new Date(p.data.scheduledFor);
  if (Number.isNaN(when.getTime())) throw badRequest('Invalid scheduledFor date');

  res.status(201).json(
    await assetScheduleRepo.create({
      client: { connect: { id: req.params.id } },
      asset: { connect: { id: p.data.assetId } },
      caption: p.data.caption,
      recipientGroup: p.data.recipientGroup || null,
      frequency: p.data.frequency,
      scheduledFor: when,
      nextFireAt: when, // first occurrence; cron advances it after each fire
    }),
  );
}

export async function deleteAssetSchedule(req: Request, res: Response) {
  const sched = await assetScheduleRepo.byIdWithClient(req.params.scheduleId);
  if (!sched || sched.clientId !== req.params.id) throw notFound('Schedule not found');
  await assetScheduleRepo.delete(sched.id);
  res.json({ deleted: true });
}

/* ---------- sheet (reference only) ---------- */

/** Read the client's configured Google Sheet rows for display ("the idea").
 *  Contract-free: shows whatever columns the sheet actually has. */
export async function sheetRows(req: Request, res: Response) {
  const client = await clientRepo.byId(req.params.id);
  if (!client) throw notFound('Client not found');
  const eff = effectiveSheet(client);
  const { header, rows } = eff.sheetId ? await fetchRawRows(client) : { header: [], rows: [] };
  res.json({ sheetId: eff.sheetId || null, sheetRange: eff.range, header, rows });
}

const writeSheetSchema = z.object({
  header: z.array(z.string()).min(1),
  rows: z.array(z.record(z.string())),
});

/** Overwrite the client's Google Sheet with an edited grid (header + rows). */
export async function updateSheet(req: Request, res: Response) {
  const client = await clientRepo.byId(req.params.id);
  if (!client) throw notFound('Client not found');
  if (!effectiveSheet(client).sheetId) throw badRequest('No sheet configured (set GOOGLE_SHEET_ID in the backend .env)');
  const p = writeSheetSchema.safeParse(req.body);
  if (!p.success) throw badRequest(p.error.issues[0]?.message ?? 'Invalid sheet payload');
  const written = await writeSheet(client, p.data.header, p.data.rows);
  const { header, rows } = await fetchRawRows(client);
  res.json({ written, header, rows });
}
