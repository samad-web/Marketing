-- ============================================================
-- Database Index Monitoring & Maintenance Script
-- ============================================================
--
-- Purpose: Monitor index health, cache hit ratios, and identify optimization opportunities
--
-- Usage: psql -U postgres -h localhost -d evokz_db -f monitor-indexes.sql
--
-- ============================================================

-- ============================================================
-- 1. INDEX USAGE STATISTICS
-- ============================================================

SELECT
  '=== INDEX USAGE STATISTICS ===' as title;

SELECT
  schemaname,
  tablename,
  indexname,
  idx_scan as scans,
  idx_tup_read as tuples_read,
  idx_tup_fetch as tuples_fetched,
  pg_size_pretty(pg_relation_size(indexrelname::regclass)) as size,
  CASE
    WHEN idx_scan = 0 THEN 'NOT USED ⚠'
    WHEN idx_scan < 10 THEN 'RARELY USED ⚠'
    ELSE 'ACTIVE ✓'
  END as status
FROM pg_stat_user_indexes
WHERE schemaname = 'public' AND indexname LIKE 'idx_%'
ORDER BY idx_scan DESC;

-- ============================================================
-- 2. CACHE HIT RATIO (Should be >99%)
-- ============================================================

SELECT
  '=== CACHE HIT RATIO ===' as title;

SELECT
  schemaname,
  tablename,
  indexname,
  idx_blks_hit,
  idx_blks_read,
  ROUND(100.0 * idx_blks_hit / NULLIF(idx_blks_hit + idx_blks_read, 0), 2) as cache_hit_ratio,
  CASE
    WHEN ROUND(100.0 * idx_blks_hit / NULLIF(idx_blks_hit + idx_blks_read, 0), 2) >= 99 THEN 'EXCELLENT ✓'
    WHEN ROUND(100.0 * idx_blks_hit / NULLIF(idx_blks_hit + idx_blks_read, 0), 2) >= 95 THEN 'GOOD ✓'
    WHEN ROUND(100.0 * idx_blks_hit / NULLIF(idx_blks_hit + idx_blks_read, 0), 2) >= 90 THEN 'ACCEPTABLE'
    ELSE 'POOR ⚠'
  END as status
FROM pg_statio_user_indexes
WHERE schemaname = 'public' AND (idx_blks_hit + idx_blks_read) > 0
ORDER BY cache_hit_ratio DESC;

-- ============================================================
-- 3. INDEX SIZE ANALYSIS
-- ============================================================

SELECT
  '=== INDEX SIZE ANALYSIS ===' as title;

SELECT
  schemaname,
  tablename,
  indexname,
  pg_size_pretty(pg_relation_size(indexrelname::regclass)) as index_size,
  pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as table_with_indexes,
  ROUND(
    100.0 * pg_relation_size(indexrelname::regclass) /
    NULLIF(pg_total_relation_size(schemaname||'.'||tablename), 0),
    2
  ) as index_overhead_percent
FROM pg_indexes
JOIN pg_class ON pg_class.relname = indexname
WHERE schemaname = 'public' AND indexname LIKE 'idx_%'
ORDER BY pg_relation_size(indexrelname::regclass) DESC;

-- ============================================================
-- 4. TABLE-SPECIFIC INDEX COVERAGE
-- ============================================================

SELECT
  '=== TABLE-SPECIFIC INDEX COVERAGE ===' as title;

SELECT
  t.tablename,
  COUNT(*) as index_count,
  pg_size_pretty(SUM(pg_relation_size(i.indexrelname::regclass))) as total_index_size,
  pg_size_pretty(pg_total_relation_size('public.'||t.tablename)) as table_total_size,
  ROUND(
    100.0 * SUM(pg_relation_size(i.indexrelname::regclass)) /
    NULLIF(pg_total_relation_size('public.'||t.tablename), 0),
    2
  ) as overhead_percent
FROM pg_indexes t
JOIN pg_class i ON i.relname = t.indexname
WHERE t.schemaname = 'public' AND t.indexname LIKE 'idx_%'
GROUP BY t.tablename
ORDER BY SUM(pg_relation_size(i.indexrelname::regclass)) DESC;

