import { prisma } from '../lib/prisma.js';
import { logger } from '../lib/logger.js';
import type { AuditEventType, AuditSeverity } from '@prisma/client';

export interface AuditLogInput {
  clientId: string;
  eventType: AuditEventType;
  action: string;
  description: string;
  severity?: AuditSeverity;
  entityType?: string;
  entityId?: string;
  relatedEntityId?: string;
  details?: Record<string, any>;
  previousValue?: string;
  newValue?: string;
  userId?: string;
  ipAddress?: string;
  userAgent?: string;
  success?: boolean;
  errorMessage?: string;
}

/**
 * Log an audit event for later compliance, debugging, and forensics.
 * Non-blocking: errors are logged but don't throw.
 */
export async function logAuditEvent(input: AuditLogInput): Promise<string | null> {
  try {
    const event = await prisma.auditEvent.create({
      data: {
        clientId: input.clientId,
        eventType: input.eventType,
        action: input.action,
        description: input.description,
        severity: input.severity || 'info',
        entityType: input.entityType,
        entityId: input.entityId,
        relatedEntityId: input.relatedEntityId,
        details: input.details ? (input.details as any) : undefined,
        previousValue: input.previousValue || null,
        newValue: input.newValue || null,
        userId: input.userId || null,
        ipAddress: input.ipAddress || null,
        userAgent: input.userAgent || null,
        success: input.success !== false,
        errorMessage: input.errorMessage || null,
      },
    });

    return event.id;
  } catch (err) {
    // Don't throw; audit logging is non-critical
    logger.error('Failed to log audit event', {
      eventType: input.eventType,
      clientId: input.clientId,
      err: String(err),
    });
    return null;
  }
}

/**
 * List audit events for a client with optional filtering.
 */
export async function listAuditEvents(
  clientId: string,
  filters?: {
    eventType?: AuditEventType;
    entityType?: string;
    userId?: string;
    severity?: AuditSeverity;
    startDate?: Date;
    endDate?: Date;
  },
  take = 50,
  skip = 0
) {
  const where: any = { clientId };

  if (filters?.eventType) where.eventType = filters.eventType;
  if (filters?.entityType) where.entityType = filters.entityType;
  if (filters?.userId) where.userId = filters.userId;
  if (filters?.severity) where.severity = filters.severity;
  if (filters?.startDate || filters?.endDate) {
    where.createdAt = {};
    if (filters.startDate) where.createdAt.gte = filters.startDate;
    if (filters.endDate) where.createdAt.lte = filters.endDate;
  }

  const [events, total] = await Promise.all([
    prisma.auditEvent.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take,
      skip,
    }),
    prisma.auditEvent.count({ where }),
  ]);

  return { events, total, take, skip };
}

/**
 * Get audit events for a specific entity.
 */
export async function getEntityAuditHistory(
  clientId: string,
  entityType: string,
  entityId: string,
  take = 50
) {
  return prisma.auditEvent.findMany({
    where: { clientId, entityType, entityId },
    orderBy: { createdAt: 'desc' },
    take,
  });
}

/**
 * Get audit events for a specific user.
 */
export async function getUserAuditHistory(
  clientId: string,
  userId: string,
  take = 50
) {
  return prisma.auditEvent.findMany({
    where: { clientId, userId },
    orderBy: { createdAt: 'desc' },
    take,
  });
}

/**
 * Get summary statistics of audit events.
 */
export async function getAuditStats(clientId: string, sinceDate: Date) {
  const events = await prisma.auditEvent.findMany({
    where: {
      clientId,
      createdAt: { gte: sinceDate },
    },
    select: {
      eventType: true,
      severity: true,
      success: true,
    },
  });

  const stats = {
    total: events.length,
    byType: {} as Record<string, number>,
    bySeverity: {} as Record<string, number>,
    successes: 0,
    failures: 0,
  };

  for (const event of events) {
    stats.byType[event.eventType] = (stats.byType[event.eventType] || 0) + 1;
    stats.bySeverity[event.severity] = (stats.bySeverity[event.severity] || 0) + 1;
    if (event.success) stats.successes += 1;
    else stats.failures += 1;
  }

  return stats;
}

/**
 * Cleanup: Delete audit events older than N days.
 */
export async function cleanupOldAuditEvents(clientId: string, daysToKeep = 90): Promise<number> {
  try {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - daysToKeep);

    const deleted = await prisma.auditEvent.deleteMany({
      where: {
        clientId,
        createdAt: { lt: cutoff },
      },
    });

    if (deleted.count > 0) {
      logger.info('Old audit events cleaned up', { clientId, count: deleted.count });
    }

    return deleted.count;
  } catch (err) {
    logger.error('Failed to cleanup audit events', { clientId, err: String(err) });
    return 0;
  }
}

/**
 * Export audit events for compliance (CSV/JSON).
 */
export async function exportAuditEvents(
  clientId: string,
  format: 'json' | 'csv' = 'json',
  filters?: {
    startDate?: Date;
    endDate?: Date;
    eventType?: AuditEventType;
  }
) {
  const where: any = { clientId };

  if (filters?.startDate || filters?.endDate) {
    where.createdAt = {};
    if (filters.startDate) where.createdAt.gte = filters.startDate;
    if (filters.endDate) where.createdAt.lte = filters.endDate;
  }
  if (filters?.eventType) where.eventType = filters.eventType;

  const events = await prisma.auditEvent.findMany({
    where,
    orderBy: { createdAt: 'asc' },
  });

  if (format === 'json') {
    return JSON.stringify(events, null, 2);
  }

  // CSV format
  if (events.length === 0) return '';

  const headers = [
    'ID',
    'Timestamp',
    'EventType',
    'Action',
    'Description',
    'EntityType',
    'EntityID',
    'Severity',
    'Success',
    'UserID',
    'IPAddress',
  ];

  const rows = events.map(e => [
    e.id,
    e.createdAt.toISOString(),
    e.eventType,
    e.action,
    e.description,
    e.entityType || '',
    e.entityId || '',
    e.severity,
    e.success ? 'yes' : 'no',
    e.userId || '',
    e.ipAddress || '',
  ]);

  const csv = [
    headers.join(','),
    ...rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')),
  ].join('\n');

  return csv;
}
