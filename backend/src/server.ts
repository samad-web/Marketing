import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { startWorkers, stopWorkers } from './workers/index.js';
import { startCron } from './scheduler/cron.js';
import { closeQueues } from './lib/queue.js';
import { prisma } from './lib/prisma.js';

const app = createApp();

const server = app.listen(env.port, () => {
  logger.info(`API listening on ${env.baseUrl}`, { port: env.port });
});

// In dev we run workers + cron in-process. In production scale them out
// (`npm run worker`) and gate this with an env flag.
if (process.env.RUN_WORKERS !== 'false') {
  startWorkers();
  startCron();
}

async function shutdown(signal: string) {
  logger.info(`${signal} received — draining`, {});
  server.close();
  await stopWorkers();
  await closeQueues();
  await prisma.$disconnect();
  process.exit(0);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
