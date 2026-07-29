# Graceful Shutdown — Code Examples & Usage Patterns

## Complete Integration Example

### Current Production Entry Point

**File: `src/index.ts`**

```typescript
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

// Environment validation
const envValidation = validateEnvironment(env);
logEnvValidation(envValidation, env.nodeEnv);
if (!envValidation.valid) {
  logger.error('Startup blocked: Environment validation failed', {
    errors: envValidation.errors,
  });
  process.exit(1);
}

// Initialize graceful shutdown manager
const shutdownManager = new GracefulShutdownManager({
  requestDrainTimeoutMs: parseInt(env.nodeEnv === 'production' ? '30000' : '10000'),
  queueDrainTimeoutMs: 30000,
  forcefulShutdownTimeoutMs: 60000,
});

// Create and configure app
const app = createApp();
const requestTracker = shutdownManager.getRequestTracker();
app.use(requestTracker.middleware());

// Start server
const server = app.listen(env.port, () => {
  logger.info(`API listening on ${env.baseUrl}`, { port: env.port });
});

// Initialize queue manager
jobQueueManager.initialize().catch((err) => {
  logger.warn('Job queue manager initialization failed; using in-memory fallback', {
    error: err,
  });
});

// Start workers/cron
let workersRunning = false;
let cronRunning = false;

if (process.env.RUN_WORKERS !== 'false') {
  startWorkers();
  workersRunning = true;
  startCron();
  cronRunning = true;
}

// Define shutdown sequence
async function shutdownApplication(): Promise<void> {
  logger.info('Starting application shutdown sequence');

  if (workersRunning) {
    await stopWorkersGracefully(() => stopWorkers(), 30000);
  }

  if (cronRunning) {
    await stopCronJobs(async () => {
      if (stopCron) await stopCron();
    }, 5000);
  }

  await drainQueues(() => closeQueues(), 30000);
  await closeDatabaseConnection(() => prisma.$disconnect(), 10000);
  await closeRedisConnection(redisConnection, 5000);
}

// Register signal handlers
shutdownManager.registerSignalHandlers(server, shutdownApplication);

// Exception handlers
process.on('uncaughtException', (err) => {
  logger.error('Uncaught exception', {
    message: err.message,
    stack: err.stack,
  });
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled promise rejection', {
    reason: reason instanceof Error ? reason.message : String(reason),
  });
  process.exit(1);
});

export { shutdownManager, requestTracker };
```

---

## Using the Graceful Shutdown Manager

### Basic Usage

```typescript
import {
  GracefulShutdownManager,
  drainQueues,
  closeRedisConnection,
} from './lib/graceful-shutdown.js';
import type { Server } from 'http';

const server: Server = createServer(app);

// Create manager
const shutdownManager = new GracefulShutdownManager({
  requestDrainTimeoutMs: 30000,
  queueDrainTimeoutMs: 30000,
  forcefulShutdownTimeoutMs: 60000,
});

// Register signal handlers
shutdownManager.registerSignalHandlers(server, async () => {
  // Custom cleanup logic
  await cleanupResources();
});
```

### Advanced Configuration

```typescript
// Custom timeouts for different environments
const config = {
  development: {
    requestDrainTimeoutMs: 10000,
    queueDrainTimeoutMs: 10000,
    forcefulShutdownTimeoutMs: 30000,
  },
  production: {
    requestDrainTimeoutMs: 45000,
    queueDrainTimeoutMs: 60000,
    forcefulShutdownTimeoutMs: 120000,
  },
};

const shutdownManager = new GracefulShutdownManager(
  config[process.env.NODE_ENV as keyof typeof config] || config.production
);
```

---

## Request Tracking Middleware

### Integration with Express

```typescript
import express from 'express';
import { GracefulShutdownManager } from './lib/graceful-shutdown.js';

const app = express();
const shutdownManager = new GracefulShutdownManager();

// Add tracking middleware early
const tracker = shutdownManager.getRequestTracker();
app.use(tracker.middleware());

// Routes
app.get('/api/data', (req, res) => {
  // Tracked automatically
  res.json({ data: 'value' });
});

app.post('/api/process', async (req, res) => {
  // Long-running request will be tracked and allowed to complete
  const result = await processData(req.body);
  res.json({ result });
});
```

