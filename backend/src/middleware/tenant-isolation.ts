import { Request, Response, NextFunction } from 'express';
import { TenantIsolationError } from '../lib/errors.js';
import { logger } from '../lib/logger.js';
import { auditLogger, AuditAction } from '../lib/audit-logger.js';
import { prisma } from '../lib/prisma.js';

declare global {
  namespace Express {
    interface Request {
      clientId?: string;
      tenantId?: string; // Alias for clientId
    }
  }
}

// Extract clientId from route parameters
export function extractClientId(req: Request, res: Response, next: NextFunction): void {
  const clientId = req.params.clientId;

  if (!clientId) {
    next();
    return;
  }

  req.clientId = clientId;
  req.tenantId = clientId;
  next();
}

// Verify user has access to the requested clientId
export async function verifySelf(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (!req.clientId) {
    next();
    return;
  }

  if (!req.user?.id) {
    res.status(401).json({
      error: 'Unauthorized',
      message: 'User not authenticated',
    });
    return;
  }

  try {
    // Verify client exists
    const client = await prisma.companyInfo.findUnique({
      where: { id: req.clientId },
      select: { id: true },
    });

    if (!client) {
      logger.warn('Tenant isolation violation - client not found', {
        userId: req.user.id,
        clientId: req.clientId,
        ip: req.ip,
      });

      await auditLogger.logFailure(
        AuditAction.PERMISSION_DENIED,
        {
          userId: req.user.id,
          clientId: req.clientId,
          ipAddress: req.ip,
          userAgent: req.get('user-agent'),
        },
        new Error('Client not found'),
      );

      throw new TenantIsolationError('Client not found or access denied');
    }

    // CRITICAL: Verify user has permission to access this client
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        role: true,
        clientIds: true,
      },
    });

    if (!user) {
      throw new TenantIsolationError('User not found');
    }

    // Admins have global access; other users must have explicit client permission
    const hasAccess = user.role === 'Admin' || user.clientIds.includes(req.clientId);

    if (!hasAccess) {
      logger.warn('Tenant isolation violation - user not authorized for client', {
        userId: req.user.id,
        clientId: req.clientId,
        userRole: user.role,
        userClients: user.clientIds,
        ip: req.ip,
      });

      await auditLogger.logFailure(
        AuditAction.PERMISSION_DENIED,
        {
          userId: req.user.id,
          clientId: req.clientId,
          ipAddress: req.ip,
          userAgent: req.get('user-agent'),
          metadata: {
            userRole: user.role,
            userClients: user.clientIds,
            attemptedClient: req.clientId,
          },
        },
        new Error('User not authorized for this client'),
      );

      throw new TenantIsolationError('You do not have access to this client');
    }

    next();
  } catch (error: unknown) {
    if (error instanceof TenantIsolationError) {
      res.status(403).json({
        error: error.code,
        message: error.userMessage,
        status: 403,
      });
    } else {
      logger.error('Tenant isolation check failed', { error });
      res.status(500).json({
        error: 'Internal server error',
        message: 'Failed to verify tenant access',
      });
    }
  }
}

// Verify access to a specific resource within a client
export function verifyResourceAccess(
  resourceType: 'PosterSet' | 'Template' | 'Recipient' | 'ScheduledContent',
  getResourceId: (req: Request) => string,
) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (!req.clientId || !req.user?.id) {
      res.status(401).json({
        error: 'Unauthorized',
        message: 'Authentication required',
      });
      return;
    }

    const resourceId = getResourceId(req);

    try {
      // Verify resource belongs to the CLIENT being accessed (not just that it exists)
      let resourceExists = false;
      let belongsToClient = false;

      if (resourceType === 'PosterSet') {
        const resource = await prisma.posterSet.findUnique({
          where: { id: resourceId },
          select: { id: true, clientId: true },
        });
        resourceExists = !!resource;
        belongsToClient = resource?.clientId === req.clientId;
      } else if (resourceType === 'Template') {
        const resource = await prisma.posterTemplate.findUnique({
          where: { id: resourceId },
          select: { id: true, clientId: true },
        });
        resourceExists = !!resource;
        belongsToClient = resource?.clientId === req.clientId;
      } else if (resourceType === 'Recipient') {
        const resource = await prisma.recipient.findUnique({
          where: { id: resourceId },
          select: { id: true, clientId: true },
        });
        resourceExists = !!resource;
        belongsToClient = resource?.clientId === req.clientId;
      } else if (resourceType === 'ScheduledContent') {
        const resource = await prisma.scheduledContent.findUnique({
          where: { id: resourceId },
          select: { id: true, clientId: true },
        });
        resourceExists = !!resource;
        belongsToClient = resource?.clientId === req.clientId;
      }

      if (!resourceExists || !belongsToClient) {
        logger.warn('Tenant isolation violation - resource not found', {
          userId: req.user.id,
          clientId: req.clientId,
          resourceType,
          resourceId,
          ip: req.ip,
        });

        await auditLogger.logFailure(
          AuditAction.PERMISSION_DENIED,
          {
            userId: req.user.id,
            clientId: req.clientId,
            resourceType,
            resourceId,
            ipAddress: req.ip,
            userAgent: req.get('user-agent'),
          },
          new Error('Resource not found or access denied'),
        );

        throw new TenantIsolationError('Resource not found or access denied');
      }

      next();
    } catch (error: unknown) {
      if (error instanceof TenantIsolationError) {
        res.status(403).json({
          error: error.code,
          message: error.userMessage,
          status: 403,
        });
      } else {
        logger.error('Resource access verification failed', { error });
        res.status(500).json({
          error: 'Internal server error',
          message: 'Failed to verify resource access',
        });
      }
    }
  };
}

// Middleware to ensure clientId is provided in request
export function requireClientId(req: Request, res: Response, next: NextFunction): void {
  if (!req.clientId) {
    res.status(400).json({
      error: 'Bad request',
      message: 'Client ID is required',
    });
    return;
  }
  next();
}
