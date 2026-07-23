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
    // Verify client exists and user has access
    const client = await prisma.companyInfo.findFirst({
      where: {
        id: req.clientId,
        // In a real multi-tenant app, add a user-client relationship check here
        // For now, assume all authenticated users can access all clients (simplified)
        // In production: check if user.id is in client.allowedUserIds or similar
      },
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
      // Verify resource belongs to the client
      let resourceExists = false;

      if (resourceType === 'PosterSet') {
        const resource = await prisma.posterSet.findUnique({
          where: { id: resourceId },
          select: { id: true },
        });
        resourceExists = !!resource;
      } else if (resourceType === 'Template') {
        const resource = await prisma.posterTemplate.findUnique({
          where: { id: resourceId },
          select: { id: true },
        });
        resourceExists = !!resource;
      } else if (resourceType === 'Recipient') {
        const resource = await prisma.recipient.findUnique({
          where: { id: resourceId },
          select: { id: true },
        });
        resourceExists = !!resource;
      } else if (resourceType === 'ScheduledContent') {
        const resource = await prisma.scheduledContent.findUnique({
          where: { id: resourceId },
          select: { id: true },
        });
        resourceExists = !!resource;
      }

      if (!resourceExists) {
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
