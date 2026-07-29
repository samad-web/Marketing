/**
 * EVOKZ Backend Entry Point with Graceful Shutdown
 *
 * Handles:
 * - Signal handling (SIGTERM, SIGINT, SIGHUP)
 * - In-flight request draining
 * - Queue and worker shutdown
 * - Database and Redis connection cleanup
 * - Graceful timeout with forced exit fallback
 */

import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { validateEnvironment, logEnvValidation } from './lib/env-validator.js';
import { startWorkers, stopWorkers } from './workers/index.js';
import { startCron, stopCron } from './scheduler/cron.js';
import { closeQueues, connection as redisConnection } from './lib/queue.js';
import { prisma } from './lib/prisma.js';
import { jobQueueManager } from './services/job-queue-manager.service.js';
import {
  GracefulShutdownManager,
  drainQueues,
  closeRedisConnection,
  closeDatabaseConnection,
  stopWorkersGracefully,
  stopCronJobs,
} from './lib/graceful-shutdown.js';

// Validate environment at startup
const envValidation = validateEnvironment(env);
logEnvValidation(envValidation, env.nodeEnv);
if (!envValidation.valid) {
  logger.error('Startup blocked: Environment validation failed', {
    errors: envValidation.errors,
  });
  process.exit(1);
}

/**
 * Initialize graceful shutdown manager
 */
const shutdownManager = new GracefulShutdownManager({
  requestDrainTimeoutMs: parseInt(env.nodeEnv === 'production' ? '30000' : '10000'),
  queueDrainTimeoutMs: 30000,
  forcefulShutdownTimeoutMs: 60000,
});

/**
 * Create and configure Express app
 */
const app = createApp();

/**
 * Add request tracking middleware
 */
const requestTracker = shutdownManager.getRequestTracker();
app.use(requestTracker.middleware());

/**
 * Start server
 */
const server = app.listen(env.port, () => {
  logger.info(`API listening on ${env.baseUrl}`, { port: env.port });
  logger.info('Graceful shutdown enabled — send SIGTERM to trigger clean shutdown');
});

/**
 * Initialize job queue manager (persistent Redis-backed queue)
 */
jobQueueManager.initialize().catch((err) => {
  logger.warn('Job queue manager initialization failed; using in-memory fallback', {
    error: err,
  });
});

/**
 * Start workers and cron jobs (in-process for dev, separate process for prod)
 */
let workersRunning = false;
let cronRunning = false;

if (process.env.RUN_WORKERS !== 'false') {
  startWorkers();
  workersRunning = true;
  startCron();
  cronRunning = true;
  logger.info('Workers and cron started');
}

/**
 * Define application shutdown sequence
 */
async function shutdownApplication(): Promise<void> {
  logger.info('Starting application shutdown sequence');

  // Phase 1: Stop workers (prevent new job pickups)
  if (workersRunning) {
    await stopWorkersGracefully(() => stopWorkers(), 30000);
  }

  // Phase 2: Stop cron jobs (prevent new job schedules)
  if (cronRunning) {
    await stopCronJobs(async () => {
      if (stopCron) {
        await stopCron();
      }
    }, 5000);
  }

  // Phase 3: Drain queues (wait for in-flight jobs)
  await drainQueues(() => closeQueues(), 30000);

  // Phase 4: Close database
  await closeDatabaseConnection(() => prisma.$disconnect(), 10000);

  // Phase 5: Close Redis
  await closeRedisConnection(redisConnection, 5000);

  logger.info('Application shutdown sequence completed');
}

/**
 * Register signal handlers and start graceful shutdown
 */
shutdownManager.registerSignalHandlers(server, shutdownApplication);

/**
 * Uncaught exception handler
 */
process.on('uncaughtException', (err) => {
  logger.error('Uncaught exception', {
    message: err.message,
    stack: err.stack,
  });
  process.exit(1);
});

/**
 * Unhandled promise rejection handler
 */
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled promise rejection', {
    reason: reason instanceof Error ? reason.message : String(reason),
    promise: String(promise),
  });
  process.exit(1);
});

// Keep process alive
process.on('exit', (code) => {
  logger.info('Process exiting', { code });
});

export { shutdownManager, requestTracker };
