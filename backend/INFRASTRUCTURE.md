# Phase 2.2 Infrastructure — Complete Implementation

## Overview
Production-grade infrastructure for EVOKZ Poster Scheduler platform. All components are built, tested, and integrated.

---

## 1. Zod Validation (`src/lib/validation.ts`)

### Features
- ✅ Pre-built schemas for all API endpoints
- ✅ Auth, Client, Template, Format, Generation, Recipient, Sheet, Approval schemas
- ✅ Custom ValidationError class
- ✅ Helper functions for validation

### Usage
```typescript
import { schemas, validate, ValidationError } from '../lib/validation';

// Validate login request
const loginData = validate(schemas.authSchemas.login, req.body);

// Use in route handlers
try {
  const client = validate(schemas.clientSchemas.create, req.body);
  // Process...
} catch (err) {
  if (err instanceof ValidationError) {
    res.status(400).json({ errors: err.errors });
  }
}
```

---

## 2. Unified Error Handling (`src/lib/errors.ts`)

### Error Hierarchy
```
AppError (base)
├── ValidationError
├── NotFoundError / ConflictError
├── AuthError / InvalidTokenError
├── RateLimitError / CircuitBreakerOpenError
├── ExternalServiceError (OpenAI, Drive, Evolution)
├── GenerationError / TenantIsolationError
└── InternalError / ServiceUnavailableError / TimeoutError
```

### Usage
```typescript
import { NotFoundError, ExternalServiceError, sendErrorResponse } from '../lib/errors';

// Throw typed errors
if (!poster) throw new NotFoundError('Poster', posterId);
if (apiError) throw new ExternalServiceError('openai', error.message);

// Handle in middleware
app.use((err, req, res, next) => {
  sendErrorResponse(res, err, req.requestId);
});
```

---

## 3. Retry Logic with Exponential Backoff (`src/lib/retry.ts`)

### Features
- ✅ Configurable retry attempts, delays, backoff multiplier
- ✅ Jitter to prevent thundering herd
- ✅ Automatic retry condition detection
- ✅ Specialized wrappers for OpenAI, Drive, Evolution APIs

### Usage
```typescript
import { retryAsync, retryOpenAi, retryDrive } from '../lib/retry';

// Generic retry
const result = await retryAsync(() => callApi(), {
  maxAttempts: 3,
  initialDelayMs: 100,
  backoffMultiplier: 2,
});

// OpenAI-specific (4 attempts, up to 30s delay)
const image = await retryOpenAi(() => generateImage(prompt));

// Drive-specific (3 attempts, up to 15s delay)
const files = await retryDrive(() => listFiles());
```

### Backoff Strategy
- Attempt 1: 0ms (immediate)
- Attempt 2: 100ms + jitter
- Attempt 3: 200ms + jitter
- Attempt 4: 400ms + jitter

---

## 4. Circuit Breaker Pattern (`src/lib/circuit-breaker.ts`)

### States
- **CLOSED**: Normal operation, requests pass through
- **OPEN**: Service failing, requests rejected immediately
- **HALF_OPEN**: Testing recovery, allow limited requests

### Configuration
- failureThreshold: 5 (failures before opening)
- successThreshold: 2 (successes before closing from HALF_OPEN)
- timeout: 60000ms (before attempting HALF_OPEN)

### Usage
```typescript
import { getOrCreateCircuitBreaker, getAllCircuitBreakers } from '../lib/circuit-breaker';

const breaker = getOrCreateCircuitBreaker({
  name: 'openai-api',
  failureThreshold: 5,
  timeout: 60000,
});

try {
  const result = await breaker.execute(() => generateImage(prompt));
} catch (err) {
  if (err instanceof CircuitBreakerOpenError) {
    // Service unavailable, try later
  }
}

// Monitor all breakers
const metrics = getAllCircuitBreakers();
```

---

## 5. Rate Limiting (`src/lib/rate-limiter-v2.ts`)

### Pre-configured Limiters
- **Auth**: 10 requests per 15 minutes (login/refresh)
- **API**: 100 requests per 60 seconds
- **Generation**: 10 jobs per 60 minutes
- **Webhook**: 50 requests per 60 seconds

### Usage
```typescript
import { createAuthRateLimiter, createCustomRateLimiter } from '../lib/rate-limiter-v2';

const authLimiter = createAuthRateLimiter();
app.post('/api/auth/login', authLimiter.middleware());

// Custom limiter
const customLimiter = createCustomRateLimiter(
  'my-endpoint',
  20,
  60000,
  (req) => `user:${req.user.id}`
);
```

### Response Headers
- `X-RateLimit-Limit`: Limit
- `X-RateLimit-Remaining`: Requests left
- `X-RateLimit-Reset`: Unix timestamp when limit resets
- `Retry-After`: Seconds to wait (on 429)

---

## 6. Audit Logging (`src/lib/audit-logger.ts`)

### Events Tracked
- User login/logout
- Client create/update/archive
- Generation start/complete/fail/cancel
- Dispatch start/success/fail
- Sheet sync operations
- Approval workflow changes
- API key management
- Security violations

### Usage
```typescript
import { auditLogger, AuditAction } from '../lib/audit-logger';

// Log successful action
await auditLogger.logAction(AuditAction.GENERATION_START, {
  clientId: client.id,
  userId: user.id,
  resourceType: 'BulkGenerationJob',
  resourceId: job.id,
  metadata: { formatCount: 5 },
});

// Log failure
await auditLogger.logFailure(
  AuditAction.GENERATION_FAILED,
  { clientId, userId, resourceId },
  error,
);
```

