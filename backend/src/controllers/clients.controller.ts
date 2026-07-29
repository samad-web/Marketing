import type { Request, Response } from 'express';
import { z } from 'zod';
import { clientRepo, syncLogRepo, posterSetRepo, formatRepo, recipientRepo } from '../repositories/index.js';
import { badRequest, notFound } from '../lib/errors.js';
import { fetchRows, diffRows } from '../services/sheet.service.js';
import { resolveConfig, sendMedia } from '../services/evolution.service.js';
import * as drive from '../services/drive.service.js';
import { consentUrl, oauthClient } from '../services/google.service.js';
import { encryptSecret } from '../lib/crypto.js';
import { withTimeout } from '../lib/timeout.js';
import { env } from '../config/env.js';
import { createClientWithProvisioning } from '../services/client.service.js';

export async function list(req: Request, res: Response) {
  const result = await clientRepo.listPaginated(100, undefined, 'next');
  res.json(result.items);
}

const upsertSchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1),
  timezone: z.string().default(env.timezoneDefault),
  // WhatsApp destination number for this client (digits, optional country code)
  phone: z.string().regex(/^\+?\d{8,15}$/, 'Enter a valid phone number (digits, optional +country code)').optional().or(z.literal('')),
  sheetId: z.string().optional(),
  sheetRange: z.string().optional(),
  sheetAuthMode: z.enum(['service_account', 'oauth']).optional(),
  // existing Drive folder shared with the service account (team drops posters here)
  driveFolderId: z.string().optional(),
  evolutionUrl: z.string().optional(),
  evolutionApiKey: z.string().optional(),
  evolutionInstance: z.string().optional(),
  waFormatId: z.string().optional(),
  // Inspiration fields (industries) this client draws poster references from.
  inspirationCategoryIds: z.array(z.string()).optional(),
});

export async function create(req: Request, res: Response) {
  const parsed = upsertSchema.safeParse(req.body);
  if (!parsed.success) throw badRequest(parsed.error.message);
  const client = await createClientWithProvisioning(parsed.data);
  res.status(201).json(client);
}

export async function update(req: Request, res: Response) {
  const client = await clientRepo.byId(req.params.id);
  if (!client) throw notFound('Client not found');
  const { inspirationCategoryIds, ...rest } = upsertSchema.partial().parse(req.body);
  const data: Record<string, unknown> = { ...rest };
  // Replace the client's full category set when the field is provided.
  if (inspirationCategoryIds !== undefined) {
    data.inspirationCategories = { set: inspirationCategoryIds.map((id) => ({ id })) };
  }
  res.json(await clientRepo.update(req.params.id, data));
}

export async function archive(req: Request, res: Response) {
  res.json(await clientRepo.archive(req.params.id));
}

export async function sync(req: Request, res: Response) {
  const client = await clientRepo.byId(req.params.id);
  if (!client) throw notFound('Client not found');
  const started = Date.now();
  try {
    const rows = await fetchRows(client);

    // Handle empty sheet (legitimate, not an error)
    if (rows.length === 0) {
      const log = await syncLogRepo.create({
        client: { connect: { id: client.id } },
        added: 0,
        updated: 0,
        skipped: 0,
        status: 'nochange',
        durationMs: Date.now() - started,
      });
      return res.json({ added: 0, skipped: 0, log, message: 'Sheet is empty. Add data rows to the sheet.' });
    }

    const existing = await posterSetRepo.existingHashes(client.id);
    const { fresh, skipped } = diffRows(rows, existing);
    const log = await syncLogRepo.create({
      client: { connect: { id: client.id } },
      added: fresh.length,
      updated: 0,
      skipped,
      status: fresh.length ? 'ok' : 'nochange',
      durationMs: Date.now() - started,
    });
    res.json({ added: fresh.length, skipped, log });
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    await syncLogRepo.create({
      client: { connect: { id: client.id } },
      status: 'error',
      durationMs: Date.now() - started,
      error: errorMessage,
    });

    // Distinguish error types for better frontend handling
    const status = (err as any)?.status || (err as any)?.code;
    if (status === 401 || errorMessage.includes('UNAUTHENTICATED')) {
      return res.status(401).json({
        error: 'Authentication failed',
        message: 'Your Google Sheet authentication expired. Please reconnect Google Sheets.',
        action: 'reconnect_google_sheets',
      });
    }

    if (status === 403 || errorMessage.includes('PERMISSION_DENIED')) {
      return res.status(403).json({
        error: 'Permission denied',
        message: 'You don\'t have permission to access this Google Sheet.',
        action: 'check_sheet_permissions',
      });
    }

    if (status === 404 || errorMessage.includes('not found')) {
      return res.status(404).json({
        error: 'Sheet not found',
        message: 'The Google Sheet ID is invalid or the sheet has been deleted.',
        action: 'verify_sheet_id',
      });
    }

    // Generic error
    throw badRequest(`Sync failed: ${errorMessage}`);
  }
}

