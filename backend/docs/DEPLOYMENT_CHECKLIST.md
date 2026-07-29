# Database Indexing Deployment Checklist

**Project:** EVOKZ Platform - Query Performance Optimization  
**Indexes:** 28 across 11 tables  
**Expected Impact:** 50-70% query performance improvement  
**Date:** 2026-07-29

---

## Pre-Deployment Tasks (Dev Environment)

### Code Review
- [ ] Read `docs/DATABASE_OPTIMIZATION_DELIVERY.md` (overview)
- [ ] Review `docs/INDEX_STRATEGY.md` (detailed strategy)
- [ ] Examine `prisma/migrations/20260729_add_query_optimization_indexes/migration.sql` (SQL)
- [ ] Review `docs/DATABASE_INDEXING_IMPLEMENTATION.md` (implementation steps)
- [ ] Check `docs/INDEX_QUICK_REFERENCE.md` (quick reference)

### Migration Verification
- [ ] Verify migration file exists: `prisma/migrations/20260729_add_query_optimization_indexes/migration.sql`
- [ ] Confirm migration syntax is valid SQL
- [ ] Check all 28 indexes are defined
- [ ] Verify no syntax errors in migration

### Test Setup
- [ ] Tests file exists: `tests/integration/query-optimization.test.ts`
- [ ] Verify 50+ test cases present
- [ ] Check test coverage for all 11 tables
- [ ] Review test performance thresholds

### Monitoring Setup
- [ ] Monitoring script exists: `scripts/monitor-indexes.sql`
- [ ] Verify SQL syntax
- [ ] Test script on development database
- [ ] Confirm all 10 query sections work

---

## Staging Environment Deployment

### Pre-Deployment
- [ ] Create staging database backup
  ```bash
  pg_dump -U postgres -h staging-db -d evokz_staging -F c > staging_backup_$(date +%Y%m%d).dump
  ```
- [ ] Verify staging environment is healthy
- [ ] Check disk space (at least 500MB free)
- [ ] Confirm database connectivity
- [ ] Verify no production data conflicts

### Deployment
- [ ] Set staging environment variables
  ```bash
  export DATABASE_URL="postgresql://user:pass@staging-db:5432/evokz_staging"
  export DIRECT_URL="postgresql://user:pass@staging-db:5432/evokz_staging"
  ```
- [ ] Deploy migration
  ```bash
  npx prisma migrate deploy
  ```
- [ ] Wait for migration to complete
- [ ] Check for any errors in output

### Verification
- [ ] Verify all 28 indexes created
  ```sql
  SELECT COUNT(*) FROM pg_indexes 
  WHERE schemaname = 'public' AND indexname LIKE 'idx_%';
  ```
  Expected: 28
  
- [ ] Check for migration errors
  ```bash
  npx prisma migrate status
  ```
  Expected: All migrations applied
  
- [ ] Verify table integrity
  ```sql
  SELECT * FROM pg_tables WHERE schemaname = 'public';
  ```

### Testing
- [ ] Run query optimization tests
  ```bash
  npm run test -- tests/integration/query-optimization.test.ts
  ```
  Expected: All tests pass
  
- [ ] Verify no test failures
- [ ] Check performance benchmarks
- [ ] Confirm all index types working

### Monitoring (24 hours)
- [ ] Monitor query response times
  - Check application logs for query duration
  - Expected: <100ms for indexed queries
  
- [ ] Monitor cache hit ratios
  ```bash
  psql -U postgres -h staging-db -d evokz_staging -f scripts/monitor-indexes.sql
  ```
  Expected: >95% cache hit ratio
  
- [ ] Monitor CPU and memory usage
  - Database CPU should be stable or lower
  - Memory usage should be stable
  
- [ ] Monitor error rates
  - Check for any new errors
  - Verify application stability
  
- [ ] Monitor index usage
  - Run monitoring script: `psql ... -f scripts/monitor-indexes.sql`
  - Check idx_scan for all indexes (should be >0 for active queries)

### Issue Resolution (if any)
- [ ] If tests fail: Review test output for specific failures
- [ ] If cache low: Check query patterns, may need index tuning
- [ ] If slow queries: Run EXPLAIN ANALYZE on problematic queries
- [ ] If errors: Check application logs and PostgreSQL logs

---

## Production Environment Deployment

### Backup & Safety
- [ ] Schedule deployment during low-traffic window
- [ ] Create production database backup
  ```bash
  pg_dump -U postgres -h prod-db -d evokz_prod -F c > prod_backup_$(date +%Y%m%d_%H%M%S).dump
  ```
- [ ] Verify backup completion
- [ ] Store backup in safe location
- [ ] Test backup restoration (optional but recommended)