-- ============================================================
-- 5. UNUSED INDEXES (Candidates for Removal)
-- ============================================================

SELECT
  '=== UNUSED INDEXES (Monitor for 2 weeks before removal) ===' as title;

SELECT
  schemaname,
  tablename,
  indexname,
  pg_size_pretty(pg_relation_size(indexrelname::regclass)) as size
FROM pg_stat_user_indexes
WHERE schemaname = 'public'
  AND indexname LIKE 'idx_%'
  AND idx_scan = 0
ORDER BY pg_relation_size(indexrelname::regclass) DESC;

-- ============================================================
-- 6. MISSING INDEXES (Queries without index support)
-- ============================================================

SELECT
  '=== SLOW SEQUENTIAL SCANS (May need new indexes) ===' as title;

SELECT
  schemaname,
  tablename,
  seq_scan,
  seq_tup_read,
  ROUND(100.0 * seq_scan / NULLIF(seq_scan + idx_scan, 0), 2) as seq_scan_percent,
  pg_size_pretty(pg_total_relation_size('public.'||tablename)) as table_size,
  CASE
    WHEN ROUND(100.0 * seq_scan / NULLIF(seq_scan + idx_scan, 0), 2) > 50 THEN 'INVESTIGATE ⚠'
    ELSE 'OK'
  END as recommendation
FROM pg_stat_user_tables
WHERE schemaname = 'public'
  AND tablename IN ('Poster', 'PosterSet', 'SendLog', 'AiUsage', 'Approval', 'AssetSchedule', 'BulkGenerationJob', 'GenerationSession', 'AIGenerationHistory', 'AuditEvent', 'IdempotencyKey')
ORDER BY ROUND(100.0 * seq_scan / NULLIF(seq_scan + idx_scan, 0), 2) DESC;

-- ============================================================
-- 7. INDEX FRAGMENTATION (Bloat Analysis)
-- ============================================================

SELECT
  '=== INDEX FRAGMENTATION (High bloat = Reindex needed) ===' as title;

SELECT
  current_database(),
  schemaname,
  tablename,
  indexname,
  ROUND(100 * (CASE WHEN otta > 0 THEN sml.relpages - otta ELSE 0 END) / sml.relpages, 2) as ratio,
  CASE
    WHEN ROUND(100 * (CASE WHEN otta > 0 THEN sml.relpages - otta ELSE 0 END) / sml.relpages, 2) > 30 THEN 'REINDEX NEEDED ⚠'
    WHEN ROUND(100 * (CASE WHEN otta > 0 THEN sml.relpages - otta ELSE 0 END) / sml.relpages, 2) > 10 THEN 'MINOR BLOAT'
    ELSE 'HEALTHY ✓'
  END as status
FROM (
  SELECT
    schemaname,
    tablename,
    indexname,
    relpages,
    CEIL((cc::float)/(bs - page_hdr::float)) as otta
  FROM (
    SELECT
      schemaname,
      tablename,
      indexname,
      (SELECT current_setting('block_size')::numeric) as bs,
      CASE WHEN SUBSTRING(v,12,3) = '8.0' THEN 23 ELSE 27 END as page_hdr,
      (SELECT count(*) FROM pg_class WHERE relname = indexrelname AND relkind='i') as cc,
      pg_relation_size(indexrelname::regclass) / (SELECT current_setting('block_size')::numeric) as relpages
    FROM pg_indexes
    WHERE schemaname = 'public' AND indexname LIKE 'idx_%'
  ) AS sml_calc,
  (SELECT version()) v
) sml
ORDER BY ratio DESC;

-- ============================================================
-- 8. QUERY PERFORMANCE (Sample Queries to Monitor)
-- ============================================================

SELECT
  '=== RECOMMENDED MONITORING QUERIES ===' as title;

SELECT '
-- Monitor index effectiveness for Poster status queries
EXPLAIN ANALYZE
SELECT * FROM "Poster"
WHERE status = ''pending''
LIMIT 100;

-- Monitor composite index for PosterSet
EXPLAIN ANALYZE
SELECT * FROM "PosterSet"
WHERE "clientId" = ''test-client-123''
  AND status = ''pending''
ORDER BY "createdAt" DESC
LIMIT 50;