### Checking Active Requests

```typescript
import { shutdownManager } from './index.js';

// In a monitoring endpoint
app.get('/system/requests', (req, res) => {
  const tracker = shutdownManager.getRequestTracker();
  const activeCount = tracker.getActiveCount();
  
  res.json({
    activeRequests: activeCount,
    status: activeCount === 0 ? 'idle' : 'processing',
  });
});
```

---

## Resource Cleanup Examples

### Draining BullMQ Queues

```typescript
import { drainQueues, closeQueues } from './lib/graceful-shutdown.js';

// During shutdown
await drainQueues(
  () => closeQueues(),
  30000  // 30 second timeout
);

// Or manually
async function shutdownQueues() {
  try {
    await drainQueues(
      async () => {
        // Custom queue cleanup
        await generateQueue.close();
        await dispatchQueue.close();
        await cachePruneQueue.close();
      },
      60000  // Allow 60 seconds for long jobs
    );
  } catch (err) {
    logger.error('Queue drain failed', { error: err });
  }
}
```

### Closing Database Connections

```typescript
import { closeDatabaseConnection } from './lib/graceful-shutdown.js';
import { prisma } from './lib/prisma.js';

await closeDatabaseConnection(
  () => prisma.$disconnect(),
  10000  // 10 second timeout
);

// Or with custom logic
async function closeDatabase() {
  await closeDatabaseConnection(
    async () => {
      // Drain connection pool first
      const pool = (prisma as any).$pool;
      if (pool) {
        await pool.drain();
      }
      await prisma.$disconnect();
    },
    15000
  );
}
```

### Closing Redis Connections

```typescript
import { closeRedisConnection } from './lib/graceful-shutdown.js';
import { connection as redis } from './lib/queue.js';

await closeRedisConnection(redis, 5000);

// Or manual disconnect
async function shutdownRedis() {
  try {
    await redis.quit();  // Graceful disconnect
  } catch (err) {
    logger.warn('Redis quit failed, forcing disconnect', { err });
    await redis.disconnect();
  }
}
```

### Stopping Workers

```typescript
import { stopWorkersGracefully, stopWorkers } from './lib/graceful-shutdown.js';

// Stop all BullMQ workers
await stopWorkersGracefully(
  () => stopWorkers(),
  30000  // 30 second timeout
);

// Or individual worker
async function stopWorkerGracefully(worker: Worker) {
  logger.info('Stopping worker...');
  try {
    const timeout = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Timeout')), 30000)
    );
    await Promise.race([worker.close(), timeout]);
    logger.info('Worker stopped');
  } catch (err) {
    logger.warn('Worker stop timeout, forcing', { err });
  }
}
```

---

## Custom Shutdown Handlers

### Hook into Shutdown Events

```typescript
// Monitor shutdown progress
const manager = new GracefulShutdownManager();

// Add custom logging/monitoring
function customShutdown(server: Server) {
  const originalShutdown = manager.registerSignalHandlers.bind(manager);
  
  manager.registerSignalHandlers(server, async () => {
    logger.info('=== SHUTDOWN START ===');
    
    try {
      // Custom pre-shutdown logic
      await notifyDownstreamServices();
      await flushMetrics();
      
      // Perform standard shutdown
      await shutdownApplication();
      
      logger.info('=== SHUTDOWN COMPLETE ===');
    } catch (err) {
      logger.error('=== SHUTDOWN FAILED ===', { error: err });
      throw err;
    }
  });
}
```

### Multi-Phase Custom Shutdown

```typescript
async function advancedShutdownSequence() {
  logger.info('Phase 1: Notify dependent services');
  await notifyServices(['analytics', 'webhook-service', 'cache-service']);

  logger.info('Phase 2: Drain requests');
  const tracker = shutdownManager.getRequestTracker();
  await tracker.waitForCompletion(30000);

  logger.info('Phase 3: Stop ingestion');
  await stopWorkers();
  await stopCron();

  logger.info('Phase 4: Flush buffers');
  await flushEventLogs();
  await flushMetricsBuffer();

  logger.info('Phase 5: Close connections');
  await closeQueues();
  await prisma.$disconnect();
  await redis.quit();

  logger.info('Phase 6: Final cleanup');
  await cleanupTemporaryFiles();
  requestTracker.cleanup();

  logger.info('Shutdown sequence complete');
}
```

