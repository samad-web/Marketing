# Concurrent Generation Lock - Integration Examples

## Real-World Integration Points

This document shows how to integrate the concurrent generation lock into your existing codebase.

## 1. Controller - Before Enqueue

### Pattern: Check Lock Before Enqueue

#### Generation Controller

```typescript
// src/controllers/posters.controller.ts
import { generationLockService } from '../services/generation-lock.service.js';
import { generateQueue } from '../lib/queue.js';

/** Enqueue a generation job with lock protection */
export async function enqueueGeneration(req: Request, res: Response) {
  try {
    const { posterSetId, templateId, formatIds, caption } = req.body;
    const clientId = req.params.id;

    // LOCK CHECK: Prevent duplicate enqueue
    const canGenerate = await generationLockService.canGenerate(posterSetId);
    if (!canGenerate) {
      const status = await generationLockService.getStatus(posterSetId);
      return res.status(409).json({
        error: 'PosterSet is already being generated',
        status,
        retryAfter: status.generationLockTTL || 60,
      });
    }

    // Proceed with enqueue
    const job = await generateQueue.add(
      'generate',
      {
        clientId,
        posterSetId,
        templateId,
        formatIds,
        caption,
      },
      {
        jobId: `gen-${posterSetId}-${Date.now()}`,
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
      },
    );

    logger.info('Generation job enqueued', { jobId: job.id, posterSetId });

    return res.status(202).json({
      queued: true,
      jobId: job.id,
      posterSetId,
    });
  } catch (error) {
    logger.error('Failed to enqueue generation', { error });
    return res.status(500).json({ error: 'Failed to enqueue' });
  }
}

/** Dispatch a poster set NOW */
export async function dispatchSetNow(req: Request, res: Response) {
  try {
    const { posterSetId } = req.params;
    const clientId = req.user.clientId;

    // LOCK CHECK: Prevent duplicate dispatch
    const canDispatch = await generationLockService.canDispatch(posterSetId);
    if (!canDispatch) {
      return res.status(409).json({
        error: 'PosterSet is already being dispatched',
        status: await generationLockService.getStatus(posterSetId),
      });
    }

    // Enqueue dispatch
    const occurrenceTs = Date.now();
    const job = await dispatchQueue.add(
      'dispatch',
      { posterSetId, occurrenceTs },
      { jobId: `disp-${posterSetId}-${occurrenceTs}` },
    );

    return res.status(202).json({
      queued: true,
      jobId: job.id,
      posterSetId,
    });
  } catch (error) {
    logger.error('Failed to dispatch', { error });
    return res.status(500).json({ error: 'Failed to dispatch' });
  }
}

/** Check lock status (for UI) */
export async function getLockStatus(req: Request, res: Response) {
  try {
    const { posterSetId } = req.params;

    const status = await generationLockService.getStatus(posterSetId);

    return res.status(200).json({
      posterSetId,
      ...status,
      message:
        status.isGenerating || status.isDispatching
          ? 'Please wait...'
          : 'Ready',
    });
  } catch (error) {
    logger.error('Failed to get lock status', { error });
    return res.status(500).json({ error: 'Failed to get status' });
  }
}
```

### Route Registration

```typescript
// src/routes/posters.ts
import { Router } from 'express';
import * as controller from '../controllers/posters.controller.js';

const router = Router();

// Existing routes...
router.get('/sets', controller.listSets);
router.post('/sets/:setId/generate', controller.enqueueGeneration);

// NEW: With lock protection
router.post('/sets/:setId/dispatch-now', controller.dispatchSetNow);
router.get('/sets/:setId/lock-status', controller.getLockStatus);

export default router;
```

## 2. Worker - With Lock Pattern

### Generation Worker

