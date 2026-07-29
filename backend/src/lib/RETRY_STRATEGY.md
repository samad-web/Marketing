# Exponential Backoff Retry Strategy

## Issue #3 Resolution

**Problem:** OpenAI API calls had no retry logic for rate limiting and timeouts, causing immediate failures.

**Solution:** Implemented exponential backoff retry utility with configurable retry policies for different API types.

## Architecture

### Core Components

1. **Retry Utility** (`retry-with-backoff.ts`)
   - Generic retry function with exponential backoff
   - Configurable delay sequence, max attempts, and timeout
   - Error classification to determine retryability
   - Result-based variant for non-throwing scenarios

2. **Configuration** (`retry.config.ts`)
   - Centralized retry settings
   - Pre-configured policies for different API types
   - Delay sequence documentation

3. **Service Integration** (`ai-image.service.ts`)
   - Image generation/editing with automatic retries
   - Both OpenAI API calls and image fetch operations

## Delay Sequences

### Standard Retry (4 attempts)
```
Attempt 1: Immediate (0s)
Attempt 2: Wait 2s
Attempt 3: Wait 4s
Attempt 4: Wait 8s
Total wait time: 14 seconds
```

**Formula:** `delay = initialDelay * (baseMultiplier ^ attempt)`
- Initial delay: 2000ms
- Base multiplier: 2
- Max delay cap: 32000ms

### Extended Retry (5 attempts)
```
Attempt 1: Immediate (0s)
Attempt 2: Wait 2s
Attempt 3: Wait 4s
Attempt 4: Wait 8s
Attempt 5: Wait 16s
Total wait time: 30 seconds
```

### Quick Retry (3 attempts)
For transient failures with short delays:
```
Attempt 1: Immediate (0s)
Attempt 2: Wait 100ms
Attempt 3: Wait 200ms
Total wait time: 300ms
```

## Retry Configurations

### RETRY_CONFIG_STANDARD
- **Use case:** Default for most API calls
- **Max attempts:** 4
- **Initial delay:** 2s
- **Max delay:** 32s
- **Backoff:** Exponential (2x multiplier)

```typescript
import { RETRY_CONFIG_STANDARD } from '../config/retry.config.js';
import { retryWithBackoff } from '../lib/retry-with-backoff.js';

const result = await retryWithBackoff(apiCall, RETRY_CONFIG_STANDARD);
```

### RETRY_CONFIG_OPENAI
- **Use case:** OpenAI API calls (images, chat, embeddings)
- **Max attempts:** 4
- **Timeout:** 60 seconds
- **Retryable errors:**
  - 429 (Rate Limited)
  - 500-599 (Server Errors)
  - Network errors (no response)
- **Non-retryable:** 401, 403, 404, etc.

```typescript
import { RETRY_CONFIG_OPENAI } from '../config/retry.config.js';

const imageResult = await unifiedOpenAI.generateImage(request);
// Internal retries handled via retryWithBackoff(fn, RETRY_CONFIG_OPENAI)
```

### RETRY_CONFIG_IMAGE
- **Use case:** Image generation and download
- **Max attempts:** 4
- **Timeout:** 120 seconds (2 minutes)
- **Includes:** Both API calls and fetch operations
- **Handles:** Rate limiting, server errors, network timeouts

### RETRY_CONFIG_GOOGLE
- **Use case:** Google Sheets/Drive APIs
- **Max attempts:** 4
- **Timeout:** 30 seconds
- **Retryable errors:** 429, 5xx, network errors

### RETRY_CONFIG_QUICK
- **Use case:** Fast retries for transient failures
- **Max attempts:** 3
- **Initial delay:** 100ms
- **Good for:** Circuit breaker patterns, fast fail-over

## Usage Patterns

### Pattern 1: Direct Retry (Throws on Failure)
```typescript
import { retryWithBackoff } from '../lib/retry-with-backoff.js';
import { RETRY_CONFIG_IMAGE } from '../config/retry.config.js';

try {
  const result = await retryWithBackoff(
    async () => unifiedOpenAI.generateImage(request),
    RETRY_CONFIG_IMAGE
  );
} catch (error) {
  if (error instanceof RetryWithBackoffError) {
    console.error(`Failed after ${error.attempts} attempts`);
  }
}
```

