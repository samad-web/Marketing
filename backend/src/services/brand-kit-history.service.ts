/**
 * Brand Kit History — Track all brand kit changes with audit trail and versioning
 * Enables rollback, compliance audits, and brand evolution analysis
 */
import { prisma } from '../lib/prisma.js';
import { logger } from '../lib/logger.js';
import { auditDetails } from '../lib/audit-details.js';
import type {
  BrandAsset,
  ColorPalette,
  FontConfiguration,
  ToneOfVoice,
  CompanyInfo,
} from '@prisma/client';

export interface BrandKitChangeLog {
  id: string;
  clientId: string;
  entityType: 'asset' | 'color' | 'font' | 'tone' | 'company';
  entityId: string;
  action: 'created' | 'updated' | 'deleted' | 'activated' | 'deactivated';
  previousValue: Record<string, any> | null;
  newValue: Record<string, any> | null;
  changedFields: string[];
  changeDescription: string;
  userId?: string;
  ipAddress?: string;
  createdAt: Date;
}

export interface BrandKitVersion {
  id: string;
  clientId: string;
  versionNumber: number;
  name: string;
  description?: string;
  snapshotData: {
    assets: BrandAsset[];
    colors: ColorPalette[];
    fonts: FontConfiguration[];
    tone: ToneOfVoice | null;
    company: CompanyInfo | null;
  };
  totalChanges: number;
  createdAt: Date;
  createdBy?: string;
}

export class BrandKitHistoryService {
  /**
   * Record a brand kit change for audit trail
   */
  async recordChange(
    clientId: string,
    entityType: BrandKitChangeLog['entityType'],
    entityId: string,
    action: BrandKitChangeLog['action'],
    previousValue: any,
    newValue: any,
    metadata?: {
      userId?: string;
      ipAddress?: string;
      reason?: string;
    },
  ): Promise<BrandKitChangeLog> {
    const changedFields = this.getChangedFields(previousValue, newValue);
    const changeDescription = this.generateDescription(action, entityType, changedFields);

    // Create audit log in the database (store as AuditEvent)
    const auditEvent = await prisma.auditEvent.create({
      data: {
        clientId,
        eventType: 'SYSTEM_EVENT',
        severity: 'info',
        entityType: `BrandKit_${entityType}`,
        entityId,
        action,
        description: changeDescription,
        previousValue: previousValue ? JSON.stringify(previousValue) : null,
        newValue: newValue ? JSON.stringify(newValue) : null,
        details: {
          changedFields,
          entityType,
        } as any,
        userId: metadata?.userId,
        ipAddress: metadata?.ipAddress,
      },
    });

    logger.info('Brand kit change recorded', {
      clientId,
      entityType,
      action,
      changedFields,
    });

    return {
      id: auditEvent.id,
      clientId,
      entityType,
      entityId,
      action,
      previousValue,
      newValue,
      changedFields,
      changeDescription,
      userId: metadata?.userId,
      ipAddress: metadata?.ipAddress,
      createdAt: auditEvent.createdAt,
    };
  }