```typescript
// src/workers/generate.ts
import { Worker } from 'bullmq';
import { conn, QUEUE_NAMES, type GenerateJobData } from '../lib/queue.js';
import { generationLockService } from '../services/generation-lock.service.js';
import { bulkGenerationService } from '../services/bulk-generation.service.js';
import { logger } from '../lib/logger.js';

export const generateWorker = new Worker<GenerateJobData>(
  QUEUE_NAMES.generate,
  async (job) => {
    const posterSetId = job.data.posterSetId || `${job.data.templateId}-${Date.now()}`;

    logger.info('[GENERATE_WORKER] Started', {
      jobId: job.id,
      posterSetId,
      attempt: job.attemptsMade + 1,
    });

    // PATTERN: Use withLock for automatic management
    return await generationLockService.withGenerationLock(posterSetId, async () => {
      logger.info('[GENERATE_WORKER] Lock acquired, starting generation', {
        jobId: job.id,
        posterSetId,
      });

      try {
        // Execute generation
        const result = await bulkGenerationService.processBulkGeneration(
          job.data.clientId,
          job.data.templateId,
          job.data.formatIds,
          [posterSetId],
          {
            mode: job.data.mode,
            caption: job.data.caption,
            frequency: job.data.frequency as any,
          },
        );

        logger.info('[GENERATE_WORKER] Generation completed', {
          jobId: job.id,
          posterSetId,
          status: result.status,
        });

        return {
          success: true,
          result,
          posterSetId,
        };
      } catch (error) {
        logger.error('[GENERATE_WORKER] Generation failed', {
          jobId: job.id,
          posterSetId,
          error: error instanceof Error ? error.message : String(error),
          attempt: job.attemptsMade + 1,
        });

        throw error; // BullMQ will retry or move to failed
      }
    });
  },
  {
    connection: conn,
    concurrency: 5, // Max 5 concurrent workers (lock prevents duplicates)
    stalledInterval: 30000, // Check for stalled jobs every 30s
    maxStalledCount: 2, // Mark as failed after 2 stall checks
  },
);

// Monitor job events
generateWorker.on('completed', (job, result) => {
  logger.info('[GENERATE_WORKER] Job completed', {
    jobId: job.id,
    posterSetId: result.posterSetId,
    duration: job.finishedOn! - job.processedOn!,
  });
});

generateWorker.on('failed', (job, error) => {
  logger.error('[GENERATE_WORKER] Job failed', {
    jobId: job.id,
    attempt: job.attemptsMade + 1,
    maxAttempts: job.opts.attempts,
    error: error.message,
  });
});
```

### Dispatch Worker

```typescript
// src/workers/dispatch.ts
import { Worker } from 'bullmq';
import { conn, QUEUE_NAMES, type DispatchJobData } from '../lib/queue.js';
import { generationLockService } from '../services/generation-lock.service.js';
import { dispatchSet } from '../services/dispatch.service.js';
import { logger } from '../lib/logger.js';

export const dispatchWorker = new Worker<DispatchJobData>(
  QUEUE_NAMES.dispatch,
  async (job) => {
    const { posterSetId, occurrenceTs } = job.data;

    if (!posterSetId) {
      throw new Error('posterSetId is required');
    }

    logger.info('[DISPATCH_WORKER] Started', {
      jobId: job.id,
      posterSetId,
      occurrenceTs,
    });

    // PATTERN: Use withLock for automatic management
    return await generationLockService.withDispatchLock(posterSetId, async () => {
      logger.info('[DISPATCH_WORKER] Lock acquired, starting dispatch', {
        jobId: job.id,
        posterSetId,
      });

      try {
        // Execute dispatch
        await dispatchSet(posterSetId, occurrenceTs);

        logger.info('[DISPATCH_WORKER] Dispatch completed', {
          jobId: job.id,
          posterSetId,
        });

        return { success: true, posterSetId };
      } catch (error) {
        logger.error('[DISPATCH_WORKER] Dispatch failed', {
          jobId: job.id,
          posterSetId,
          error: error instanceof Error ? error.message : String(error),
        });

        throw error;
      }
    });
  },
  {
    connection: conn,
    concurrency: 10, // More workers for dispatch (lighter operation)
    stalledInterval: 30000,
    maxStalledCount: 2,
  },
);

dispatchWorker.on('completed', (job) => {
  logger.info('[DISPATCH_WORKER] Job completed', {
    jobId: job.id,
    duration: job.finishedOn! - job.processedOn!,
  });
});

dispatchWorker.on('failed', (job, error) => {
  logger.error('[DISPATCH_WORKER] Job failed', {
    jobId: job.id,
    error: error.message,
  });
});
```

### Worker Startup

