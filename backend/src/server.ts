import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { validateEnvironment, logEnvValidation } from './lib/env-validator.js';
import { startWorkers, stopWorkers } from './workers/index.js';
import { startCron } from './scheduler/cron.js';
import { closeQueues } from './lib/queue.js';
import { prisma } from './lib/prisma.js';
import { jobQueueManager } from './services/job-queue-manager.service.js';

// Validate environment at startup
const envValidation = validateEnvironment(env);
logEnvValidation(envValidation, env.nodeEnv);
if (!envValidation.valid) {
  logger.error('Startup blocked: Environment validation failed', {
    errors: envValidation.errors,
  });
  process.exit(1);
}

const app = createApp();

// Initialize job queue manager (persistent Redis-backed queue)
jobQueueManager.initialize().catch((err) => {
  logger.warn('Job queue manager initialization failed; using in-memory fallback', { error: err });
});

const server = app.listen(env.port, () => {
  logger.info(`API listening on ${env.baseUrl}`, { port: env.port });
});

// In dev we run workers + cron in-process. In production scale them out
// (`npm run worker`) and gate this with an env flag.
if (process.env.RUN_WORKERS !== 'false') {
  startWorkers();
  startCron();
}

let isShuttingDown = false;

async function shutdown(signal: string) {
  if (isShuttingDown) {
    logger.warn('Shutdown already in progress, forcing exit');
    process.exit(1);
  }

  isShuttingDown = true;
  logger.info(`${signal} received — starting graceful shutdown`, {});

  try {
    // Stop accepting new requests
    server.close(() => {
      logger.info('Server closed to new connections');
    });

    // Wait for in-flight requests to complete (30s timeout)
    const shutdownTimeout = setTimeout(() => {
      logger.warn('Graceful shutdown timeout exceeded, forcing exit');
      process.exit(1);
    }, 30000);

    // Stop workers and queues
    logger.info('Stopping workers...');
    await stopWorkers();
    logger.info('Stopping queues...');
    await closeQueues();

    // Disconnect database
    logger.info('Disconnecting database...');
    await prisma.$disconnect();

    clearTimeout(shutdownTimeout);
    logger.info('Graceful shutdown completed');
    process.exit(0);
  } catch (err) {
    logger.error('Error during shutdown', {
      err: err instanceof Error ? err.message : String(err),
    });
    process.exit(1);
  }
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// Uncaught exception handler
process.on('uncaughtException', (err) => {
  logger.error('Uncaught exception', {
    message: err.message,
    stack: err.stack,
  });
  process.exit(1);
});

// Unhandled promise rejection handler
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled promise rejection', {
    reason: reason instanceof Error ? reason.message : String(reason),
    promise: String(promise),
  });
  process.exit(1);
});
