import type { Request, Response } from 'express';
import { z } from 'zod';
import { inspirationCategoryRepo, inspirationRepo } from '../repositories/index.js';
import * as inspiration from '../services/inspiration.service.js';
import * as cache from '../services/cache.service.js';
import { verifyMediaToken } from '../lib/crypto.js';
import { badRequest, notFound } from '../lib/errors.js';

/** Shape a category for the API: counts + tokenized image URLs. */
function categoryDTO(c: { id: string; name: string; slug: string; description: string | null; stylePrompt: string | null; createdAt: Date; _count?: { inspirations: number } }) {
  return {
    id: c.id, name: c.name, slug: c.slug, description: c.description,
    stylePrompt: c.stylePrompt, createdAt: c.createdAt,
    imageCount: c._count?.inspirations ?? 0,
  };
}

export async function listCategories(req: Request, res: Response) {
  const result = await inspirationCategoryRepo.listPaginated(100, undefined, 'next');
  res.json(result.items.map(categoryDTO));
}

export async function getCategory(req: Request, res: Response) {
  const cat = await inspirationCategoryRepo.byId(req.params.categoryId);
  if (!cat) throw notFound('Category not found');
  res.json({
    ...categoryDTO({ ...cat, _count: { inspirations: cat.inspirations.length } }),
    images: cat.inspirations.map((i) => ({
      id: i.id, fileName: i.fileName, mimeType: i.mimeType,
      width: i.width, height: i.height, sizeBytes: i.sizeBytes,
      url: cache.publicInspirationUrl(i.id), createdAt: i.createdAt,
    })),
  });
}

const categorySchema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string().optional(),
  stylePrompt: z.string().optional(),
});

export async function createCategory(req: Request, res: Response) {
  const p = categorySchema.safeParse(req.body);
  if (!p.success) throw badRequest(p.error.issues[0]?.message ?? 'Invalid category');
  res.status(201).json(categoryDTO(await inspiration.createCategory(p.data)));
}

export async function updateCategory(req: Request, res: Response) {
  const existing = await inspirationCategoryRepo.byId(req.params.categoryId);
  if (!existing) throw notFound('Category not found');
  const p = categorySchema.partial().safeParse(req.body);
  if (!p.success) throw badRequest(p.error.issues[0]?.message ?? 'Invalid category');
  res.json(categoryDTO(await inspiration.updateCategory(existing.id, p.data)));
}

export async function deleteCategory(req: Request, res: Response) {
  await inspiration.deleteCategory(req.params.categoryId);
  res.json({ deleted: true });
}

export async function uploadImage(req: Request, res: Response) {
  const file = (req as Request & { file?: Express.Multer.File }).file;
  if (!file) throw badRequest('No file uploaded');
  if (!file.mimetype.startsWith('image/')) throw badRequest('Only image files are allowed');
  const insp = await inspiration.addImage(req.params.categoryId, file);
  res.status(201).json({
    id: insp.id, fileName: insp.fileName, mimeType: insp.mimeType,
    width: insp.width, height: insp.height, sizeBytes: insp.sizeBytes,
    url: cache.publicInspirationUrl(insp.id), createdAt: insp.createdAt,
  });
}

export async function deleteImage(req: Request, res: Response) {
  await inspiration.deleteImage(req.params.inspirationId);
  res.json({ deleted: true });
}

/** Serve an inspiration image's bytes, gated by a short-lived HMAC token (like
 *  the poster /cache route) so the URL works in <img> tags without a bearer. */
export async function serveImage(req: Request, res: Response) {
  const id = req.params.inspirationId;
  const token = typeof req.query.t === 'string' ? req.query.t : undefined;
  if (!verifyMediaToken(id, token)) throw notFound('Not found');
  const insp = await inspirationRepo.byId(id);
  if (!insp) throw notFound('Not found');
  const buffer = await cache.getInspiration(id);
  if (!buffer) throw notFound('Not found');
  res.set({ 'Content-Type': insp.mimeType ?? 'image/png', 'Cache-Control': 'public, max-age=86400' });
  res.send(buffer);
}