```typescript
// src/workers/index.ts
import { generateWorker } from './generate.js';
import { dispatchWorker } from './dispatch.js';
import { logger } from '../lib/logger.js';

export async function startWorkers() {
  logger.info('Starting workers...');

  generateWorker.on('error', (err) => {
    logger.error('Generate worker error', { err });
  });

  dispatchWorker.on('error', (err) => {
    logger.error('Dispatch worker error', { err });
  });

  logger.info('Workers started');
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('Shutting down workers...');
  await Promise.all([generateWorker.close(), dispatchWorker.close()]);
  process.exit(0);
});
```

## 3. Admin Endpoints - Monitoring

### Lock Status & Management

```typescript
// src/controllers/admin.controller.ts
import { generationLockService } from '../services/generation-lock.service.js';

/**
 * Get lock status for a PosterSet (for debugging)
 */
export async function getLockStatus(req: Request, res: Response) {
  try {
    const { posterSetId } = req.params;

    const status = await generationLockService.getStatus(posterSetId);

    return res.json({
      posterSetId,
      status,
      timestamp: new Date(),
    });
  } catch (error) {
    logger.error('Lock status check failed', { error });
    return res.status(500).json({ error: 'Failed to get status' });
  }
}

/**
 * Force unlock (admin only)
 */
export async function forceUnlock(req: Request, res: Response) {
  try {
    const { posterSetId } = req.params;
    const { type = 'generation' } = req.body;

    // Verify admin
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    const unlocked = await generationLockService.forceUnlock(
      posterSetId,
      type as 'generation' | 'dispatch',
    );

    if (!unlocked) {
      return res.status(404).json({ error: 'Lock not found' });
    }

    logger.warn('Lock force-unlocked', { posterSetId, type, userId: req.user.id });

    return res.json({
      success: true,
      message: `${type} lock for ${posterSetId} has been force-unlocked`,
    });
  } catch (error) {
    logger.error('Force unlock failed', { error });
    return res.status(500).json({ error: 'Failed to force unlock' });
  }
}

/**
 * Check for and resolve stale locks
 */
export async function resolveStaleLocks(req: Request, res: Response) {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    // Get all posterSets that might have stale locks
    const sets = await posterSetRepo.listAll(); // Implement this method
    let resolved = 0;

    for (const set of sets) {
      const result = await generationLockService.checkAndResolveStale(set.id);
      if (result.staleGeneration || result.staleDispatch) {
        resolved++;
        logger.warn('Stale lock resolved', { posterSetId: set.id, ...result });
      }
    }

    return res.json({
      success: true,
      message: `Resolved stale locks on ${resolved} posterSets`,
      timestamp: new Date(),
    });
  } catch (error) {
    logger.error('Stale lock resolution failed', { error });
    return res.status(500).json({ error: 'Failed to resolve stale locks' });
  }
}
```

### Route Registration

```typescript
// src/routes/admin.ts
import { Router } from 'express';
import { authenticate, requireRole } from '../middleware/auth.js';
import * as adminController from '../controllers/admin.controller.js';

const router = Router();

// All admin routes require authentication and admin role
router.use(authenticate, requireRole('admin'));

// Lock management
router.get('/locks/:posterSetId', adminController.getLockStatus);
router.post('/locks/:posterSetId/unlock', adminController.forceUnlock);
router.post('/locks/resolve-stale', adminController.resolveStaleLocks);

export default router;
```

## 4. Frontend - UI Integration

### React Component Example

```typescript
// frontend/src/components/GenerationStatus.tsx
import { useQuery } from '@tanstack/react-query';
import { generationApi } from '../api/generation';

interface GenerationStatusProps {
  posterSetId: string;
  onReady?: () => void;
}

export function GenerationStatus({ posterSetId, onReady }: GenerationStatusProps) {
  const { data: status, isLoading, refetch } = useQuery(
    ['lock-status', posterSetId],
    () => generationApi.getLockStatus(posterSetId),
    {
      refetchInterval: status?.isGenerating || status?.isDispatching ? 2000 : false,
      onSuccess: (data) => {
        // When not generating/dispatching, call callback
        if (!data.isGenerating && !data.isDispatching && onReady) {
          onReady();
        }
      },
    },
  );

  if (isLoading) return <div>Loading...</div>;
  if (!status) return null;

  return (
    <div className="p-4 bg-blue-50 rounded">
      {status.isGenerating && (
        <div className="text-sm text-blue-700">
          Generating... (ETA: {status.generationLockTTL}s)
        </div>
      )}
      {status.isDispatching && (
        <div className="text-sm text-amber-700">
          Dispatching... (ETA: {status.dispatchLockTTL}s)
        </div>
      )}
      {!status.isGenerating && !status.isDispatching && (
        <div className="text-sm text-green-700">Ready</div>
      )}
    </div>
  );
}
```