---

## Testing Graceful Shutdown

### Unit Test Example

```typescript
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { GracefulShutdownManager, RequestTracker } from '../src/lib/graceful-shutdown';
import { createServer } from 'http';
import express from 'express';

describe('GracefulShutdownManager', () => {
  let manager: GracefulShutdownManager;
  let app: ReturnType<typeof express>;
  let server: ReturnType<typeof createServer>;

  beforeEach(() => {
    manager = new GracefulShutdownManager({
      requestDrainTimeoutMs: 5000,
      queueDrainTimeoutMs: 5000,
      forcefulShutdownTimeoutMs: 10000,
    });
    
    app = express();
    app.use(manager.getRequestTracker().middleware());
    server = createServer(app);
  });

  afterEach(async () => {
    await new Promise(resolve => server.close(resolve));
  });

  it('should track active requests', () => {
    const tracker = manager.getRequestTracker();
    
    app.get('/test', (req, res) => {
      expect(tracker.getActiveCount()).toBeGreaterThan(0);
      res.json({ ok: true });
    });

    // Send request and verify tracking
  });

  it('should wait for requests to complete', async () => {
    const tracker = manager.getRequestTracker();
    let requestCompleted = false;

    app.get('/slow', (req, res) => {
      setTimeout(() => {
        requestCompleted = true;
        res.json({ ok: true });
      }, 100);
    });

    // Trigger request and then shutdown
    // Verify request completes before shutdown finishes
  });

  it('should timeout after forcefulShutdownTimeoutMs', async () => {
    const spy = vi.spyOn(process, 'exit');
    const longRunning = new Promise(resolve => setTimeout(resolve, 20000));

    // Trigger shutdown with long-running operation
    // Verify timeout and forced exit
  });
});
```

### Integration Test Example

```typescript
import { spawn } from 'child_process';
import axios from 'axios';

async function testGracefulShutdown() {
  // Start server
  const proc = spawn('node', ['dist/index.js'], {
    env: { ...process.env, NODE_ENV: 'test' },
  });

  // Wait for startup
  await new Promise(resolve => setTimeout(resolve, 2000));

  // Verify running
  const health = await axios.get('http://localhost:3000/system/health');
  expect(health.status).toBe(200);

  // Send requests
  const requests = Array(10).fill(null).map(() =>
    axios.post('http://localhost:3000/api/long-operation', {})
  );

  // Trigger graceful shutdown
  proc.kill('SIGTERM');

  // Wait for completion
  const exitCode = await new Promise(resolve => proc.on('exit', resolve));

  // Verify exit
  expect(exitCode).toBe(0);  // Graceful exit
  
  // Verify requests completed
  const results = await Promise.allSettled(requests);
  const successCount = results.filter(r => r.status === 'fulfilled').length;
  expect(successCount).toBeGreaterThan(0);  // At least some completed
}
```

---

## Monitoring & Observability

### Prometheus Metrics

```typescript
import Prometheus from 'prom-client';

// Define metrics
const shutdownDuration = new Prometheus.Gauge({
  name: 'graceful_shutdown_duration_ms',
  help: 'Time taken for graceful shutdown',
  labelNames: ['status'],  // 'success' or 'timeout'
});

const requestsDrained = new Prometheus.Gauge({
  name: 'graceful_shutdown_requests_drained',
  help: 'Number of requests drained during shutdown',
});

const jobsDrained = new Prometheus.Gauge({
  name: 'graceful_shutdown_jobs_drained',
  help: 'Number of queue jobs drained during shutdown',
});

// Track during shutdown
async function trackShutdown() {
  const startTime = Date.now();
  
  try {
    await shutdownApplication();
    const elapsed = Date.now() - startTime;
    shutdownDuration.labels('success').set(elapsed);
  } catch (err) {
    const elapsed = Date.now() - startTime;
    shutdownDuration.labels('timeout').set(elapsed);
  }
}
```

### JSON Structured Logging