-- Monitor cache effectiveness
SELECT
  schemaname, tablename, indexname,
  ROUND(100.0 * idx_blks_hit / (idx_blks_hit + idx_blks_read), 2) as cache_hit_ratio
FROM pg_statio_user_indexes
WHERE schemaname = ''public''
ORDER BY cache_hit_ratio ASC;

-- Monitor index sizes
SELECT
  tablename, indexname,
  pg_size_pretty(pg_relation_size(indexrelname::regclass)) as size
FROM pg_indexes
WHERE schemaname = ''public'' AND indexname LIKE ''idx_%''
ORDER BY pg_relation_size(indexrelname::regclass) DESC;
' as monitoring_queries;

-- ============================================================
-- 9. MAINTENANCE RECOMMENDATIONS
-- ============================================================

SELECT
  '=== MAINTENANCE RECOMMENDATIONS ===' as title;

WITH index_health AS (
  SELECT
    schemaname,
    tablename,
    indexname,
    idx_scan,
    ROUND(100.0 * idx_blks_hit / NULLIF(idx_blks_hit + idx_blks_read, 0), 2) as cache_hit_ratio,
    pg_relation_size(indexrelname::regclass) as size
  FROM pg_stat_user_indexes
  JOIN pg_statio_user_indexes USING (schemaname, indexrelname)
  WHERE schemaname = 'public' AND indexname LIKE 'idx_%'
)
SELECT
  'ANALYZE tables' as action,
  'Weekly' as frequency,
  'Updates query planner statistics for optimal query plans' as reason,
  'SELECT ANALYZE;' as command
UNION ALL
SELECT
  'Monitor cache hit ratio',
  'Daily',
  'Should be >99% for all active indexes',
  'See section 2 above'
UNION ALL
SELECT
  'Check for unused indexes',
  'Bi-weekly',
  'Drop indexes with idx_scan = 0 after 2 weeks',
  'See section 5 above'
UNION ALL
SELECT
  'Reindex fragmented indexes',
  'Monthly',
  'Defragment indexes with >30% bloat',
  'REINDEX INDEX index_name;'
UNION ALL
SELECT
  'Vacuum tables',
  'Weekly',
  'Reclaim space from deleted rows',
  'VACUUM ANALYZE;'
UNION ALL
SELECT
  'Monitor table size',
  'Monthly',
  'Alert if table size grows unexpectedly',
  'See section 3 above'
UNION ALL
SELECT
  'Review slow queries',
  'Weekly',
  'Identify missing indexes or query optimization opportunities',
  'EXPLAIN ANALYZE [query]'
ORDER BY 1;

-- ============================================================
-- 10. SUMMARY REPORT
-- ============================================================

SELECT
  '=== SUMMARY REPORT ===' as title;

SELECT
  (SELECT COUNT(*) FROM pg_indexes WHERE schemaname = 'public' AND indexname LIKE 'idx_%') as total_optimization_indexes,
  (SELECT COUNT(*) FROM pg_stat_user_indexes WHERE schemaname = 'public' AND indexname LIKE 'idx_%' AND idx_scan > 0) as active_indexes,
  (SELECT COUNT(*) FROM pg_stat_user_indexes WHERE schemaname = 'public' AND indexname LIKE 'idx_%' AND idx_scan = 0) as unused_indexes,
  ROUND(
    100.0 * (SELECT COUNT(*) FROM pg_stat_user_indexes WHERE schemaname = 'public' AND indexname LIKE 'idx_%' AND idx_scan > 0) /
    NULLIF((SELECT COUNT(*) FROM pg_indexes WHERE schemaname = 'public' AND indexname LIKE 'idx_%'), 0),
    2
  ) as active_percent,
  pg_size_pretty(
    (SELECT SUM(pg_relation_size(indexrelname::regclass)) FROM pg_indexes WHERE schemaname = 'public' AND indexname LIKE 'idx_%')
  ) as total_index_size;

-- ============================================================
-- END OF MONITORING SCRIPT
-- ============================================================

-- Run this script:
-- - Weekly to monitor index health
-- - After deploying schema changes
-- - When investigating performance issues
-- - Before and after migrations for comparison

-- Export results:
-- psql ... -f monitor-indexes.sql -o index-report.txt
