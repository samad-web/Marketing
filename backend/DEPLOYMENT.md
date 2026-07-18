# EVOKZ Deployment & Operations Guide

## Local Development Setup

```bash
# 1. Install dependencies
npm install

# 2. Start PostgreSQL & Redis with Docker
docker compose up -d postgres redis

# 3. Configure environment
cp .env.example .env
# Edit .env with your local values

# 4. Run database migrations
npx prisma migrate deploy

# 5. Seed initial data
npx prisma db seed

# 6. Start dev server
npm run dev

# 7. Verify health
curl http://localhost:3000/api/health | jq .
```

---

## Staging Deployment

```bash
# 1. Build
npm run build

# 2. Run migrations
npx prisma migrate deploy

# 3. Run tests
npm run test:integration

# 4. Start server
NODE_ENV=staging npm start

# 5. Smoke test
curl -s https://api-staging.evokz.in/api/health | jq .
```

---

## Production Deployment

### Prerequisites
- ✅ All Phase 1-4 fixes implemented
- ✅ Tests passing
- ✅ Production checklist reviewed
- ✅ Team sign-off

### Deployment Steps

```bash
# 1. Tag release
git tag -a v1.0.0 -m "Production release"
git push origin v1.0.0

# 2. Build Docker image
docker build -t evokz-api:1.0.0 .
docker push registry.evokz.in/evokz-api:1.0.0

# 3. Deploy to Render
# (via web console or CLI)
render deploy --service evokz-backend

# 4. Monitor deployment
# Watch logs for "API listening on..." message

# 5. Run health checks
curl -s https://api.evokz.in/api/health | jq .

# 6. Run smoke tests
npm run test:smoke
```

---

## Monitoring & Alerting

### Key Metrics to Monitor

**API Performance**
- Response time (p50, p95, p99)
- Request volume
- Error rate
- Cache hit rate

**Database**
- Connection pool usage
- Query response time
- Slow queries
- Connection errors

**Redis**
- Memory usage
- Key eviction rate
- Command latency
- Connection errors

**External APIs**
- Google Sheets: quota usage
- Google Drive: quota usage
- OpenAI: token usage, rate limits
- Evolution API: webhook delivery

### Alerting Rules

```
# Critical
- API response time > 5s → Page oncall
- Error rate > 5% → Page oncall
- Health check returns 503 → Page oncall
- Database unavailable → Page oncall
- Redis unavailable → Page oncall

# Warning
- API response time > 2s → Slack notification
- Error rate > 1% → Slack notification
- Database pool > 80% → Slack notification
- Queue depth > 500 → Slack notification
```

---

## Logging & Debugging

### View Logs

```bash
# Tail live logs
render logs evokz-backend --tail 100

# Search for errors
render logs evokz-backend --grep "ERROR" --tail 1000

# View stats
curl https://api.evokz.in/api/stats | jq .
```

### Debug Generation Issues

```bash
# Check if generation is stuck
curl https://api.evokz.in/api/stats | jq '.queue.generate'

# Restart generation queue
render exec evokz-backend npm run worker:restart

# Check generation progress via SSE
curl -H "Authorization: Bearer {token}" \
  "https://api.evokz.in/api/clients/{clientId}/generate/progress?token={token}"
```

### Check Redis Queue

```bash
# Connect to Redis
redis-cli -h localhost -p 6379

# View queue stats
LLEN bull:generate:waiting
LLEN bull:generate:active
LLEN bull:generate:completed

# Clear stuck jobs (use with caution)
DEL bull:generate:*
```

---

## Rollback Procedure

### If deployment fails before going live:

```bash
# Revert to previous version
render deploy --service evokz-backend --commit {previous-commit}

# Or rollback the database
npx prisma migrate resolve --rolled-back {migration-name}
```

### If deployment fails after going live:

```bash
# 1. Switch traffic to previous version
# (via load balancer or API gateway)

# 2. Investigate the issue
render logs evokz-backend --tail 1000

# 3. Fix the issue locally
git log --oneline | head -5

# 4. Create hotfix branch
git checkout -b hotfix/issue-name

# 5. Test thoroughly
npm run test:integration

# 6. Merge and redeploy
git push origin hotfix/issue-name
# Create PR, merge, redeploy
```

---

## Maintenance Tasks

### Daily
- Monitor API health and error rates
- Check database performance
- Review error logs for patterns

### Weekly
- Cache pruning audit (automatic, runs hourly)
- Database size check
- Redis memory usage review
- External API quota check

### Monthly
- Database maintenance (VACUUM, ANALYZE)
- Log rotation
- Performance review
- Security audit

---

## Scaling Guidelines

### When to scale horizontally:

1. **Load**: If CPU > 80% for > 5 minutes
2. **Queue**: If generation queue depth > 2000
3. **Database**: If connection pool > 80% consistently

### How to scale:

```bash
# Add a second backend instance
render create-instance evokz-backend-2

# Add a dedicated worker instance
render create-instance evokz-worker --service-type worker

# Increase database connection pool
DATABASE_POOL_SIZE=50 npm start
```

---

## Emergency Procedures

### API Down (No Response)

```
1. Check load balancer health: is API instance running?
2. Check logs: render logs evokz-backend --tail 50
3. Restart API: render restart evokz-backend
4. If still down, rollback to previous version
```

### High Error Rate (> 10%)

```
1. Check external APIs: are they responding?
2. Check database: curl /api/health to see status
3. Check logs for pattern: render logs evokz-backend --grep "ERROR"
4. If DB issue: scale up connections or restart
5. If API issue: restart or rollback
```

### Database Issues

```
1. Check connections: SELECT count(*) FROM pg_stat_activity;
2. Kill long-running queries if needed
3. Scale up connection pool
4. If still issues, fail over to read replica
5. If corrupted, restore from backup
```

### Redis Issues

```
1. Check memory: INFO memory
2. If full, increase memory or evict keys
3. Restart Redis: redis-cli shutdown
4. Check for memory leaks in queue jobs
5. If persistent, migrate to Elasticache
```

---

## Backup & Recovery

### Database Backups
- Automated daily backups via Supabase/RDS
- Retention: 30 days
- Recovery time: < 1 hour
- Test restore: weekly

### Cache Backups
- Redis snapshots: hourly
- Retention: 7 days
- Recovery: < 5 minutes

### Recovery Procedure
```bash
# Restore from backup point
restore-database --backup-id {backup-id} --timestamp {iso-timestamp}

# Verify restore
npm run test:integration

# Update DNS if using failover
update-dns --target restored-db
```

---

## Support & Escalation

**Tier 1 (Oncall)**
- Respond to page within 5 min
- Restart services
- Check health metrics
- Escalate if unknown

**Tier 2 (Backend Team Lead)**
- Database issues
- Complex debugging
- Code hotfixes
- Escalate if needed

**Tier 3 (Engineering Manager)**
- Architecture issues
- Major rollbacks
- Downtime post-mortems

---

## Contact & Resources

- Oncall: `@evokz-oncall` (Slack)
- Incident Channel: `#evokz-incidents`
- Status Page: `status.evokz.in`
- Runbook: `./PRODUCTION_CHECKLIST.md`
- API Docs: `https://api.evokz.in/docs`

---

**Last Updated:** 2026-07-15  
**Version:** 1.0.0  
**Status:** ✅ Ready for Production
