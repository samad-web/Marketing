import type { Request, Response } from 'express';
import { z } from 'zod';
import { parsePhoneNumberFromString } from 'libphonenumber-js';
import {
  recipientRepo, templateRepo, formatRepo, sendLogRepo, clientRepo, userRepo, posterSetRepo,
} from '../repositories/index.js';
import { prisma } from '../lib/prisma.js';
import { generateQueue, dispatchQueue, connection } from '../lib/queue.js';
import { withTimeout } from '../lib/timeout.js';
import { aiConfigured, activeModel } from '../services/ai-image.service.js';
import { badRequest, notFound } from '../lib/errors.js';
import {
  listAuditEvents, getEntityAuditHistory, getUserAuditHistory, getAuditStats, exportAuditEvents,
} from '../services/audit.service.js';

const EMPTY_COUNTS = { waiting: 0, active: 0, completed: 0, failed: 0, delayed: 0, paused: 0 };

/* ---------- recipients ---------- */
export async function listRecipients(req: Request, res: Response) {
  const result = await recipientRepo.listByClientPaginated(req.params.id, 100, undefined, 'next');
  res.json(result.items);
}

const recipientSchema = z.object({
  name: z.string().min(1),
  // Mobile number must be exactly 10 digits, numbers only.
  phone: z.string().regex(/^\d{10}$/, 'Mobile number must be exactly 10 digits'),
  groupTag: z.string().optional(),
  active: z.boolean().optional(),
});

function isValidPhone(phone: string) {
  return parsePhoneNumberFromString(phone, 'IN')?.isValid() ?? false;
}

export async function createRecipient(req: Request, res: Response) {
  const parsed = recipientSchema.safeParse(req.body);
  if (!parsed.success) throw badRequest(parsed.error.message);
  res.status(201).json(
    await recipientRepo.create({
      ...parsed.data,
      valid: isValidPhone(parsed.data.phone),
      client: { connect: { id: req.params.id } },
    }),
  );
}

export async function bulkRecipients(req: Request, res: Response) {
  const rows = z.array(recipientSchema).safeParse(req.body);
  if (!rows.success) throw badRequest(rows.error.issues[0]?.message ?? 'Expected an array of recipients');
  const data = rows.data.map((r) => ({
    name: r.name,
    phone: r.phone,
    groupTag: r.groupTag ?? null,
    active: r.active ?? true,
    valid: isValidPhone(r.phone),
    clientId: req.params.id,
  }));
  res.status(201).json(await recipientRepo.createMany(data));
}

export async function updateRecipient(req: Request, res: Response) {
  const existing = await recipientRepo.byIdForClient(req.params.id, req.params.recipientId);
  if (!existing) throw notFound('Recipient not found');
  // Whitelist updatable fields (no clientId reassignment) and recompute `valid`
  // when the phone changes.
  const p = recipientSchema.partial().safeParse(req.body);
  if (!p.success) throw badRequest(p.error.issues[0]?.message ?? 'Invalid recipient');
  const data: Record<string, unknown> = { ...p.data };
  if (p.data.phone !== undefined) data.valid = isValidPhone(p.data.phone);
  res.json(await recipientRepo.update(existing.id, data));
}

export async function deleteRecipient(req: Request, res: Response) {
  const existing = await recipientRepo.byIdForClient(req.params.id, req.params.recipientId);
  if (!existing) throw notFound('Recipient not found');
  await recipientRepo.delete(existing.id);
  res.json({ deleted: true });
}

/* ---------- templates ---------- */
export async function listTemplates(req: Request, res: Response) {
  const result = await templateRepo.listByClientPaginated(req.params.id, 100, undefined, 'next');
  res.json(result.items);
}

const templateSchema = z.object({
  name: z.string().min(1),
  baseWidth: z.number().optional(),
  baseHeight: z.number().optional(),
  safeZone: z.object({ top: z.number(), right: z.number(), bottom: z.number(), left: z.number() }),
  layers: z.array(z.any()),
  defaultFormats: z.array(z.string()),
});

export async function createTemplate(req: Request, res: Response) {
  const p = templateSchema.safeParse(req.body);
  if (!p.success) throw badRequest(p.error.message);

  const { prisma } = await import('../lib/prisma.js');

  // Create the template
  const template = await templateRepo.create({
    name: p.data.name,
    client: { connect: { id: req.params.id } },
  });

  // Create Version 1 directly with initial data
  const version = await prisma.posterTemplateVersion.create({
    data: {
      templateId: template.id,
      versionNumber: 1,
      description: 'Initial version',
      baseWidth: p.data.baseWidth ?? 1080,
      baseHeight: p.data.baseHeight ?? 1080,
      safeZoneJson: p.data.safeZone,
      layersJson: p.data.layers,
      defaultFormats: p.data.defaultFormats,
      createdBy: (req as any).user?.id,
    },
  });

  // Update template.currentVersionId
  const updated = await templateRepo.update(template.id, {
    currentVersion: { connect: { id: version.id } },
  });
  res.status(201).json(updated);
}