export async function syncLogs(req: Request, res: Response) {
  res.json(await syncLogRepo.listByClient(req.params.id));
}

export async function testSheet(req: Request, res: Response) {
  const client = await clientRepo.byId(req.params.id);
  if (!client) throw notFound('Client not found');

  try {
    const rows = await fetchRows(client);

    // Success: sheet was fetched (even if empty)
    res.json({
      ok: true,
      rows: rows.length,
      message: rows.length === 0 ? 'Sheet is empty. Add data rows to the sheet.' : `Sheet loaded with ${rows.length} rows.`,
    });
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);

    // Distinguish error types for better frontend handling
    const status = (err as any)?.status || (err as any)?.code;
    if (status === 401 || errorMessage.includes('UNAUTHENTICATED')) {
      return res.status(401).json({
        error: 'Authentication failed',
        message: 'Your Google Sheet authentication expired. Please reconnect Google Sheets.',
        action: 'reconnect_google_sheets',
      });
    }

    if (status === 403 || errorMessage.includes('PERMISSION_DENIED')) {
      return res.status(403).json({
        error: 'Permission denied',
        message: 'You don\'t have permission to access this Google Sheet.',
        action: 'check_sheet_permissions',
      });
    }

    if (status === 404 || errorMessage.includes('not found')) {
      return res.status(404).json({
        error: 'Sheet not found',
        message: 'The Google Sheet ID is invalid or the sheet has been deleted.',
        action: 'verify_sheet_id',
      });
    }

    // Generic error
    throw badRequest(`Sheet test failed: ${errorMessage}`);
  }
}

export async function testDrive(req: Request, res: Response) {
  const client = await clientRepo.byId(req.params.id);
  if (!client) throw notFound('Client not found');
  const folderId = await drive.ensureClientFolder(client);
  if (folderId !== client.driveFolderId) await clientRepo.update(client.id, { driveFolderId: folderId });
  res.json({ ok: true, folderId });
}

export async function testEvolution(req: Request, res: Response) {
  const client = await clientRepo.byId(req.params.id);
  if (!client) throw notFound('Client not found');
  const cfg = resolveConfig(client);
  res.json({ ok: Boolean(cfg.url && cfg.instance), config: { url: cfg.url, instance: cfg.instance } });
}

export async function oauthStart(req: Request, res: Response) {
  res.json({ url: consentUrl(req.params.id) });
}

export async function oauthCallback(req: Request, res: Response) {
  const { code, state } = req.query as { code?: string; state?: string };
  if (!code || !state) throw badRequest('Missing code/state');
  const { tokens } = await oauthClient().getToken(code);
  if (!tokens.refresh_token) throw badRequest('No refresh token returned — revoke and retry with prompt=consent');
  await clientRepo.update(state, {
    sheetAuthMode: 'oauth',
    googleOAuthRefreshToken: encryptSecret(tokens.refresh_token),
  });
  res.json({ ok: true });
}

export async function overview(req: Request, res: Response) {
  const client = await clientRepo.byId(req.params.id);
  if (!client) throw notFound('Client not found');
  // Drive quota is a live Google API call; cap it so a slow/unreachable Drive
  // can't stall the dashboard. null = "unknown" rather than a hung request.
  const [sets, recipients, driveFrac] = await Promise.all([
    posterSetRepo.listByClient(client.id),
    recipientRepo.listByClient(client.id),
    withTimeout<number | null>(drive.quotaUsedFraction(), 3000, null),
  ]);
  res.json({
    client,
    setCount: sets.length,
    posterCount: sets.reduce((a, s) => a + s.posters.length, 0),
    recipientCount: recipients.filter((r) => r.active).length,
    driveUsedFraction: driveFrac,
  });
}
