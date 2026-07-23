import { logger } from './logger.js';

export enum AuditAction {
  // User actions
  USER_LOGIN = 'USER_LOGIN',
  USER_LOGOUT = 'USER_LOGOUT',
  USER_CREATE = 'USER_CREATE',
  USER_UPDATE = 'USER_UPDATE',

  // Client actions
  CLIENT_CREATE = 'CLIENT_CREATE',
  CLIENT_UPDATE = 'CLIENT_UPDATE',
  CLIENT_ARCHIVE = 'CLIENT_ARCHIVE',

  // Generation actions
  GENERATION_START = 'GENERATION_START',
  GENERATION_COMPLETE = 'GENERATION_COMPLETE',
  GENERATION_FAILED = 'GENERATION_FAILED',
  GENERATION_CANCEL = 'GENERATION_CANCEL',

  // Dispatch actions
  DISPATCH_START = 'DISPATCH_START',
  DISPATCH_SUCCESS = 'DISPATCH_SUCCESS',
  DISPATCH_FAILED = 'DISPATCH_FAILED',

  // Sheet actions
  SHEET_SYNC_START = 'SHEET_SYNC_START',
  SHEET_SYNC_COMPLETE = 'SHEET_SYNC_COMPLETE',
  SHEET_SYNC_FAILED = 'SHEET_SYNC_FAILED',

  // Approval actions
  APPROVAL_CREATED = 'APPROVAL_CREATED',
  APPROVAL_APPROVED = 'APPROVAL_APPROVED',
  APPROVAL_REJECTED = 'APPROVAL_REJECTED',
  APPROVAL_PUBLISHED = 'APPROVAL_PUBLISHED',

  // API actions
  API_KEY_CREATE = 'API_KEY_CREATE',
  API_KEY_REVOKE = 'API_KEY_REVOKE',

  // Security actions
  AUTH_FAILED = 'AUTH_FAILED',
  PERMISSION_DENIED = 'PERMISSION_DENIED',
}

export interface AuditLogEntry {
  action: AuditAction;
  clientId?: string;
  userId?: string;
  resourceType?: string;
  resourceId?: string;
  changes?: Record<string, any>;
  status: 'success' | 'failure';
  statusCode?: number;
  errorMessage?: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, any>;
}

export class AuditLogger {
  async log(entry: AuditLogEntry): Promise<void> {
    try {
      // Log to structured logger (can be persisted by logging infrastructure)
      logger.info('Audit event', {
        action: entry.action,
        clientId: entry.clientId,
        userId: entry.userId,
        resourceType: entry.resourceType,
        resourceId: entry.resourceId,
        status: entry.status,
        statusCode: entry.statusCode,
        errorMessage: entry.errorMessage,
        ipAddress: entry.ipAddress,
        userAgent: entry.userAgent,
        changes: entry.changes,
        metadata: entry.metadata,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.error('Audit logging error', { error, entry });
    }
  }

  async logAction(action: AuditAction, data: Partial<AuditLogEntry>): Promise<void> {
    await this.log({
      action,
      status: 'success',
      ...data,
    });
  }

  async logFailure(action: AuditAction, data: Partial<AuditLogEntry>, error?: Error): Promise<void> {
    await this.log({
      action,
      status: 'failure',
      errorMessage: error?.message,
      ...data,
    });
  }
}

export const auditLogger = new AuditLogger();