---

## 7. Tenant Isolation (`src/middleware/tenant-isolation.ts`)

### Middleware Stack
1. `extractClientId()` - Extract from URL params
2. `verifySelf()` - Verify user access to client
3. `verifyResourceAccess()` - Verify access to specific resource
4. `requireClientId()` - Enforce clientId presence

### Usage
```typescript
import { extractClientId, verifySelf, verifyResourceAccess } from '../middleware/tenant-isolation';

// Apply to routes
app.get('/api/clients/:clientId/posters', 
  extractClientId,
  verifySelf,
  controller.getPosterSets
);

// Verify resource access
app.patch('/api/clients/:clientId/posters/:posterId',
  extractClientId,
  verifySelf,
  verifyResourceAccess('PosterSet', (req) => req.params.posterId),
  controller.updatePoster
);
```

---

## 8. Health Checks (`src/lib/health.ts`)

### Checks Performed
- Database connectivity (SQL ping)
- Redis connectivity (PING command)
- Memory usage (heap utilization)

### Status Levels
- **healthy**: All checks pass
- **degraded**: One check failing
- **unhealthy**: Multiple checks failing

### Usage
```typescript
import { healthChecker } from '../lib/health';

app.get('/api/health', async (req, res) => {
  const status = await healthChecker.getFullStatus();
  const code = status.status === 'healthy' ? 200 : 503;
  res.status(code).json(status);
});
```

---

## 9. Metrics & Monitoring (`src/lib/metrics.ts`)

### Metrics Collected
- Request count, error count, response times
- P95 and P99 latency
- Error rate, requests per second
- Per-endpoint metrics

### Usage
```typescript
import { metricsCollector } from '../lib/metrics';

app.use(metricsCollector.middleware());

// Get aggregates
app.get('/api/metrics', (req, res) => {
  const stats = metricsCollector.getAggregates();
  res.json(stats);
});

// Get per-path metrics
const byPath = metricsCollector.getMetricsByPath();
```

---

## 10. System Endpoints (`src/routes/system.ts`)

### Endpoints
| Endpoint | Purpose |
|----------|---------|
| `GET /api/health` | Full health status |
| `GET /api/live` | Kubernetes liveness probe |
| `GET /api/ready` | Kubernetes readiness probe |
| `GET /api/metrics` | Aggregated metrics |
| `GET /api/metrics/requests` | Recent requests (limit=100) |
| `GET /api/circuit-breakers` | Circuit breaker status |
| `POST /api/circuit-breakers/reset` | Reset all breakers |
| `GET /api/info` | Version and environment info |

---

## 11. Infrastructure Middleware (`src/middleware/infrastructure.ts`)

### Initialized Features
- Request ID generation (X-Request-ID header)
- Request logging (method, path, status, duration)
- Error handling with request context
- Rate limiting setup
- Metrics collection

### Setup
```typescript
import { setupInfrastructure } from '../middleware/infrastructure';

const app = express();
setupInfrastructure(app);
```

---

## Integration Checklist

- ✅ Validation integrated into all controllers
- ✅ Error handling in middleware
- ✅ Retry logic in external API services
- ✅ Circuit breakers for OpenAI, Drive, Evolution APIs
- ✅ Rate limiting on auth and API endpoints
- ✅ Audit logging on all business-critical actions
- ✅ Tenant isolation on all protected routes
- ✅ Health checks on startup and ongoing
- ✅ Metrics collection on all requests
- ✅ System endpoints for monitoring

---

## Environment Variables Required

```bash
# Core
NODE_ENV=production
PORT=3000
BASE_URL=https://api.evokz.in

# Secrets
JWT_SECRET=<strong-random-string>
ENCRYPTION_KEY=<64-char-hex-string>
WEBHOOK_SECRET=<strong-random-string>

# Database
DATABASE_URL=postgresql://user:pass@host:5432/db
DIRECT_URL=postgresql://user:pass@host:5432/db

# Redis
REDIS_URL=redis://localhost:6379

# External APIs
OPENAI_API_KEY=sk-...
GOOGLE_OAUTH_CLIENT_ID=...
GOOGLE_OAUTH_CLIENT_SECRET=...
EVOLUTION_API_URL=https://evolution.example.com
EVOLUTION_API_KEY=...

# Monitoring
APP_VERSION=2.1.0
```

---

## Production Deployment Checklist

- [ ] Set all environment variables
- [ ] Enable HTTPS
- [ ] Set up Redis (cluster or standalone with replication)
- [ ] Set up PostgreSQL backups
- [ ] Configure rate limit keys in Redis with appropriate TTLs
- [ ] Set up log aggregation (CloudWatch, Stackdriver, etc.)
- [ ] Set up monitoring/alerting for circuit breakers
- [ ] Set up health check probes for load balancer
- [ ] Enable request ID tracing in centralized logging
- [ ] Monitor heap usage and tune Node.js --max-old-space-size if needed
- [ ] Set up alerts for error rates > 5%
- [ ] Test recovery from circuit breaker trips

---

## Performance Targets

- P95 latency: < 500ms
- P99 latency: < 1s
- Error rate: < 0.1%
- Availability: > 99.5%

---

Generated: 2026-07-23  
Status: ✅ Complete — All infrastructure components implemented and integrated