export async function updateTemplate(req: Request, res: Response) {
  const existing = await templateRepo.byIdForClient(req.params.id, req.params.templateId);
  if (!existing) throw notFound('Template not found');
  const p = templateSchema.partial().safeParse(req.body);
  if (!p.success) throw badRequest(p.error.message);

  const { createVersion, latestVersionNumber } = await import('../services/template-version.service.js');
  const { prisma } = await import('../lib/prisma.js');

  // Check if we have a current version; if not, create Version 1 first
  let currentVersion = existing.currentVersion;
  if (!currentVersion) {
    const vNum = await latestVersionNumber(existing.id);
    if (vNum === 0) {
      // Create Version 1 with defaults
      currentVersion = await prisma.posterTemplateVersion.create({
        data: {
          templateId: existing.id,
          versionNumber: 1,
          safeZoneJson: { top: 7, right: 7, bottom: 7, left: 7 } as any,
          layersJson: [] as any,
          defaultFormats: [],
        },
      });
      await templateRepo.update(existing.id, {
        currentVersion: { connect: { id: currentVersion.id } },
      });
    }
  }

  // Create new version with updated fields
  const { safeZone, layers, ...rest } = p.data;
  const nextVersionNum = (currentVersion?.versionNumber ?? 0) + 1;

  const newVersion = await prisma.posterTemplateVersion.create({
    data: {
      templateId: existing.id,
      versionNumber: nextVersionNum,
      description: `Version ${nextVersionNum}`,
      baseWidth: p.data.baseWidth ?? currentVersion?.baseWidth ?? 1080,
      baseHeight: p.data.baseHeight ?? currentVersion?.baseHeight ?? 1080,
      safeZoneJson: safeZone ?? currentVersion?.safeZoneJson ?? { top: 7, right: 7, bottom: 7, left: 7 },
      layersJson: layers ?? currentVersion?.layersJson ?? [],
      defaultFormats: p.data.defaultFormats ?? currentVersion?.defaultFormats ?? [],
      createdBy: (req as any).user?.id,
    },
  });

  // Update template.currentVersionId
  const updated = await templateRepo.update(existing.id, {
    currentVersion: { connect: { id: newVersion.id } },
  });

  // Log audit
  await prisma.templateVersionAudit.create({
    data: {
      templateId: existing.id,
      previousVersion: currentVersion?.versionNumber ?? 0,
      newVersion: nextVersionNum,
      reason: 'Template updated',
      userId: (req as any).user?.id,
    },
  });

  res.json(updated);
}

/* ---------- schedule ---------- */
export async function getSchedule(req: Request, res: Response) {
  const client = await clientRepo.byId(req.params.id);
  if (!client) throw notFound('Client not found');
  const upcoming = await posterSetRepo.upcoming(client.id);
  res.json({ waFormatId: client.waFormatId, timezone: client.timezone, upcoming });
}

const scheduleSchema = z.object({ waFormatId: z.string().optional(), timezone: z.string().optional() });
export async function updateSchedule(req: Request, res: Response) {
  const p = scheduleSchema.safeParse(req.body);
  if (!p.success) throw badRequest(p.error.message);
  res.json(await clientRepo.update(req.params.id, p.data));
}

/* ---------- logs ---------- */
export async function listLogs(req: Request, res: Response) {
  const status = (req.query.status as string) ?? 'all';
  const page = Number(req.query.page ?? 1);
  const take = Number(req.query.pageSize ?? 50);
  res.json(await sendLogRepo.listByClient(req.params.id, status, take, (page - 1) * take));
}

/* ---------- social formats (admin) ---------- */
export async function listFormats(req: Request, res: Response) {
  // Returns a bare array, like every other list endpoint the UI consumes
  // (api.formats() is typed Promise<SocialFormatDTO[]>). Wrapping it in
  // { items, pagination } made AI Studio blow up on `formats.map`.
  const activeOnly = req.query.activeOnly === 'true';
  const result = await formatRepo.listPaginated(500, undefined, activeOnly, 'next');
  res.json(result.items);
}

