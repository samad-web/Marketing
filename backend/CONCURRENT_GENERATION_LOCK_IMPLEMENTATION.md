# Concurrent Generation Lock Implementation

## Overview

This document describes the implementation of a Redis-based concurrent generation lock mechanism that prevents race conditions when the same PosterSet is enqueued or processed multiple times concurrently.

## Problem Statement

### Issue #2: Same PosterSet Enqueued Twice

**Problem:** If the same PosterSet is enqueued twice (via duplicate requests, double-click, or retry logic), multiple workers could process it simultaneously, causing:
- Duplicate image generation
- Duplicate API calls to OpenAI
- Duplicate uploads to Google Drive
- Race conditions on database updates
- Wasted resources and costs

**Example Scenarios:**
1. User clicks "Generate" button twice rapidly (double-click)
2. Webhook redelivered before first processing completes
3. Retry logic re-enqueues same set without deduplication
4. Multiple instances of the same job in queue

## Solution Architecture

### Components

#### 1. **concurrent-lock.ts** - Low-level Redis Lock Utility
- Redis-based distributed lock using SET NX EX
- Unique token generation for safety
- Automatic expiry (TTL) to prevent deadlocks
- Safe unlock via token comparison (Lua script)

**Key Methods:**
```typescript
acquire(resourceId, type, timeoutMs, ttlSeconds): Promise<string | null>
release(resourceId, token, type): Promise<boolean>
isLocked(resourceId, type): Promise<boolean>
withLock<T>(resourceId, fn, type): Promise<T>
```

#### 2. **generation-lock.service.ts** - High-level Lock Management
- Service layer for application-specific lock logic
- Generation and dispatch lock types
- Status checking and reporting
- Stale lock detection

**Key Methods:**
```typescript
tryGenerating(posterSetId): Promise<string | null>
tryDispatching(posterSetId): Promise<string | null>
releaseGeneration(posterSetId, token): Promise<boolean>
withGenerationLock(posterSetId, fn): Promise<T>
getStatus(posterSetId): Promise<{isGenerating, isDispatching, ttls}>
```

#### 3. **generation-with-lock.ts** - Worker Integration
- Pattern for using locks in generation workers
- Manual lock management
- Helper pattern using withLock

#### 4. **dispatch-with-lock.ts** - Dispatch Integration
- Pattern for using locks in dispatch workers
- Prevents duplicate sends

## Usage Patterns

### Pattern 1: Manual Lock Management

```typescript
// Acquire lock
const lockToken = await generationLockService.tryGenerating(posterSetId);
if (!lockToken) {
  throw new Error('PosterSet is already being generated');
}

try {
  // Do work
  await generatePosterSet(posterSetId);
} finally {
  // Always release
  await generationLockService.releaseGeneration(posterSetId, lockToken);
}
```

### Pattern 2: Automatic Lock Management (Recommended)

```typescript
await generationLockService.withGenerationLock(posterSetId, async () => {
  // Lock is automatically acquired
  // Your code here
  await generatePosterSet(posterSetId);
  // Lock is automatically released
});
```

### Pattern 3: Status Checking

```typescript
// Check if generating/dispatching
const isGenerating = await generationLockService.isGenerating(posterSetId);
const isDispatching = await generationLockService.isDispatching(posterSetId);

// Get comprehensive status
const status = await generationLockService.getStatus(posterSetId);
console.log(status);
// {
//   isGenerating: true,
//   isDispatching: false,
//   generationLockTTL: 295,  // seconds
//   dispatchLockTTL: 0
// }
```

## Integration Points

### Workers (BullMQ)

#### Generation Worker
```typescript
// src/workers/index.ts or similar
generateQueue.process(async (job) => {
  const { posterSetId, ...jobData } = job.data;
  
  // Use lock pattern
  const lockToken = await generationLockService.tryGenerating(posterSetId);
  if (!lockToken) {
    // Retry job or skip
    throw new Error('Resource locked');
  }

  try {
    await processGeneration(jobData);
  } finally {
    await generationLockService.releaseGeneration(posterSetId, lockToken);
  }
});
```

