import { prisma } from '../lib/prisma.js';
import type { Prisma } from '@prisma/client';

/* ============================================================
   Repositories — the only layer that talks to Prisma directly.
   Services compose these; controllers never import prisma.
   ============================================================ */

// Surface the client's tagged inspiration categories (id + name) on every read
// so the UI can show/select them without an extra round-trip.
const withCategories = { inspirationCategories: { select: { id: true, name: true, slug: true } } } as const;

export const clientRepo = {
  list: () => prisma.client.findMany({ orderBy: { createdAt: 'asc' }, include: withCategories }),
  byId: (id: string) => prisma.client.findUnique({ where: { id }, include: withCategories }),
  bySlug: (slug: string) => prisma.client.findUnique({ where: { slug } }),
  byLeadId: (leadId: string) => prisma.client.findUnique({ where: { leadId } }),
  create: (data: Prisma.ClientCreateInput) => prisma.client.create({ data, include: withCategories }),
  update: (id: string, data: Prisma.ClientUpdateInput) => prisma.client.update({ where: { id }, data, include: withCategories }),
  archive: (id: string) => prisma.client.update({ where: { id }, data: { active: false } }),
};

export const formatRepo = {
  list: (activeOnly = false) =>
    prisma.socialFormat.findMany({ where: activeOnly ? { active: true } : {}, orderBy: { name: 'asc' } }),
  byIds: (ids: string[]) => prisma.socialFormat.findMany({ where: { id: { in: ids } } }),
  create: (data: Prisma.SocialFormatCreateInput) => prisma.socialFormat.create({ data }),
  update: (id: string, data: Prisma.SocialFormatUpdateInput) => prisma.socialFormat.update({ where: { id }, data }),
};

export const templateRepo = {
  listByClient: (clientId: string) =>
    prisma.posterTemplate.findMany({
      where: { clientId },
      include: { currentVersion: true },
      orderBy: { updatedAt: 'desc' },
    }),
  byId: (id: string) =>
    prisma.posterTemplate.findUnique({ where: { id }, include: { currentVersion: true } }),
  /** Tenant-scoped read — returns null if the template belongs to another client. */
  byIdForClient: (clientId: string, id: string) =>
    prisma.posterTemplate.findFirst({
      where: { id, clientId },
      include: { currentVersion: true },
    }),
  create: (data: Prisma.PosterTemplateCreateInput) => prisma.posterTemplate.create({ data }),
  update: (id: string, data: Prisma.PosterTemplateUpdateInput) =>
    prisma.posterTemplate.update({ where: { id }, data, include: { currentVersion: true } }),
};

export const templateVersionRepo = {
  byId: (id: string) => prisma.posterTemplateVersion.findUnique({ where: { id } }),
  byTemplateAndNumber: (templateId: string, versionNumber: number) =>
    prisma.posterTemplateVersion.findFirst({
      where: { templateId, versionNumber },
    }),
  listByTemplate: (templateId: string, take = 50) =>
    prisma.posterTemplateVersion.findMany({
      where: { templateId },
      orderBy: { versionNumber: 'desc' },
      take,
    }),
  create: (data: Prisma.PosterTemplateVersionCreateInput) =>
    prisma.posterTemplateVersion.create({ data }),
  latestNumber: async (templateId: string): Promise<number> => {
    const latest = await prisma.posterTemplateVersion.findFirst({
      where: { templateId },
      orderBy: { versionNumber: 'desc' },
      select: { versionNumber: true },
    });
    return latest?.versionNumber ?? 0;
  },
};