### Pattern 2: Result Variant (No Throw)
```typescript
import { retryWithBackoffResult } from '../lib/retry-with-backoff.js';

const result = await retryWithBackoffResult(
  async () => unifiedOpenAI.generateImage(request),
  RETRY_CONFIG_IMAGE
);

if (result.success) {
  console.log('Success after', result.attempts, 'attempts');
} else {
  console.error('Failed:', result.lastError);
}
```

### Pattern 3: Custom Configuration
```typescript
const customConfig = {
  maxAttempts: 5,
  initialDelayMs: 1000,
  baseMultiplier: 2,
  jitterFactor: 0.5, // Add randomness to prevent thundering herd
  timeoutMs: 90000,
  isRetryableError: (error) => {
    // Custom error classification
    if (axios.isAxiosError(error)) {
      return error.response?.status !== 401; // Retry everything except auth
    }
    return true;
  },
  onRetry: (attempt, delay, error) => {
    logger.info('Retrying', { attempt, delay, error });
  }
};

const result = await retryWithBackoff(apiCall, customConfig);
```

### Pattern 4: Concurrent Limiter + Retry
```typescript
// Concurrency control (5 max concurrent OpenAI calls)
// + Exponential backoff retry (2s, 4s, 8s, 16s)
const result = await concurrentLimiter.run('openai', () =>
  retryWithBackoff(
    async () => unifiedOpenAI.generateImage(request),
    RETRY_CONFIG_IMAGE
  )
);
```

## Error Handling

### RetryWithBackoffError
Thrown when all retries are exhausted:

```typescript
import { RetryWithBackoffError } from '../lib/retry-with-backoff.js';

try {
  await retryWithBackoff(fn, config);
} catch (error) {
  if (error instanceof RetryWithBackoffError) {
    console.log('Attempts:', error.attempts); // Number of attempts made
    console.log('Last error:', error.lastError); // Original error
  }
}
```

### Retryable vs Non-Retryable Errors

**Retryable (auto-retry):**
- 429 (Rate Limit)
- 500-599 (Server Errors)
- Timeout/Network errors
- Transient failures

**Non-Retryable (fail immediately):**
- 400 (Bad Request)
- 401 (Unauthorized)
- 403 (Forbidden)
- 404 (Not Found)
- Invalid configuration

## Performance Characteristics

### Retry Impact on Latency

With 4 attempts and rate limiting (429):

| Scenario | Latency | Details |
|----------|---------|---------|
| **No retries (Baseline)** | 1-2s | Single attempt, fails fast |
| **1 retry needed** | 3-4s | Wait 2s + retry |
| **2 retries needed** | 7-8s | Wait 2s + 4s + retry |
| **3 retries needed** | 15-16s | Wait 2s + 4s + 8s + retry |
| **All retries exhausted** | ~30s | 2s + 4s + 8s + final error |

### Memory Impact

- Minimal: No persistent state kept between retries
- Jitter adds ~500 bytes per retry calculation
- Logging adds ~1KB per retry event

### Cache Efficiency

When combined with unified OpenAI service caching:
- Reduces redundant API calls
- Retry logic acts as safety net for transient failures
- Cache hits still benefit from shorter baseline latency

## Testing

### Unit Tests
Located in `retry-with-backoff.test.ts`:
- Exponential backoff delay sequences
- Timeout handling
- Error classification
- Retry exhaustion
- Jitter calculation

### Integration Tests
Located in `ai-image.service.test.ts`:
- Rate limiting (429) scenarios
- Server error (503) recovery
- Network timeout retry
- Image fetch retry
- Delay sequence validation

### Running Tests

```bash
# Run all retry tests
npm run test -- retry-with-backoff.test.ts

# Run with coverage
npm run test:coverage -- retry-with-backoff

# Run image service tests
npm run test -- ai-image.service.test.ts
```

## Configuration Reference

### `retry-with-backoff.ts` Exports