  /**
   * Get full audit trail for a brand kit entity
   */
  async getEntityHistory(
    clientId: string,
    entityType: BrandKitChangeLog['entityType'],
    entityId: string,
  ): Promise<BrandKitChangeLog[]> {
    const events = await prisma.auditEvent.findMany({
      where: {
        clientId,
        entityType: `BrandKit_${entityType}`,
        entityId,
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return events.map(e => ({
      id: e.id,
      clientId,
      entityType,
      entityId,
      action: e.action as any,
      previousValue: e.previousValue ? JSON.parse(e.previousValue) : null,
      newValue: e.newValue ? JSON.parse(e.newValue) : null,
      changedFields: (e.details as any)?.changedFields || [],
      changeDescription: e.description,
      userId: e.userId || undefined,
      ipAddress: e.ipAddress || undefined,
      createdAt: e.createdAt,
    }));
  }

  /**
   * Get all brand kit changes for a client within date range
   */
  async getClientHistory(
    clientId: string,
    startDate?: Date,
    endDate?: Date,
  ): Promise<BrandKitChangeLog[]> {
    const events = await prisma.auditEvent.findMany({
      where: {
        clientId,
        entityType: { startsWith: 'BrandKit_' },
        createdAt: {
          ...(startDate && { gte: startDate }),
          ...(endDate && { lte: endDate }),
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });

    return events.map(e => ({
      id: e.id,
      clientId,
      entityType: (e.entityType?.replace('BrandKit_', '') || 'asset') as any,
      entityId: e.entityId || '',
      action: e.action as any,
      previousValue: e.previousValue ? JSON.parse(e.previousValue) : null,
      newValue: e.newValue ? JSON.parse(e.newValue) : null,
      changedFields: (e.details as any)?.changedFields || [],
      changeDescription: e.description,
      userId: e.userId || undefined,
      ipAddress: e.ipAddress || undefined,
      createdAt: e.createdAt,
    }));
  }

  /**
   * Create a named version snapshot of entire brand kit
   */
  async createVersion(
    clientId: string,
    name: string,
    options?: {
      description?: string;
      userId?: string;
    },
  ): Promise<BrandKitVersion> {
    const [assets, colors, fonts, tone, company] = await Promise.all([
      prisma.brandAsset.findMany({ where: { clientId } }),
      prisma.colorPalette.findMany({ where: { clientId } }),
      prisma.fontConfiguration.findMany({ where: { clientId } }),
      prisma.toneOfVoice.findUnique({ where: { clientId } }),
      prisma.companyInfo.findUnique({ where: { clientId } }),
    ]);

    // Get previous version number
    const lastVersion = await prisma.auditEvent.findFirst({
      where: {
        clientId,
        entityType: 'BrandKit_Version',
      },
      orderBy: { createdAt: 'desc' },
    });

    const versionNumber = (lastVersion ? auditDetails(lastVersion.details)?.versionNumber : 0) + 1;

    const snapshotData = { assets, colors, fonts, tone, company };

    // Store version as audit event
    const event = await prisma.auditEvent.create({
      data: {
        clientId,
        eventType: 'SYSTEM_EVENT',
        severity: 'info',
        entityType: 'BrandKit_Version',
        entityId: `version-${versionNumber}`,
        action: 'created',
        description: `Brand Kit version ${versionNumber}: ${name}`,
        details: {
          versionNumber,
          name,
          description: options?.description,
          totalChanges: assets.length + colors.length + fonts.length + (tone ? 1 : 0) + (company ? 1 : 0),
          snapshotData,
        } as any,
        userId: options?.userId,
      },
    });

    logger.info('Brand kit version created', {
      clientId,
      versionNumber,
      name,
    });

    return {
      id: event.id,
      clientId,
      versionNumber,
      name,
      description: options?.description,
      snapshotData,
      totalChanges: assets.length + colors.length + fonts.length + (tone ? 1 : 0) + (company ? 1 : 0),
      createdAt: event.createdAt,
      createdBy: options?.userId,
    };
  }

  /**
   * Get all versions for a client
   */
  async getVersions(clientId: string): Promise<BrandKitVersion[]> {
    const events = await prisma.auditEvent.findMany({
      where: {
        clientId,
        entityType: 'BrandKit_Version',
      },
      orderBy: { createdAt: 'desc' },
    });

    return events.map(e => {
      const details = auditDetails(e.details);
      return {
        id: e.id,
        clientId,
        versionNumber: details.versionNumber,
        name: details.name,
        description: details.description,
        snapshotData: details.snapshotData,
        totalChanges: details.totalChanges,
        createdAt: e.createdAt,
        createdBy: e.userId || undefined,
      };
    });
  }

  /**
   * Restore a specific version
   */
  async restoreVersion(clientId: string, versionId: string): Promise<boolean> {
    try {
      const versionEvent = await prisma.auditEvent.findUnique({
        where: { id: versionId },
      });

      if (!versionEvent || versionEvent.clientId !== clientId) return false;

      const details = auditDetails(versionEvent.details);
      const snapshot = details.snapshotData;

      // Delete current brand kit items
      await Promise.all([
        prisma.brandAsset.deleteMany({ where: { clientId } }),
        prisma.colorPalette.deleteMany({ where: { clientId } }),
        prisma.fontConfiguration.deleteMany({ where: { clientId } }),
        prisma.toneOfVoice.deleteMany({ where: { clientId } }),
        prisma.companyInfo.deleteMany({ where: { clientId } }),
      ]);

      // Restore from snapshot
      if (snapshot.assets.length > 0) {
        await prisma.brandAsset.createMany({
          data: snapshot.assets.map((a: any) => ({ ...a, clientId, id: undefined })),
        });
      }

      if (snapshot.colors.length > 0) {
        await prisma.colorPalette.createMany({
          data: snapshot.colors.map((c: any) => ({ ...c, clientId, id: undefined })),
        });
      }

      if (snapshot.fonts.length > 0) {
        await prisma.fontConfiguration.createMany({
          data: snapshot.fonts.map((f: any) => ({ ...f, clientId, id: undefined })),
        });
      }

      if (snapshot.tone) {
        await prisma.toneOfVoice.create({
          data: { ...snapshot.tone, clientId, id: undefined },
        });
      }

      if (snapshot.company) {
        await prisma.companyInfo.create({
          data: { ...snapshot.company, clientId, id: undefined },
        });
      }

      logger.info('Brand kit version restored', { clientId, versionId });
      return true;
    } catch (error) {
      logger.error('Failed to restore version', { clientId, versionId, error });
      return false;
    }
  }

  /**
   * Private: Get list of fields that changed
   */
  private getChangedFields(prev: any, next: any): string[] {
    if (!prev || !next) return Object.keys(next || prev || {});

    const changed: string[] = [];
    const allKeys = new Set([...Object.keys(prev), ...Object.keys(next)]);

    for (const key of allKeys) {
      if (JSON.stringify(prev[key]) !== JSON.stringify(next[key])) {
        changed.push(key);
      }
    }

    return changed;
  }

  /**
   * Private: Generate human-readable description of change
   */
  private generateDescription(
    action: string,
    entityType: string,
    changedFields: string[],
  ): string {
    const fieldList = changedFields.slice(0, 3).join(', ');
    const more = changedFields.length > 3 ? ` (+${changedFields.length - 3} more)` : '';

    return `${action} ${entityType}: ${fieldList}${more}`;
  }
}

export const brandKitHistoryService = new BrandKitHistoryService();