const formatSchema = z.object({
  name: z.string().min(1),
  platform: z.string().min(1),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  slug: z.string().min(1),
  isDefault: z.boolean().optional(),
  active: z.boolean().optional(),
});

export async function createFormat(req: Request, res: Response) {
  const p = formatSchema.safeParse(req.body);
  if (!p.success) throw badRequest(p.error.message);
  res.status(201).json(await formatRepo.create(p.data));
}

export async function updateFormat(req: Request, res: Response) {
  const p = formatSchema.partial().safeParse(req.body);
  if (!p.success) throw badRequest(p.error.message);
  res.json(await formatRepo.update(req.params.formatId, p.data));
}

/* ---------- users (admin) ---------- */
export async function listUsers(req: Request, res: Response) {
  const result = await userRepo.listPaginated(100, undefined, 'next');
  const items = result.items.map(({ passwordHash, ...u }) => u);
  res.json(items);
}

/* ---------- health + stats ---------- */
export async function health(_req: Request, res: Response) {
  const checks: Record<string, string> = {};
  let healthy = true;

  try {
    await prisma.$queryRaw`SELECT 1`;
    checks.db = 'up';
  } catch (err) {
    checks.db = 'down';
    healthy = false;
    checks.db_error = err instanceof Error ? err.message : String(err);
  }

  // ping() buffers forever if Redis is down (maxRetriesPerRequest: null), so the
  // catch would never fire — race it against a timeout that reports 'down'.
  checks.redis = await withTimeout(
    connection.ping().then(() => 'up'),
    2000,
    'down'
  );
  if (checks.redis === 'down') {
    healthy = false;
  }

  // Return 503 if critical services are down
  const statusCode = healthy ? 200 : 503;
  res.status(statusCode).json({
    status: healthy ? 'ok' : 'degraded',
    timestamp: new Date().toISOString(),
    checks,
  });
}

export async function stats(_req: Request, res: Response) {
  // Queue counts need Redis. If Redis is down the ioredis command buffers and
  // retries forever (maxRetriesPerRequest: null), so cap each at 2.5s and fall
  // back to zeros rather than hanging the request (and the UI spinner) forever.
  const [generateCounts, dispatchCounts, clients] = await Promise.all([
    withTimeout(generateQueue.getJobCounts(), 2500, EMPTY_COUNTS),
    withTimeout(dispatchQueue.getJobCounts(), 2500, EMPTY_COUNTS),
    clientRepo.list(),
  ]);
  res.json({
    queue: { generate: generateCounts, dispatch: dispatchCounts },
    clientCount: clients.length,
    ai: { configured: aiConfigured(), model: activeModel() },
  });
}

/* ---------- audit logs ---------- */
export async function listAuditLogs(req: Request, res: Response) {
  const page = Number(req.query.page ?? 1);
  const take = Number(req.query.pageSize ?? 50);
  const eventType = req.query.eventType as string | undefined;
  const severity = req.query.severity as string | undefined;

  const result = await listAuditEvents(
    req.params.id,
    { eventType: eventType as any, severity: severity as any },
    take,
    (page - 1) * take
  );
  res.json(result);
}

export async function getEntityAuditLog(req: Request, res: Response) {
  const { entityType, entityId } = req.query;
  if (!entityType || !entityId) throw badRequest('entityType and entityId required');

  const events = await getEntityAuditHistory(
    req.params.id,
    String(entityType),
    String(entityId),
    50
  );
  res.json({ events });
}

export async function getUserAuditLog(req: Request, res: Response) {
  const { userId } = req.query;
  if (!userId) throw badRequest('userId required');

  const events = await getUserAuditHistory(req.params.id, String(userId), 50);
  res.json({ events });
}

export async function getAuditSummary(req: Request, res: Response) {
  const days = Number(req.query.days ?? 30);
  const since = new Date();
  since.setDate(since.getDate() - days);

  const stats = await getAuditStats(req.params.id, since);
  res.json({ days, stats });
}

export async function exportAuditLog(req: Request, res: Response) {
  const format = (req.query.format as 'json' | 'csv') ?? 'json';
  const days = Number(req.query.days ?? 30);

  const since = new Date();
  since.setDate(since.getDate() - days);

  const data = await exportAuditEvents(req.params.id, format, { startDate: since });

  if (format === 'csv') {
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="audit-logs-${new Date().toISOString().slice(0, 10)}.csv"`);
  } else {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="audit-logs-${new Date().toISOString().slice(0, 10)}.json"`);
  }

  res.send(data);
}