export const posterSetRepo = {
  listByClient: (clientId: string, status?: string) =>
    prisma.posterSet.findMany({
      where: { clientId, ...(status && status !== 'all' ? { status: status as never } : {}) },
      include: { posters: { include: { format: true } }, template: true },
      orderBy: { createdAt: 'desc' },
    }),
  listByClientPaginated: async (clientId: string, status?: string, page = 1, limit = 50) => {
    const where = { clientId, ...(status && status !== 'all' ? { status: status as never } : {}) };
    const take = limit;
    const skip = (page - 1) * limit;
    const [items, totalCount] = await Promise.all([
      prisma.posterSet.findMany({
        where,
        include: { posters: { include: { format: true } }, template: true },
        orderBy: { createdAt: 'desc' },
        take,
        skip,
      }),
      prisma.posterSet.count({ where }),
    ]);
    return {
      items,
      page,
      limit,
      totalCount,
      totalPages: Math.ceil(totalCount / limit),
    };
  },
  byId: (id: string) =>
    prisma.posterSet.findUnique({ where: { id }, include: { posters: { include: { format: true } } } }),
  /** Tenant-scoped read — returns null if the set belongs to another client. */
  byIdForClient: (clientId: string, id: string) =>
    prisma.posterSet.findFirst({
      where: { id, clientId },
      include: { posters: { include: { format: true } } },
    }),
  byIdWithClient: (id: string) =>
    prisma.posterSet.findUnique({ where: { id }, include: { posters: true, client: true } }),
  existingHashes: async (clientId: string): Promise<Set<string>> => {
    const rows = await prisma.posterSet.findMany({ where: { clientId }, select: { sourceRowHash: true } });
    return new Set(rows.map((r) => r.sourceRowHash));
  },
  byRowHash: (clientId: string, sourceRowHash: string) =>
    prisma.posterSet.findUnique({ where: { clientId_sourceRowHash: { clientId, sourceRowHash } } }),
  /** Atomic upsert by (clientId, sourceRowHash) — prevents race condition. */
  upsertByRowHash: (
    clientId: string,
    sourceRowHash: string,
    data: Prisma.PosterSetCreateInput,
  ) =>
    prisma.posterSet.upsert({
      where: { clientId_sourceRowHash: { clientId, sourceRowHash } },
      create: { ...data, clientId, sourceRowHash } as Prisma.PosterSetCreateInput,
      update: { ...data },
    }),
  create: (data: Prisma.PosterSetCreateInput) => prisma.posterSet.create({ data }),
  update: (id: string, data: Prisma.PosterSetUpdateInput) =>
    prisma.posterSet.update({ where: { id }, data }),
  updateStatus: (id: string, status: Prisma.PosterSetUpdateInput['status']) =>
    prisma.posterSet.update({ where: { id }, data: { status } }),
  resetStatus: (id: string) =>
    prisma.posterSet.update({ where: { id }, data: { status: 'pending' as const } }),
  setNextFire: (id: string, nextFireAt: Date | null) =>
    prisma.posterSet.update({ where: { id }, data: { nextFireAt } }),
  upcoming: (clientId: string, take = 20) =>
    prisma.posterSet.findMany({
      where: { clientId, nextFireAt: { gte: new Date() } },
      orderBy: { nextFireAt: 'asc' },
      take,
      include: { posters: { include: { format: true } } },
    }),
  delete: (id: string) => prisma.posterSet.delete({ where: { id } }),
  /** Sets due at or before `before` (catches overdue ones from a missed tick).
   *  Recurrence-aware: the scheduler advances nextFireAt after each fire, so this
   *  re-matches recurring sets. Idempotency is enforced at the queue (job id). */
  due: (before: Date) =>
    prisma.posterSet.findMany({
      where: { nextFireAt: { lte: before } },
      include: { posters: { include: { format: true } }, client: true },
    }),
};

export const posterRepo = {
  byId: (id: string) => prisma.poster.findUnique({ where: { id }, include: { format: true, client: true } }),
  /** Tenant-scoped read — returns null if the poster belongs to another client. */
  byIdForClient: (clientId: string, id: string) =>
    prisma.poster.findFirst({ where: { id, clientId }, include: { format: true, client: true } }),
  /** Upsert a rendered poster keyed by (set, format) — resumable generation. */
  upsertRender: (
    setId: string,
    clientId: string,
    formatId: string,
    data: {
      fileName: string;
      width: number;
      height: number;
      fileSizeBytes: number;
      driveFileId?: string | null;
      driveViewUrl?: string | null;
      driveDownloadUrl?: string | null;
      backupLocation?: string;
      backupReason?: string | null;
    },
  ) =>
    prisma.poster.upsert({
      where: { setId_formatId: { setId, formatId } },
      create: {
        set: { connect: { id: setId } },
        client: { connect: { id: clientId } },
        format: { connect: { id: formatId } },
        status: 'pending',
        ...data,
      },
      update: { status: 'pending', ...data },
    }),
  setCachePath: (id: string, localCachePath: string) =>
    prisma.poster.update({ where: { id }, data: { localCachePath } }),
  listByClient: (clientId: string) => prisma.poster.findMany({ where: { clientId }, include: { format: true } }),
};

