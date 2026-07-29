# Concurrent Generation Lock - Quick Reference

## TL;DR

Prevents duplicate generation/dispatch of same PosterSet via Redis-based distributed lock.

## Installation

**Files Created:**
- `src/lib/concurrent-lock.ts` - Low-level lock utility
- `src/services/generation-lock.service.ts` - High-level service
- `src/workers/generation-with-lock.ts` - Generation worker pattern
- `src/workers/dispatch-with-lock.ts` - Dispatch worker pattern
- Test files with 100+ test cases

**No dependencies** - uses existing Redis (ioredis) and BullMQ

## Usage

### Import
```typescript
import { generationLockService } from '../services/generation-lock.service.js';
```

### 1. Before Enqueueing

```typescript
// Check if safe to generate
if (!await generationLockService.canGenerate(posterSetId)) {
  return res.status(409).json({ error: 'Already generating' });
}

// Proceed with enqueue
await generateQueue.add('generate', { posterSetId, ... });
```

### 2. In Worker

```typescript
// Option A: Manual (verbose)
const token = await generationLockService.tryGenerating(posterSetId);
if (!token) throw new Error('Lock failed');

try {
  await processGeneration(...);
} finally {
  await generationLockService.releaseGeneration(posterSetId, token);
}

// Option B: Automatic (concise) ⭐ RECOMMENDED
await generationLockService.withGenerationLock(posterSetId, async () => {
  await processGeneration(...);  // Lock auto-managed
});
```

### 3. Dispatch

```typescript
await generationLockService.withDispatchLock(posterSetId, async () => {
  await dispatchSet(posterSetId, occurrenceTs);
});
```

### 4. Check Status

```typescript
const status = await generationLockService.getStatus(posterSetId);
console.log(status);
// { isGenerating: true, isDispatching: false, ... }
```

## API Reference

### generationLockService

| Method | Returns | Use Case |
|--------|---------|----------|
| `tryGenerating(id)` | `string\|null` | Acquire generation lock |
| `tryDispatching(id)` | `string\|null` | Acquire dispatch lock |
| `releaseGeneration(id, token)` | `boolean` | Release generation lock |
| `releaseDispatch(id, token)` | `boolean` | Release dispatch lock |
| `withGenerationLock(id, fn)` | `T` | Execute with auto lock |
| `withDispatchLock(id, fn)` | `T` | Execute with auto lock |
| `isGenerating(id)` | `boolean` | Check if generating |
| `isDispatching(id)` | `boolean` | Check if dispatching |
| `canGenerate(id)` | `boolean` | Can start generation? |
| `canDispatch(id)` | `boolean` | Can start dispatch? |
| `getStatus(id)` | `{...}` | Full lock status |
| `forceUnlock(id, type)` | `boolean` | Admin: Force unlock |

## Configuration

In `generation-lock.service.ts`:
```typescript
private readonly generationLockTTL = 600;  // seconds (gen timeout)
private readonly dispatchLockTTL = 300;    // seconds (dispatch timeout)
private readonly lockTimeout = 5000;       // ms (acquire timeout)
```

## Examples

### Double-Click Prevention
```typescript
// User clicks "Generate" twice
const token1 = await service.tryGenerating(setId);    // ✓ acquired
const token2 = await service.tryGenerating(setId);    // null (denied)
```

### Webhook Redelivery Prevention
```typescript
// Webhook arrives, dispatch starts
const token = await service.withDispatchLock(setId, async () => {
  await dispatchSet(setId);  // Only once, even if webhook retried
});
```

### Worker Pattern
```typescript
// Best practice pattern for workers:
dispatchQueue.process(async (job) => {
  const { posterSetId } = job.data;
  
  await generationLockService.withDispatchLock(posterSetId, async () => {
    await dispatchSet(posterSetId);
  });
});
```

## Testing

```bash
# Run all lock tests
npm test -- concurrent-lock.test.ts
npm test -- generation-lock.service.test.ts
npm test -- concurrent-generation-integration.test.ts

# Run all tests
npm test
```

**Test Coverage:**
- ✓ Basic lock/unlock
- ✓ Concurrent prevention
- ✓ Token security
- ✓ Auto-expiry (TTL)
- ✓ Force unlock
- ✓ Double-click scenarios
- ✓ Webhook redelivery
- ✓ Worker patterns
- ✓ Error handling

## Admin Endpoints

```typescript
// Check lock status
GET /admin/locks/:posterSetId
// { isGenerating: true, isDispatching: false, ... }

// Force unlock
POST /admin/locks/:posterSetId/unlock
// { unlocked: true }
```

## Redis Keys

```
lock:generation:{posterSetId}  expires after 600s
lock:dispatch:{posterSetId}    expires after 300s
```

## Monitoring

### Key Metrics
- Lock acquisition rate
- Lock timeout rate
- Average lock hold time
- Force-unlock count (anomalies)

### Debug Logging
```typescript
logger.debug('Lock acquired', { resourceId, type, token });
logger.warn('Lock timeout', { resourceId, type });
logger.warn('Force-unlocked', { resourceId, type });
```

## Common Issues

| Problem | Solution |
|---------|----------|
| Always timing out | Increase `lockTimeout` or `generationLockTTL` |
| High contention | Implement client-side deduplication |
| Lock never released | Check logs, increase TTL, force-unlock |
| False duplicates | Ensure lock is checked before enqueue |

## Migration Checklist

- [ ] Copy lock files to `src/lib` and `src/services`
- [ ] Copy worker files to `src/workers`
- [ ] Update worker processors to use lock pattern
- [ ] Add status check before enqueue in controllers
- [ ] Add admin endpoints for monitoring
- [ ] Run tests: `npm test`
- [ ] Deploy to staging
- [ ] Monitor lock metrics in production

## File Locations

```
src/
├── lib/
│   └── concurrent-lock.ts                    ← Core lock utility
├── services/
│   ├── generation-lock.service.ts            ← High-level service
│   ├── generation-lock.service.test.ts       ← Service tests
│   └── concurrent-generation-integration.test.ts  ← Integration tests
└── workers/
    ├── generation-with-lock.ts               ← Generation patterns
    └── dispatch-with-lock.ts                 ← Dispatch patterns

Tests
├── concurrent-lock.test.ts                   ← Unit tests
├── generation-lock.service.test.ts           ← Service tests
└── concurrent-generation-integration.test.ts ← Integration tests
```

## Support Files

- `CONCURRENT_GENERATION_LOCK_IMPLEMENTATION.md` - Full documentation
- `CONCURRENT_LOCK_QUICK_REFERENCE.md` - This file

## Next Steps

1. **Review** implementation files
2. **Run** tests: `npm test`
3. **Integrate** with workers
4. **Add** controller checks
5. **Monitor** in production

## Questions?

Check the examples in test files - they show all usage patterns with real scenarios.
