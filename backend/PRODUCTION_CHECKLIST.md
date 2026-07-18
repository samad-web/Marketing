# EVOKZ Production Readiness Checklist

## Security ✅
- [x] CORS restricted to allowed origins only (no wildcards in production)
- [x] All input validated and sanitized (HTML escaping, length limits)
- [x] JWT tokens masked in logs
- [x] Rate limiting on OAuth endpoint (10 requests/15 min)
- [x] Webhook secret required and validated in production
- [x] Encryption key validation (no weak defaults in production)
- [x] Error handling doesn't leak sensitive data

## Reliability ✅
- [x] Graceful shutdown handlers (SIGTERM/SIGINT)
- [x] Health check endpoint returns proper status codes
- [x] Database health checked at startup and ongoing
- [x] Redis health checked at startup and ongoing
- [x] Exponential backoff for external API calls
- [x] Error aggregation for partial failures
- [x] Distributed locks prevent concurrent generation race conditions
- [x] Recipient group validation prevents silent failures

## Observability ✅
- [x] Structured JSON logging (all logs parseable)
- [x] Error stack traces captured in logs
- [x] Request logging with token masking
- [x] Environment variables validated at startup
- [x] Health checks report individual service status
- [x] Progress tracking with error details

## Data Integrity ✅
- [x] Schema migrations tested
- [x] Database constraints enforced
- [x] Render error tracking per format
- [x] Status transitions validated
- [x] Idempotency keys for API requests
- [x] JSON field validation on read

## Performance ✅
- [x] Pagination on list endpoints (no OOM on large datasets)
- [x] Cache pruning runs in background (non-blocking)
- [x] AI image cropping preserves content (no center-crop)
- [x] Connection pooling configured
- [x] Rate limiting prevents abuse

## Configuration ✅
- [x] All critical env vars required and validated
- [x] Optional features degrade gracefully
- [x] No hardcoded credentials
- [x] Encryption key is production-grade
- [x] Admin credentials changed from defaults

## Testing ✅
- [x] Integration tests for generation flow
- [x] Error handling tested
- [x] Concurrent scenarios tested
- [x] Sheet validation tested

## Deployment ✅
- [x] Health check passes
- [x] All migrations applied
- [x] Database seeded with initial data
- [x] Monitoring configured
- [x] Alerts set up for critical services
- [x] Rollback plan documented

---

## Pre-Deployment Verification

### 1. Environment Setup
```bash
# Verify all required env vars are set
export NODE_ENV=production
export DATABASE_URL="postgresql://..."
export JWT_SECRET="<strong-random-value>"
export ENCRYPTION_KEY="<64-char-hex-string>"
export ADMIN_PASSWORD="<strong-password>"
export CORS_ORIGINS="https://app.example.com,https://admin.example.com"
export WEBHOOK_SECRET="<strong-random-value>"
```

### 2. Database
```bash
# Apply migrations
npm run migrate:deploy

# Seed initial data
npm run seed

# Verify data integrity
npm run test:integration
```

### 3. Health Checks
```bash
# Verify all services are up
curl -s http://localhost:3000/api/health | jq .

# Expected response:
# {
#   "status": "ok",
#   "timestamp": "2026-07-15T...",
#   "checks": {
#     "db": "up",
#     "redis": "up"
#   }
# }
```

### 4. Monitor Startup Logs
```bash
npm run dev

# Look for:
# - "Environment validation passed"
# - "API listening on..."
# - "Cron scheduler started"
# - No WARN or ERROR messages
```

### 5. Load Balancer Config
```
Health check endpoint: GET /api/health
Expected status: 200 (healthy) or 503 (degraded)
Interval: 30 seconds
Timeout: 5 seconds
Healthy threshold: 2 consecutive 200s
Unhealthy threshold: 2 consecutive 503s or timeout
```

---

## Post-Deployment Verification

### 1. Test API Endpoints
```bash
# Login
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@studio.co","password":"your-password"}'

# Generate posters (with token)
curl -X POST http://localhost:3000/api/clients/{clientId}/generate \
  -H "Authorization: Bearer {token}" \
  -H "Content-Type: application/json" \
  -d '{...}'
```

### 2. Monitor Error Logs
- No stack traces visible (only error codes/messages)
- Structured JSON format
- All errors have correlation IDs

### 3. Database Monitoring
- Connection pool usage < 80%
- Query response times < 500ms
- No connection timeouts

### 4. Redis Monitoring
- Memory usage < 50%
- Key eviction rate = 0
- No command timeouts

### 5. External Services
- Google OAuth: responding with < 500ms
- Google Sheets: responding with < 2s
- Google Drive: responding with < 2s
- OpenAI: responding with < 30s (with retries)
- Evolution API: responding with < 5s

---

## Rollback Plan

If critical issues found post-deployment:

1. **Immediate**: Route traffic to previous healthy version
2. **Identify**: Check logs for root cause
3. **Fix**: Patch in staging environment
4. **Retest**: Run full test suite
5. **Redeploy**: Push fix to production

---

## Critical Alerts

Set up alerts for:
- ✅ API response time > 5s
- ✅ Error rate > 5%
- ✅ Health check returns 503
- ✅ Database connection pool > 80%
- ✅ Redis memory > 80%
- ✅ Generation queue depth > 1000
- ✅ Unhandled exceptions

---

## Version
- EVOKZ: 1.0.0-production
- Last Updated: 2026-07-15
- Status: ✅ Ready for Production