#### Dispatch Worker
```typescript
dispatchQueue.process(async (job) => {
  const { posterSetId, occurrenceTs } = job.data;
  
  const lockToken = await generationLockService.tryDispatching(posterSetId);
  if (!lockToken) {
    throw new Error('Resource locked');
  }

  try {
    await dispatchSet(posterSetId, occurrenceTs);
  } finally {
    await generationLockService.releaseDispatch(posterSetId, lockToken);
  }
});
```

### Controllers

#### Enqueue Generation
```typescript
// Prevent enqueue if already generating
const canGenerate = await generationLockService.canGenerate(posterSetId);
if (!canGenerate) {
  return res.status(409).json({
    error: 'PosterSet is already being generated',
    status: await generationLockService.getStatus(posterSetId)
  });
}

await generateQueue.add('generate', jobData);
res.status(202).json({ queued: true });
```

#### Enqueue Dispatch
```typescript
const canDispatch = await generationLockService.canDispatch(posterSetId);
if (!canDispatch) {
  return res.status(409).json({
    error: 'PosterSet is already being dispatched'
  });
}

await dispatchQueue.add('dispatch', jobData);
res.status(202).json({ queued: true });
```

## Configuration

### Lock TTLs

```typescript
// In generation-lock.service.ts
private readonly generationLockTTL = 600;  // 10 minutes
private readonly dispatchLockTTL = 300;    // 5 minutes
private readonly lockTimeout = 5000;       // 5 seconds to acquire
```

Adjust based on your requirements:
- **generationLockTTL**: How long a PosterSet is locked during generation
- **dispatchLockTTL**: How long a PosterSet is locked during dispatch
- **lockTimeout**: Maximum time to wait for lock acquisition

## Testing

### Test Coverage

Three test suites provided:

#### 1. Unit Tests: `concurrent-lock.test.ts`
- Basic lock acquire/release
- Token mismatch prevention
- Concurrent access handling
- Auto-expiry validation
- Force unlock
- WithLock helper
- Lock cleanup

**Run:**
```bash
npm test -- concurrent-lock.test.ts
```

#### 2. Service Tests: `generation-lock.service.test.ts`
- Try generating/dispatching
- Status checking
- Can generate/dispatch checks
- Force unlock
- Error handling

**Run:**
```bash
npm test -- generation-lock.service.test.ts
```

#### 3. Integration Tests: `concurrent-generation-integration.test.ts`
- Double-click generation/dispatch
- Webhook redelivery
- Bulk generation on same set
- Retry logic
- Generation then dispatch workflow
- Concurrent multiple sets
- Worker patterns
- Backpressure handling
- Security: Token hijacking prevention

**Run:**
```bash
npm test -- concurrent-generation-integration.test.ts
```

### Running All Tests

```bash
npm test
```

## Monitoring and Debugging

### Check Lock Status

```typescript
// API endpoint for debugging
app.get('/admin/locks/:posterSetId', async (req, res) => {
  const status = await generationLockService.getStatus(req.params.posterSetId);
  res.json(status);
});
```

### Force Unlock (Admin)

```typescript
app.post('/admin/locks/:posterSetId/unlock', async (req, res) => {
  const { type = 'generation' } = req.body;
  const success = await generationLockService.forceUnlock(
    req.params.posterSetId,
    type
  );
  res.json({ unlocked: success });
});
```

### Check and Resolve Stale Locks

```typescript
// Can be run as a scheduled job
async function cleanupStaleLocks() {
  const posterSets = await posterSetRepo.list();
  for (const set of posterSets) {
    await generationLockService.checkAndResolveStale(set.id);
  }
}
```

## Redis Keys

Lock keys stored in Redis follow this pattern:

```
lock:generation:{posterSetId}  -> {token}
lock:dispatch:{posterSetId}    -> {token}
```

Example:
```
lock:generation:set-123abc -> 1693847293-x7k9m2p
lock:dispatch:set-123abc   -> 1693847294-q5r2n8x
```

**TTL**: Auto-expires based on configuration (600s for generation, 300s for dispatch)

## Failure Scenarios

