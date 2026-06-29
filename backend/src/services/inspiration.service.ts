import type { Inspiration, InspirationCategory } from '@prisma/client';
import sharp from 'sharp';
import { inspirationCategoryRepo, inspirationRepo } from '../repositories/index.js';
import * as cache from './cache.service.js';
import { slugify } from './client.service.js';
import { logger } from '../lib/logger.js';

/** Find a category slug not yet taken, suffixing -2, -3, … on collision. */
async function uniqueSlug(base: string): Promise<string> {
  let slug = base;
  for (let i = 2; await inspirationCategoryRepo.bySlug(slug); i++) slug = `${base}-${i}`;
  return slug;
}

export interface CreateCategoryInput {
  name: string;
  description?: string;
  stylePrompt?: string;
}

export async function createCategory(input: CreateCategoryInput): Promise<InspirationCategory> {
  const slug = await uniqueSlug(slugify(input.name));
  return inspirationCategoryRepo.create({
    name: input.name.trim(),
    slug,
    description: input.description?.trim() || null,
    stylePrompt: input.stylePrompt?.trim() || null,
  });
}

export async function updateCategory(
  id: string,
  input: Partial<CreateCategoryInput>,
): Promise<InspirationCategory> {
  const data: Record<string, unknown> = {};
  if (input.name !== undefined) data.name = input.name.trim();
  if (input.description !== undefined) data.description = input.description.trim() || null;
  if (input.stylePrompt !== undefined) data.stylePrompt = input.stylePrompt.trim() || null;
  return inspirationCategoryRepo.update(id, data);
}

/** Delete a category and purge every reference image's cached bytes. */
export async function deleteCategory(id: string): Promise<void> {
  const cat = await inspirationCategoryRepo.byId(id);
  if (!cat) throw new Error('Category not found');
  for (const insp of cat.inspirations) await cache.removeInspiration(insp.id);
  // DB rows cascade-delete via the Inspiration → Category relation.
  await inspirationCategoryRepo.delete(id);
}

/** Add a reference image to a category: store bytes in the cache + a metadata row. */
export async function addImage(
  categoryId: string,
  file: { originalname: string; mimetype: string; buffer: Buffer },
): Promise<Inspiration> {
  const cat = await inspirationCategoryRepo.byId(categoryId);
  if (!cat) throw new Error('Category not found');

  // Probe dimensions (best-effort — never block the upload on a bad probe).
  let width: number | null = null;
  let height: number | null = null;
  try {
    const meta = await sharp(file.buffer).metadata();
    width = meta.width ?? null;
    height = meta.height ?? null;
  } catch (err) {
    logger.warn('Inspiration image probe failed', { err: String(err) });
  }

  const insp = await inspirationRepo.create({
    category: { connect: { id: categoryId } },
    fileName: file.originalname,
    mimeType: file.mimetype,
    width,
    height,
    sizeBytes: file.buffer.length,
  });
  await cache.putInspiration(insp.id, file.buffer);
  return insp;
}

export async function deleteImage(inspirationId: string): Promise<void> {
  const insp = await inspirationRepo.byId(inspirationId);
  if (!insp) throw new Error('Inspiration not found');
  await cache.removeInspiration(insp.id);
  await inspirationRepo.delete(insp.id);
}

/** Load a category's reference images as buffers for image-to-image generation.
 *  Skips any whose cached bytes are missing. Capped at `limit` (OpenAI edits
 *  accepts a small number of reference images). */
export async function loadRefImages(
  categoryId: string,
  limit = 6,
): Promise<{ buffer: Buffer; fileName: string; mimeType: string }[]> {
  const rows = await inspirationRepo.listByCategory(categoryId);
  const out: { buffer: Buffer; fileName: string; mimeType: string }[] = [];
  for (const r of rows.slice(0, limit)) {
    const buffer = await cache.getInspiration(r.id);
    if (buffer) out.push({ buffer, fileName: r.fileName, mimeType: r.mimeType ?? 'image/png' });
  }
  return out;
}