export const driveAssetRepo = {
  listByClient: (clientId: string) =>
    prisma.driveAsset.findMany({ where: { clientId }, orderBy: { createdAt: 'desc' } }),
  byId: (id: string) => prisma.driveAsset.findUnique({ where: { id } }),
  byDriveFileId: (driveFileId: string) => prisma.driveAsset.findUnique({ where: { driveFileId } }),
  /** Upsert a Drive image keyed by its Drive file id (idempotent sync). */
  upsertByDriveFileId: (
    clientId: string,
    driveFileId: string,
    data: {
      fileName: string; mimeType?: string | null; webViewLink?: string | null;
      webContentLink?: string | null; thumbnailLink?: string | null; sizeBytes?: number | null;
      source?: string; driveModifiedAt?: Date | null;
    },
  ) =>
    prisma.driveAsset.upsert({
      where: { driveFileId },
      create: { client: { connect: { id: clientId } }, driveFileId, ...data },
      update: {
        fileName: data.fileName, mimeType: data.mimeType, webViewLink: data.webViewLink,
        webContentLink: data.webContentLink, thumbnailLink: data.thumbnailLink,
        sizeBytes: data.sizeBytes, driveModifiedAt: data.driveModifiedAt,
      },
    }),
  delete: (id: string) => prisma.driveAsset.delete({ where: { id } }),
  /** Drop DB rows whose Drive file id is no longer present in the folder. */
  deleteMissing: (clientId: string, keepDriveFileIds: string[]) =>
    prisma.driveAsset.deleteMany({ where: { clientId, driveFileId: { notIn: keepDriveFileIds } } }),
};

export const assetScheduleRepo = {
  listByClient: (clientId: string) =>
    prisma.assetSchedule.findMany({ where: { clientId }, include: { asset: true }, orderBy: { scheduledFor: 'asc' } }),
  upcoming: (clientId: string, take = 50) =>
    prisma.assetSchedule.findMany({
      where: { clientId, nextFireAt: { gte: new Date() } },
      include: { asset: true },
      orderBy: { nextFireAt: 'asc' },
      take,
    }),
  byIdWithClient: (id: string) =>
    prisma.assetSchedule.findUnique({ where: { id }, include: { asset: true, client: true } }),
  create: (data: Prisma.AssetScheduleCreateInput) => prisma.assetSchedule.create({ data }),
  updateStatus: (id: string, status: Prisma.AssetScheduleUpdateInput['status']) =>
    prisma.assetSchedule.update({ where: { id }, data: { status } }),
  setNextFire: (id: string, nextFireAt: Date | null) =>
    prisma.assetSchedule.update({ where: { id }, data: { nextFireAt } }),
  delete: (id: string) => prisma.assetSchedule.delete({ where: { id } }),
  /** Schedules due at or before `before` (catches overdue from a missed tick). */
  due: (before: Date) =>
    prisma.assetSchedule.findMany({
      where: { nextFireAt: { lte: before } },
      include: { asset: true, client: true },
    }),
};

export const inspirationCategoryRepo = {
  list: () =>
    prisma.inspirationCategory.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { inspirations: true } } },
    }),
  byId: (id: string) =>
    prisma.inspirationCategory.findUnique({ where: { id }, include: { inspirations: true } }),
  byIds: (ids: string[]) => prisma.inspirationCategory.findMany({ where: { id: { in: ids } } }),
  bySlug: (slug: string) => prisma.inspirationCategory.findUnique({ where: { slug } }),
  create: (data: Prisma.InspirationCategoryCreateInput) => prisma.inspirationCategory.create({ data }),
  update: (id: string, data: Prisma.InspirationCategoryUpdateInput) =>
    prisma.inspirationCategory.update({ where: { id }, data }),
  delete: (id: string) => prisma.inspirationCategory.delete({ where: { id } }),
};

export const inspirationRepo = {
  listByCategory: (categoryId: string) =>
    prisma.inspiration.findMany({ where: { categoryId }, orderBy: { createdAt: 'desc' } }),
  byId: (id: string) => prisma.inspiration.findUnique({ where: { id } }),
  create: (data: Prisma.InspirationCreateInput) => prisma.inspiration.create({ data }),
  delete: (id: string) => prisma.inspiration.delete({ where: { id } }),
};

