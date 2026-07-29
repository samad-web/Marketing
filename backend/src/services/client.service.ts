import { Prisma, type Client } from '@prisma/client';
import { clientRepo } from '../repositories/index.js';
import { createClientSheetTab } from './sheet.service.js';
import * as drive from './drive.service.js';
import { env } from '../config/env.js';
import { conflict } from '../lib/errors.js';
import { logger } from '../lib/logger.js';

/** Lowercase, hyphenated, URL-safe slug derived from a free-form name. */
export function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '') // strip accents
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'client'
  );
}

/** Find a slug not yet taken, suffixing -2, -3, … on collision. */
async function uniqueSlug(base: string): Promise<string> {
  let slug = base;
  for (let i = 2; await clientRepo.bySlug(slug); i++) slug = `${base}-${i}`;
  return slug;
}

export interface CreateClientInput {
  name: string;
  /** If omitted, derived from `name` and made unique. */
  slug?: string;
  timezone?: string;
  phone?: string;
  /** Contact email captured at onboarding. */
  email?: string;
  /** Subscribed plan name (free-form, from the landing page). */
  plan?: string;
  /** External lead id from the landing page — unique, used for idempotency. */
  leadId?: string;
  sheetId?: string;
  sheetRange?: string;
  sheetAuthMode?: 'service_account' | 'oauth';
  driveFolderId?: string;
  evolutionUrl?: string;
  evolutionApiKey?: string;
  evolutionInstance?: string;
  waFormatId?: string;
  /** Inspiration category ids to tag this client with at creation. */
  inspirationCategoryIds?: string[];
}

/**
 * Create a client and best-effort auto-provision its Google resources — a Drive
 * subfolder under DRIVE_ROOT_FOLDER_ID and a dedicated tab in the master sheet.
 * Shared by the authed `POST /clients` endpoint and the inbound client webhook
 * so both behave identically. Google provisioning never fails creation.
 *
 * Slug rules: an explicit `slug` is used as-is (collision → 409 conflict); an
 * omitted slug is derived from `name` and auto-suffixed to stay unique.
 */
export async function createClientWithProvisioning(input: CreateClientInput): Promise<Client> {
  const slug = input.slug?.trim() ? input.slug.trim() : await uniqueSlug(slugify(input.name));
  const { inspirationCategoryIds, ...rest } = input;
  const data: Prisma.ClientCreateInput = {
    ...rest,
    slug,
    phone: input.phone?.trim() || undefined,
    email: input.email?.trim() || undefined,
    plan: input.plan?.trim() || undefined,
    leadId: input.leadId?.trim() || undefined,
    ...(inspirationCategoryIds?.length
      ? { inspirationCategories: { connect: inspirationCategoryIds.map((id) => ({ id })) } }
      : {}),
  };

  let client: Client;
  try {
    client = await clientRepo.create(data);
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw conflict(`A client with slug "${slug}" already exists`);
    }
    throw err;
  }

  const updates: { driveFolderId?: string; sheetId?: string; sheetRange?: string; evolutionInstance?: string } = {};

  // 1. Drive subfolder under DRIVE_ROOT_FOLDER_ID (needs Editor on the parent).
  if (!client.driveFolderId && env.google.driveRootFolderId) {
    try {
      updates.driveFolderId = await drive.ensureSubFolder(client, env.google.driveRootFolderId, client.name);
    } catch (err) {
      logger.warn('Could not auto-create client Drive folder', { clientId: client.id, err: String(err) });
    }
  }

  // 2. A dedicated tab for this client in the shared master spreadsheet.
  if (!client.sheetId && env.google.sheetId) {
    try {
      const seeded = await createClientSheetTab(client, client.name);
      updates.sheetId = seeded.sheetId;
      updates.sheetRange = seeded.range;
    } catch (err) {
      logger.warn('Could not auto-create client sheet tab', { clientId: client.id, err: String(err) });
    }
  }

  // 3. Set default Evolution instance.
  if (!client.evolutionInstance && env.evolution.instance) {
    updates.evolutionInstance = env.evolution.instance;
  }

  return Object.keys(updates).length ? clientRepo.update(client.id, updates) : client;
}