### Pre-Deployment Checks
- [ ] Production database is healthy
  ```sql
  SELECT * FROM pg_stat_database WHERE datname = 'evokz_prod';
  ```
- [ ] Disk space available (at least 500MB)
- [ ] No active long-running queries
- [ ] No maintenance windows in progress
- [ ] Application is prepared for deployment

### Deployment
- [ ] Set production environment variables
  ```bash
  export DATABASE_URL="postgresql://user:pass@prod-db:5432/evokz_prod"
  export DIRECT_URL="postgresql://user:pass@prod-db:5432/evokz_prod"
  ```
- [ ] Announce deployment to team
- [ ] Deploy migration
  ```bash
  npx prisma migrate deploy
  ```
- [ ] Wait for migration to complete
- [ ] Monitor deployment for errors

### Immediate Verification (First 5 minutes)
- [ ] Verify all 28 indexes created
  ```sql
  SELECT COUNT(*) FROM pg_indexes 
  WHERE schemaname = 'public' AND indexname LIKE 'idx_%';
  ```
  Expected: 28
  
- [ ] Check for migration errors
  ```bash
  npx prisma migrate status
  ```
  
- [ ] Verify application is running
- [ ] Check application error logs for issues
- [ ] Test basic application functionality

### Performance Monitoring (First 24 Hours)

**Every 30 minutes:**
- [ ] Check application error rate
- [ ] Monitor database connection pool
- [ ] Review query response times
- [ ] Check database CPU usage

**Hourly:**
- [ ] Run monitoring script
  ```bash
  psql -U postgres -h prod-db -d evokz_prod -f scripts/monitor-indexes.sql > monitoring_$(date +%H%M).txt
  ```
- [ ] Review cache hit ratios
- [ ] Check for any index issues
- [ ] Verify index usage

**Every 6 hours:**
- [ ] Full system health check
- [ ] Performance metrics analysis
- [ ] Error log review
- [ ] Team status update

**Daily (First week):**
- [ ] Morning: Review overnight metrics
- [ ] Afternoon: Run full monitoring script
- [ ] Evening: Compare with baseline metrics
- [ ] End of day: Document findings

### Issue Escalation Procedure (if issues found)

**Minor Issues (non-critical):**
1. Document issue
2. Run `EXPLAIN ANALYZE` on problematic queries
3. Review index statistics
4. Update statistics if needed: `ANALYZE;`
5. Re-test query

**Major Issues (critical path broken):**
1. Alert team immediately
2. Enable detailed logging
3. Run rollback procedure (see below)
4. Investigate root cause
5. Plan corrective action

---

## Rollback Procedure (If Needed)

### Decision Criteria
Rollback if:
- [ ] Application errors increased >50%
- [ ] Query response times worse than baseline
- [ ] Database stability issues
- [ ] Unexpected data corruption
- [ ] Critical path broken

### Rollback Steps
1. Notify team of rollback plan
2. Stop deployment of new queries
3. Create backup of current state (with indexes)
4. Run rollback migration
   ```bash
   npx prisma migrate resolve --rolled-back 20260729_add_query_optimization_indexes
   ```
