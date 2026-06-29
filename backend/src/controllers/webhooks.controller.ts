import type { Request, Response } from 'express';
import { z } from 'zod';
import { clientRepo } from '../repositories/index.js';
import { createClientWithProvisioning } from '../services/client.service.js';
import { badRequest } from '../lib/errors.js';
import { env } from '../config/env.js';

/**
 * Payload for the inbound "create client" webhook. Only `name` is required;
 * everything else is optional and falls back to a sensible default (or is
 * auto-provisioned). Unknown keys are ignored.
 */
const createClientSchema = z.object({
  name: z.string().min(1, 'name is required'),
  slug: z.string().min(1).optional(),
  timezone: z.string().optional().default(env.timezoneDefault),
  phone: z
    .string()
    .regex(/^\+?\d{8,15}$/, 'phone must be 8–15 digits with an optional leading +country code')
    .optional(),
  sheetId: z.string().optional(),
  sheetRange: z.string().optional(),
  driveFolderId: z.string().optional(),
  evolutionUrl: z.string().optional(),
  evolutionApiKey: z.string().optional(),
  evolutionInstance: z.string().optional(),
  waFormatId: z.string().optional(),
  inspirationCategoryIds: z.array(z.string()).optional(),
});

/**
 * POST /api/webhooks/clients — create a client from an external system.
 * Secured upstream by `requireWebhookSecret`. Idempotent when the caller
 * supplies a stable `slug`: a repeat call returns the existing client instead
 * of creating a duplicate (webhooks get retried).
 */
export async function createClient(req: Request, res: Response) {
  const parsed = createClientSchema.safeParse(req.body);
  if (!parsed.success) {
    throw badRequest(parsed.error.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join('; '));
  }
  const input = parsed.data;

  // Idempotency: an explicit, already-used slug returns the existing client.
  if (input.slug) {
    const existing = await clientRepo.bySlug(input.slug);
    if (existing) return res.status(200).json({ created: false, client: existing });
  }

  const client = await createClientWithProvisioning(input);
  res.status(201).json({ created: true, client });
}

/** Strip separators from a raw phone, keeping digits and an optional leading +. */
function normalizePhone(raw: string): string {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, '');
  return (trimmed.startsWith('+') ? '+' : '') + digits;
}

/**
 * Payload sent by the evokz.in landing page when a lead subscribes. Mirrors the
 * landing-page form columns. `mobile` becomes the client's WhatsApp `phone`;
 * `lead_id` is the idempotency key. `created_at` is accepted but informational.
 */
const onboardLeadSchema = z.object({
  lead_id: z.string().min(1, 'lead_id is required').max(50),
  name: z.string().min(1, 'name is required').max(255),
  email: z.string().email('email must be a valid email address').max(255),
  mobile: z.string().min(1, 'mobile is required').max(20),
  plan: z.string().min(1, 'plan is required').max(100),
  created_at: z.union([z.string(), z.number()]).optional(),
});

/**
 * POST /api/webhooks/leads — onboard a client from a landing-page lead.
 * Secured upstream by `requireWebhookSecret`. Idempotent on `lead_id`: a retried
 * webhook for the same lead returns the existing client (200) instead of
 * creating a duplicate. New leads create a client (201) and best-effort
 * provision its Google Drive folder + master-sheet tab.
 */
export async function onboardLead(req: Request, res: Response) {
  const parsed = onboardLeadSchema.safeParse(req.body);
  if (!parsed.success) {
    throw badRequest(parsed.error.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join('; '));
  }
  const lead = parsed.data;

  // Idempotency: a lead we've already onboarded returns the existing client.
  const existing = await clientRepo.byLeadId(lead.lead_id);
  if (existing) return res.status(200).json({ created: false, client: existing });

  const phone = normalizePhone(lead.mobile);
  if (!/^\+?\d{8,15}$/.test(phone)) {
    throw badRequest('mobile must contain 8–15 digits with an optional leading +country code');
  }

  const client = await createClientWithProvisioning({
    name: lead.name,
    phone,
    email: lead.email,
    plan: lead.plan,
    leadId: lead.lead_id,
  });
  res.status(201).json({ created: true, client });
}