### Scenario 1: Worker Dies While Holding Lock
- **TTL-based auto-expiry** ensures lock is released after 10 minutes
- Next worker can acquire lock and retry

### Scenario 2: Lock Acquired but Worker Never Starts
- **Monitor** lock TTL in production
- **Admin endpoint** can force-unlock if needed

### Scenario 3: Network Partition
- Token-based comparison ensures **only correct holder** can release
- Prevents unauthorized unlock

### Scenario 4: Rapid Enqueue of Same Set
- First worker acquires lock
- Other enqueues fail lock acquisition
- Can implement:
  - Skip duplicate (idempotent)
  - Retry later (exponential backoff)
  - Notify user (already processing)

## Performance Impact

### Overhead per Operation

| Operation | Latency | Notes |
|-----------|---------|-------|
| Acquire lock | 1-5ms | Redis SET NX EX |
| Release lock | 1-3ms | Lua script with comparison |
| Status check | <1ms | EXISTS + TTL |
| With lock | 2-8ms | Acquire + Release wrapper |

### Concurrency Handling

- **Same posterSetId**: Sequential (lock prevents concurrent)
- **Different posterSetId**: Fully concurrent (independent locks)
- **Max concurrent operations**: Redis can handle thousands of locks

## Security Considerations

1. **Token Safety**
   - Unique per lock attempt
   - Cannot guess or predict
   - Required to release lock

2. **Lua Script**
   - Atomic compare-and-delete
   - Prevents race conditions in release

3. **TTL Auto-Expiry**
   - Prevents indefinite locks
   - Limits damage from bugs

4. **Admin Force-Unlock**
   - Protected endpoint
   - Should require authentication
   - Log all force-unlocks

## Migration Guide

### For Existing Code

If you have existing generation/dispatch code without locks:

1. **Find all generator calls:**
   ```bash
   grep -r "generateQueue.add\|dispatchQueue.add" src/
   ```

2. **Wrap with locks:**
   ```typescript
   // Before
   await generateQueue.add('generate', jobData);

   // After
   const canGenerate = await generationLockService.canGenerate(posterSetId);
   if (!canGenerate) throw new Error('Already generating');
   await generateQueue.add('generate', jobData);
   ```

3. **Update workers** to use lock pattern (see Worker Integration section)

4. **Test thoroughly** before production deployment

## Best Practices

1. **Always Use Try/Finally**
   ```typescript
   const token = await lock.acquire(...);
   try {
     // work
   } finally {
     await lock.release(..., token);
   }
   ```

2. **Prefer WithLock Helper**
   ```typescript
   await lock.withLock(..., async () => {
     // work (auto-managed)
   });
   ```

3. **Check TTL Configuration**
   - Should be longer than max expected work time
   - Shorter = faster recovery from hangs
   - Longer = more safety margin

4. **Monitor Lock Contention**
   - Track failed acquisitions
   - Alert if consistently retrying

5. **Log Lock Events**
   - Acquisition
   - Release
   - Timeout/Failure
   - Useful for debugging race conditions

## Troubleshooting

### Issue: Lock Never Released
- **Cause**: Worker crashed, bug in code
- **Fix**: Check logs, force-unlock via admin endpoint, increase TTL

### Issue: Constant Timeout
- **Cause**: TTL too short for work
- **Fix**: Increase generationLockTTL/dispatchLockTTL

### Issue: High Contention
- **Cause**: Many requests for same set
- **Fix**: Implement client-side deduplication, queue coalescing

### Issue: False Lock Status
- **Cause**: TTL expired but old state in cache
- **Fix**: Always query Redis directly, not cache

## Further Reading

- [Redis Locks](https://redis.io/docs/manual/patterns/distributed-locks/)
- [Redlock Algorithm](https://redis.io/docs/reference/patterns/distributed-locks/)
- [BullMQ Documentation](https://docs.bullmq.io/)
- [Node.js Redis Client](https://github.com/luin/ioredis)

## Support

For issues or questions:
1. Check test cases for usage examples
2. Review logs for lock-related entries
3. Use admin endpoints to inspect lock state
4. Consult troubleshooting section above