5. Drop indexes (if migration doesn't include down migration)
   ```sql
   DROP INDEX IF EXISTS idx_poster_status;
   DROP INDEX IF EXISTS idx_poster_backupLocation;
   -- ... (continue for all 28 indexes)
   ```
6. Restore statistics
   ```sql
   ANALYZE;
   ```
7. Verify application stability
8. Document rollback reason
9. Plan remediation

---

## Post-Deployment Monitoring (Ongoing)

### Daily (First 2 weeks)
- [ ] Review application performance metrics
- [ ] Check database query logs
- [ ] Monitor cache hit ratios
- [ ] Verify no performance regressions

### Weekly (Months 1-3)
- [ ] Run monitoring script
  ```bash
  psql -U postgres -h prod-db -d evokz_prod -f scripts/monitor-indexes.sql > weekly_report_$(date +%Y%m%d).txt
  ```
- [ ] Analyze index usage statistics
- [ ] Check cache hit ratio (target >95%)
- [ ] Identify any performance anomalies
- [ ] Review unused indexes

### Weekly (After 2 weeks)
- [ ] Remove unused indexes if any found
  ```sql
  -- Check for unused
  SELECT indexname FROM pg_stat_user_indexes 
  WHERE schemaname = 'public' AND indexname LIKE 'idx_%' AND idx_scan = 0;
  
  -- Drop if confirmed unused
  DROP INDEX IF EXISTS index_name;
  ```
- [ ] Continue monitoring

### Monthly (Ongoing)
- [ ] Full index health check
- [ ] Fragmentation analysis
- [ ] Update statistics
  ```bash
  ANALYZE;
  ```
- [ ] Performance trend analysis
- [ ] Capacity planning

---

## Success Criteria Verification

### Performance Metrics
- [ ] Query response time <100ms for indexed operations
  ```bash
  # Check application APM metrics
  # Dashboard queries should complete in <500ms
  ```
- [ ] Full table scans <5% of all queries
  ```sql
  SELECT schemaname, tablename, seq_scan, idx_scan,
    ROUND(100.0 * seq_scan / (seq_scan + idx_scan), 2) as seq_scan_pct
  FROM pg_stat_user_tables
  WHERE schemaname = 'public';
  ```
- [ ] Dashboard load time <500ms (down from 8s)

### Database Metrics
- [ ] Cache hit ratio >95%
  ```sql
  SELECT AVG(cache_hit_ratio) as avg_hit_ratio FROM (
    SELECT ROUND(100.0 * idx_blks_hit / (idx_blks_hit + idx_blks_read), 2)
    FROM pg_statio_user_indexes
    WHERE schemaname = 'public'
  ) t;
  ```
- [ ] CPU usage decreased 30-40%
- [ ] Disk I/O decreased 50%

### Index Health
- [ ] All 28 indexes created and active
- [ ] No index fragmentation >10%
- [ ] Index usage statistics available
- [ ] No index bloat issues

### Application Health
- [ ] Error rate unchanged (or decreased)
- [ ] No new errors related to queries
- [ ] Write performance acceptable (5-10% overhead acceptable)
- [ ] User experience improved

---

## Documentation to Archive

After successful deployment:
- [ ] Save production deployment report
- [ ] Archive monitoring script results
- [ ] Document any issues encountered
- [ ] Record performance improvements
- [ ] Update runbooks with index info
- [ ] Update oncall documentation

---

## Team Responsibilities

### Deployment Lead
- [ ] Coordinates deployment timing
- [ ] Monitors deployment progress
- [ ] Handles escalations
- [ ] Signs off on success

### Database Administrator
- [ ] Prepares backups
- [ ] Monitors database health
- [ ] Runs monitoring scripts
- [ ] Handles rollback if needed

### Application Team
- [ ] Monitors application logs
- [ ] Tests application functionality
- [ ] Monitors user experience
- [ ] Reports any issues

### QA/Testing
- [ ] Verifies index creation
- [ ] Runs test suite
- [ ] Performs smoke tests
- [ ] Validates performance

---

## Communication Plan

### Pre-Deployment (1 week before)
- [ ] Announce deployment date and window
- [ ] Share deployment plan with team
- [ ] Set expectations for monitoring

### During Deployment (deployment window)
- [ ] Send start notification
- [ ] Provide live status updates
- [ ] Alert team to any issues
- [ ] Send completion notification

### Post-Deployment (24-48 hours)
- [ ] Share initial results
- [ ] Document any issues found
- [ ] Confirm success criteria met
- [ ] Send final report

---

## Risk Mitigation Summary

| Risk | Severity | Mitigation |
|------|----------|-----------|
| Migration failure | High | Database backup, rollback plan |
| Performance regression | Medium | Monitoring, EXPLAIN ANALYZE |
| Index bloat | Low | Regular maintenance, monitoring |
| Disk space | Medium | Pre-deployment check, sizing |
| Query timeout | Low | Test suite, performance thresholds |

---

## Quick Command Reference

### Deployment
```bash
npx prisma migrate deploy
```

### Verification
```sql
-- Verify index count
SELECT COUNT(*) FROM pg_indexes WHERE schemaname = 'public' AND indexname LIKE 'idx_%';

-- Check migration status
npx prisma migrate status
```

### Monitoring
```bash
psql -U postgres -h db-host -d evokz_prod -f scripts/monitor-indexes.sql
```

### Rollback
```bash
npx prisma migrate resolve --rolled-back 20260729_add_query_optimization_indexes
```

---

## Sign-Off

**Deployment Date:** _______________  
**Deployment Time:** _______________  
**Deployed By:** _______________  
**Approved By:** _______________  
**Result:** _______________  
**Issues:** _______________  

---

## Appendix: Key Files

| File | Purpose | Location |
|------|---------|----------|
| Migration SQL | 28 indexes | `prisma/migrations/20260729_add_query_optimization_indexes/migration.sql` |
| Strategy | Complete guide | `docs/INDEX_STRATEGY.md` |
| Implementation | Step-by-step | `docs/DATABASE_INDEXING_IMPLEMENTATION.md` |
| Quick Reference | Lookup | `docs/INDEX_QUICK_REFERENCE.md` |
| Tests | Validation | `tests/integration/query-optimization.test.ts` |
| Monitoring | Health check | `scripts/monitor-indexes.sql` |
| Delivery | Overview | `docs/DATABASE_OPTIMIZATION_DELIVERY.md` |

---

**Database Optimization - Ready for Production Deployment**