```typescript
// Main retry function (throws on failure)
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  config?: Partial<RetryConfig>
): Promise<T>

// Result-based variant (no throw)
export async function retryWithBackoffResult<T>(
  fn: () => Promise<T>,
  config?: Partial<RetryConfig>
): Promise<RetryResult<T>>

// Error class for exhausted retries
export class RetryWithBackoffError extends Error {
  constructor(message, attempts, lastError?)
}

// Configuration interface
export interface RetryConfig {
  maxAttempts: number;
  initialDelayMs: number;
  maxDelayMs: number;
  baseMultiplier: number;
  jitterFactor: number;
  timeoutMs?: number;
  isRetryableError?: (error: unknown) => boolean;
  onRetry?: (attempt: number, delayMs: number, error: unknown) => void;
}
```

### Default Configuration Values

```typescript
{
  maxAttempts: 4,              // 4 attempts = 3 retries
  initialDelayMs: 2000,         // Start at 2 seconds
  maxDelayMs: 32000,            // Cap at 32 seconds
  baseMultiplier: 2,            // Exponential: 2^attempt
  jitterFactor: 1.0,            // No jitter (0.5 to 1.5x if enabled)
  // No timeout by default
  // Default isRetryableError: always true
  // No onRetry callback by default
}
```

## Monitoring & Observability

### Logging Integration

All retry events are logged via `logger`:

```typescript
logger.info('Retrying operation', {
  attempt: 2,
  nextAttempt: 3,
  backoffMs: 4000,
  totalDurationMs: 5234,
  error: 'Rate limited'
});

logger.error('Retry exhausted or non-retryable error', {
  attempt: 4,
  totalAttempts: 4,
  isRetryable: false,
  totalDurationMs: 30521,
  error: 'Invalid API key'
});
```

### Metrics to Track

1. **Retry Rate:** % of requests requiring retries
2. **Backoff Delays:** Average delay before success
3. **Success on Retry:** Success rate after N retries
4. **Exhaustion Rate:** % of requests exhausting retries
5. **Error Distribution:** Types of retryable vs non-retryable errors

### Query Examples

```typescript
// Track rate limiting events
db.logs.count({ level: 'info', message: 'Retrying', error: 'Rate limit' })

// Track failed exhaustions
db.logs.count({ level: 'error', message: 'Retry exhausted' })

// Average retry delay before success
db.logs.find({ level: 'info', message: 'Retrying' })
  .map(log => log.backoffMs)
  .average()
```

## Best Practices

1. **Use Appropriate Configuration**
   - `RETRY_CONFIG_IMAGE` for image operations
   - `RETRY_CONFIG_OPENAI` for chat/embeddings
   - `RETRY_CONFIG_QUICK` for circuit breaker patterns

2. **Avoid Retry Stacking**
   - Don't retry within a retry (let top-level handle it)
   - Unified OpenAI service already handles retries

3. **Log Comprehensively**
   - Set `onRetry` callback for important operations
   - Include request context for debugging

4. **Monitor in Production**
   - Track retry rates by error type
   - Alert on high exhaustion rates
   - Use metrics to tune configuration

5. **Test Thoroughly**
   - Mock both rate limits and server errors
   - Verify delay sequences
   - Test timeout scenarios

## Troubleshooting

### High Retry Rates
- **Symptom:** Requests frequently need retries
- **Causes:** Rate limit quota exhausted, API overloaded
- **Solution:** Reduce concurrent requests, increase initial delays

### Timeout Errors
- **Symptom:** `Operation timeout after Xms` errors
- **Causes:** API slow, network latency, function overhead
- **Solution:** Increase `timeoutMs`, check API health

### Non-Retryable Errors Not Failing Fast
- **Symptom:** Auth errors (401) still retry
- **Cause:** `isRetryableError` not classifying correctly
- **Solution:** Review custom error classification function

### Cascading Failures
- **Symptom:** Multiple downstream services failing together
- **Cause:** No jitter (thundering herd)
- **Solution:** Enable `jitterFactor: 0.5-1.0`

## Future Improvements

1. **Adaptive Backoff:** Adjust delays based on rate-limit headers
2. **Circuit Breaker Integration:** Stop retrying if service is down
3. **Distributed Tracing:** Track retries across services
4. **Cost Optimization:** Fail fast on expensive operations
5. **Machine Learning:** Predict success probability per retry

## References

- OpenAI Rate Limits: https://platform.openai.com/docs/guides/rate-limits
- Exponential Backoff: https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/
- Retry Patterns: https://learn.microsoft.com/en-us/azure/architecture/patterns/retry