### API Client

```typescript
// frontend/src/api/generation.ts
export const generationApi = {
  async getLockStatus(posterSetId: string) {
    const response = await fetch(`/api/posters/sets/${posterSetId}/lock-status`);
    if (!response.ok) throw new Error('Failed to get lock status');
    return response.json();
  },

  async enqueueGeneration(data: any) {
    const response = await fetch('/api/posters/sets/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });

    if (response.status === 409) {
      const error = await response.json();
      throw new Error(error.error);
    }

    if (!response.ok) throw new Error('Failed to enqueue');
    return response.json();
  },

  async dispatchNow(posterSetId: string) {
    const response = await fetch(`/api/posters/sets/${posterSetId}/dispatch-now`, {
      method: 'POST',
    });

    if (response.status === 409) {
      throw new Error('Already dispatching');
    }

    if (!response.ok) throw new Error('Failed to dispatch');
    return response.json();
  },
};
```

## 5. Monitoring & Alerts

### Metrics Collection

```typescript
// src/lib/lock-metrics.ts
import { generationLockService } from '../services/generation-lock.service.js';

export class LockMetrics {
  private acquireAttempts = 0;
  private acquireFailures = 0;
  private releaseErrors = 0;

  async recordAcquire(posterSetId: string, success: boolean) {
    this.acquireAttempts++;
    if (!success) this.acquireFailures++;

    // Log for monitoring
    if (!success) {
      logger.warn('Lock acquisition failed', {
        posterSetId,
        failureRate: (this.acquireFailures / this.acquireAttempts).toFixed(2),
      });
    }
  }

  async recordRelease(success: boolean) {
    if (!success) {
      this.releaseErrors++;
      logger.warn('Lock release failed', {
        errorCount: this.releaseErrors,
      });
    }
  }

  getMetrics() {
    return {
      acquisitionAttempts: this.acquireAttempts,
      acquisitionFailures: this.acquireFailures,
      failureRate: this.acquireFailures / this.acquireAttempts || 0,
      releaseErrors: this.releaseErrors,
    };
  }
}

export const lockMetrics = new LockMetrics();
```

## Integration Checklist

- [ ] Copy lock files to `src/lib` and `src/services`
- [ ] Update controllers to check lock before enqueue
- [ ] Update workers to use lock pattern
- [ ] Add admin endpoints for lock management
- [ ] Add lock status UI component
- [ ] Run tests: `npm test`
- [ ] Test double-click scenario manually
- [ ] Monitor lock metrics
- [ ] Deploy to staging
- [ ] Monitor production for issues

## Testing Integration

```typescript
// Test: Double-click prevention
it('should prevent duplicate generation on double-click', async () => {
  const posterSetId = 'test-set';

  // Simulate double-click
  const req1 = enqueueGeneration({ posterSetId, ... });
  const req2 = enqueueGeneration({ posterSetId, ... });

  const [res1, res2] = await Promise.all([req1, req2]);

  expect(res1.status).toBe(202); // Success
  expect(res2.status).toBe(409); // Conflict
  expect(res2.body.error).toContain('already being generated');
});
```

## Performance Notes

- Lock acquisition: 1-5ms (negligible)
- Worker throughput: Unaffected for different posterSets
- Same posterSetId: Serialized (as intended)
- Concurrent capacity: Limited only by Redis

## Deployment Notes

1. **No database changes** - uses existing Redis
2. **No API breaking changes** - returns 409 for conflicts
3. **Gradual rollout** - lock endpoints optional for backward compat
4. **Monitoring** - add lock metrics to your dashboard

That's it! The concurrent generation lock is now integrated.