export const recipientRepo = {
  listByClient: (clientId: string) => prisma.recipient.findMany({ where: { clientId }, orderBy: { name: 'asc' } }),
  /** Tenant-scoped read — returns null if the recipient belongs to another client. */
  byIdForClient: (clientId: string, id: string) =>
    prisma.recipient.findFirst({ where: { id, clientId } }),
  resolveForDispatch: (clientId: string, groupTag?: string | null) =>
    prisma.recipient.findMany({
      where: { clientId, active: true, valid: true, ...(groupTag ? { groupTag } : {}) },
    }),
  create: (data: Prisma.RecipientCreateInput) => prisma.recipient.create({ data }),
  createMany: (data: Prisma.RecipientCreateManyInput[]) => prisma.recipient.createMany({ data }),
  update: (id: string, data: Prisma.RecipientUpdateInput) => prisma.recipient.update({ where: { id }, data }),
  delete: (id: string) => prisma.recipient.delete({ where: { id } }),
  deleteMany: (ids: string[]) => prisma.recipient.deleteMany({ where: { id: { in: ids } } }),
};

export const sendLogRepo = {
  listByClient: (clientId: string, status?: string, take = 50, skip = 0) =>
    prisma.sendLog.findMany({
      where: { clientId, ...(status && status !== 'all' ? { status: status as never } : {}) },
      orderBy: { createdAt: 'desc' },
      take,
      skip,
    }),
  create: (data: Prisma.SendLogCreateInput) => prisma.sendLog.create({ data }),
};

export const syncLogRepo = {
  listByClient: (clientId: string) =>
    prisma.syncLog.findMany({ where: { clientId }, orderBy: { createdAt: 'desc' }, take: 20 }),
  create: (data: Prisma.SyncLogCreateInput) => prisma.syncLog.create({ data }),
};

export const generationSessionRepo = {
  create: (data: Prisma.GenerationSessionCreateInput) => prisma.generationSession.create({ data }),
  byJobId: (jobId: string) => prisma.generationSession.findUnique({ where: { jobId } }),
  byIdForClient: (clientId: string, sessionId: string) =>
    prisma.generationSession.findFirst({ where: { id: sessionId, clientId } }),
  update: (id: string, data: Prisma.GenerationSessionUpdateInput) =>
    prisma.generationSession.update({ where: { id }, data }),
  listByClient: (clientId: string, take = 50) =>
    prisma.generationSession.findMany({ where: { clientId }, orderBy: { startedAt: 'desc' }, take }),
};

export const aiUsageRepo = {
  create: (data: Prisma.AiUsageCreateInput) => prisma.aiUsage.create({ data }),
  listByClient: (clientId: string, take = 50) =>
    prisma.aiUsage.findMany({ where: { clientId }, orderBy: { createdAt: 'desc' }, take }),
  summaryByClient: (clientId: string, sinceDate: Date) =>
    prisma.aiUsage.findMany({ where: { clientId, createdAt: { gte: sinceDate } } }),
};

export const userRepo = {
  byEmail: (email: string) => prisma.user.findUnique({ where: { email } }),
  byId: (id: string) => prisma.user.findUnique({ where: { id } }),
  list: () => prisma.user.findMany({ orderBy: { createdAt: 'asc' } }),
  create: (data: Prisma.UserCreateInput) => prisma.user.create({ data }),
  touch: (id: string) => prisma.user.update({ where: { id }, data: { lastActiveAt: new Date() } }),
};

export const auditEventRepo = {
  create: (data: Prisma.AuditEventCreateInput) => prisma.auditEvent.create({ data }),
  listByClient: (clientId: string, take = 50, skip = 0) =>
    prisma.auditEvent.findMany({
      where: { clientId },
      orderBy: { createdAt: 'desc' },
      take,
      skip,
    }),
  listByEntity: (clientId: string, entityType: string, entityId: string, take = 50) =>
    prisma.auditEvent.findMany({
      where: { clientId, entityType, entityId },
      orderBy: { createdAt: 'desc' },
      take,
    }),
  countByClient: (clientId: string) =>
    prisma.auditEvent.count({ where: { clientId } }),
};
