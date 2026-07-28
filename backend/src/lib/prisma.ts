import { PrismaClient } from '@prisma/client';
import { logger } from './logger.js';

/**
 * Task 6: Database Reliability
 * Enhanced Prisma client with connection retry and resilience
 */

let prismaInstance: PrismaClient | null = null;

async function getPrisma(): Promise<PrismaClient> {
  if (prismaInstance) return prismaInstance;

  prismaInstance = new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

  // Connect with retry logic for transient failures
  let attempts = 0;
  const maxAttempts = 3;
  const initialDelayMs = 1000;

  while (attempts < maxAttempts) {
    try {
      await prismaInstance.$connect();
      logger.info('Database connected successfully');
      return prismaInstance;
    } catch (err) {
      attempts++;
      const error = err instanceof Error ? err.message : String(err);
      logger.warn(`Database connection failed (attempt ${attempts}/${maxAttempts})`, { error });

      if (attempts >= maxAttempts) {
        logger.error('Failed to connect to database after max retries', { error });
        throw err;
      }

      // Exponential backoff
      const delayMs = initialDelayMs * Math.pow(2, attempts - 1);
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
  }

  return prismaInstance;
}

// Initialize on first access
let prismaPromise: Promise<PrismaClient> | null = null;

export async function ensurePrismaConnected(): Promise<void> {
  await getPrisma();
}

// Create a proxy that initializes lazily
export const prisma = new Proxy({} as PrismaClient, {
  get(target, prop) {
    if (!prismaInstance) {
      throw new Error(
        'Prisma not initialized. Call ensurePrismaConnected() during server startup.'
      );
    }
    return (prismaInstance as any)[prop];
  },
}) as PrismaClient;

// Initialize immediately for common use
getPrisma().catch(err => {
  logger.error('Failed to initialize Prisma', { error: String(err) });
});

// Handle graceful shutdown
if (typeof process !== 'undefined') {
  process.on('SIGTERM', async () => {
    if (prismaInstance) {
      await prismaInstance.$disconnect();
      logger.info('Prisma disconnected');
    }
  });

  process.on('SIGINT', async () => {
    if (prismaInstance) {
      await prismaInstance.$disconnect();
      logger.info('Prisma disconnected');
    }
  });
}
