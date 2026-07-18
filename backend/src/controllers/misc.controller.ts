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

const EMPTY_COUNTS = { waiting: 0, active: 0, completed: 0, failed: 0, delayed: 0, paused: 0 };

/* ---------- recipients ---------- */
export async function listRecipients(req: Request, res: Response) {
  res.json(await recipientRepo.listByClient(req.params.id));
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
  res.json(await templateRepo.listByClient(req.params.id));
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
  res.status(201).json(
    await templateRepo.create({
      name: p.data.name,
      baseWidth: p.data.baseWidth ?? 1080,
      baseHeight: p.data.baseHeight ?? 1080,
      safeZoneJson: p.data.safeZone,
      layersJson: p.data.layers,
      defaultFormats: p.data.defaultFormats,
      client: { connect: { id: req.params.id } },
    }),
  );
}

export async function updateTemplate(req: Request, res: Response) {
  const existing = await templateRepo.byIdForClient(req.params.id, req.params.templateId);
  if (!existing) throw notFound('Template not found');
  const p = templateSchema.partial().safeParse(req.body);
  if (!p.success) throw badRequest(p.error.message);
  const { safeZone, layers, ...rest } = p.data;
  res.json(
    await templateRepo.update(existing.id, {
      ...rest,
      ...(safeZone ? { safeZoneJson: safeZone } : {}),
      ...(layers ? { layersJson: layers } : {}),
    }),
  );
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
export async function listFormats(_req: Request, res: Response) {
  res.json(await formatRepo.list());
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
export async function listUsers(_req: Request, res: Response) {
  const users = await userRepo.list();
  res.json(users.map(({ passwordHash, ...u }) => u));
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