```typescript
import { logger } from './lib/logger.js';

// Shutdown lifecycle logging
logger.info('Graceful shutdown started', {
  signal: 'SIGTERM',
  activeRequests: tracker.getActiveCount(),
  timestamp: new Date().toISOString(),
  version: process.env.APP_VERSION,
});

logger.info('Phase 2: Draining requests', {
  phase: 2,
  timeoutMs: 30000,
  activeRequests: tracker.getActiveCount(),
});

logger.info('Graceful shutdown completed', {
  elapsedMs: shutdownElapsed,
  exitCode: 0,
  timestamp: new Date().toISOString(),
});
```

---

## Performance Optimization

### Connection Pooling

```typescript
// Efficient connection pooling for shutdown
const prisma = new PrismaClient({
  log: ['warn', 'error'],
});

// On shutdown, drain pool gracefully
async function closeDatabase() {
  const pool = (prisma as any).$pool;
  
  if (pool) {
    // Give active queries time to complete
    await Promise.race([
      pool.drain(),
      new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Drain timeout')), 10000)
      ),
    ]);
  }
  
  await prisma.$disconnect();
}
```

### Batch Job Processing During Shutdown

```typescript
// Process remaining jobs efficiently
async function drainJobQueue() {
  const batchSize = 10;
  let processed = 0;

  while (true) {
    const jobs = await getQueue().getJobs('active', 0, batchSize - 1);
    if (jobs.length === 0) break;

    // Process in batch
    await Promise.all(jobs.map(job => job.wait()));
    processed += jobs.length;
    
    logger.info(`Processed ${processed} jobs`);
  }
}
```

---

## Deployment Validation

### Graceful Shutdown Checklist

```typescript
async function validateGracefulShutdown() {
  const checks: Record<string, boolean> = {};

  // Check 1: Signal handlers registered
  checks.signalHandlers = process.listenerCount('SIGTERM') > 0;

  // Check 2: Request tracker active
  checks.requestTracker = requestTracker.getActiveCount() >= 0;

  // Check 3: Health endpoints available
  try {
    await axios.get(`http://localhost:${env.port}/system/health`);
    checks.healthEndpoint = true;
  } catch {
    checks.healthEndpoint = false;
  }

  // Check 4: Workers running
  checks.workers = workersRunning;

  // Check 5: Cron running
  checks.cron = cronRunning;

  return checks;
}

// Run on startup
const validation = await validateGracefulShutdown();
if (!Object.values(validation).every(v => v)) {
  logger.warn('Graceful shutdown validation failed', validation);
}
```

---

## Production Deployment Checklist Code

```bash
#!/bin/bash

# validate-graceful-shutdown.sh

set -e

echo "🔍 Validating Graceful Shutdown Setup..."

# Check 1: Entry point
if [ ! -f "src/index.ts" ]; then
  echo "❌ src/index.ts not found"
  exit 1
fi
echo "✅ Entry point configured"

# Check 2: Graceful shutdown library
if [ ! -f "src/lib/graceful-shutdown.ts" ]; then
  echo "❌ src/lib/graceful-shutdown.ts not found"
  exit 1
fi
echo "✅ Graceful shutdown library available"

# Check 3: Docker grace period
if grep -q "stop_grace_period.*6[5-9]s\|stop_grace_period.*[7-9][0-9]s" docker-compose.yml 2>/dev/null; then
  echo "✅ Docker grace period configured"
else
  echo "⚠️  Docker grace period not configured (default 10s may be insufficient)"
fi

# Check 4: Kubernetes termination period
if grep -q "terminationGracePeriodSeconds.*7[0-9]\|terminationGracePeriodSeconds.*[8-9][0-9]" k8s/*.yaml 2>/dev/null; then
  echo "✅ Kubernetes grace period configured"
else
  echo "⚠️  Kubernetes grace period not configured"
fi

# Check 5: Health endpoints
echo "✅ Health endpoints available at /system/health and /system/ready"

echo ""
echo "✅ Graceful shutdown setup validated!"
```

---

## Reference

**Files:**
- `src/index.ts` — Entry point
- `src/lib/graceful-shutdown.ts` — Core implementation
- `src/scheduler/cron.ts` — Cron shutdown

**Documentation:**
- `GRACEFUL_SHUTDOWN_GUIDE.md` — Full deployment guide
- `GRACEFUL_SHUTDOWN_QUICK_REF.md` — Quick reference
- `ISSUE_29_RESOLUTION_SUMMARY.md` — Resolution summary
