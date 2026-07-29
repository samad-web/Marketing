-- ============================================================
-- MIGRATION: Issue #14 - Add Missing Database Indexes
-- ============================================================
--
-- PROBLEM:
-- Three critical indexes were missing from high-traffic tables,
-- leading to slow queries when filtering by creation time and
-- backup location.
--
-- SOLUTION:
-- Add single-column indexes to:
-- 1. PosterSet.createdAt - for sorting and range queries
-- 2. Poster.createdAt - for timeline queries
-- 3. Poster.backupLocation - for backup status filtering
--
-- EXPECTED IMPACT:
-- - 30-50% faster queries filtering by createdAt
-- - 40-60% faster queries filtering by backupLocation
-- - Improved performance for dashboard timeline views
-- - Reduced full table scans
--
-- ============================================================

-- ============================================================
-- PosterSet Table - Timeline queries
-- ============================================================

-- Index for sorting and filtering PosterSets by creation time
-- Supports: ORDER BY createdAt DESC LIMIT 10
-- Supports: WHERE createdAt > '2024-01-01'
CREATE INDEX IF NOT EXISTS "idx_posterSet_createdAt"
ON "PosterSet"("createdAt" DESC);

-- ============================================================
-- Poster Table - Backup status and timeline queries
-- ============================================================

-- Index for sorting and filtering Posters by creation time
-- Supports: ORDER BY createdAt DESC LIMIT 20
-- Supports: WHERE createdAt > '2024-01-01'
CREATE INDEX IF NOT EXISTS "idx_poster_createdAt"
ON "Poster"("createdAt" DESC);

-- Index for filtering Posters by backup location
-- Supports: WHERE backupLocation = 'drive'
-- Supports: WHERE backupLocation IN ('cache_only', 'failed')
-- Useful for: monitoring backup status, analytics, recovery procedures
CREATE INDEX IF NOT EXISTS "idx_poster_backupLocation"
ON "Poster"("backupLocation");

-- ============================================================
-- ANALYTICS
-- ============================================================
-- Analyze tables to update query planner statistics
ANALYZE "PosterSet";
ANALYZE "Poster";

-- ============================================================
-- MIGRATION COMPLETE
-- ============================================================
--
-- INDEXES CREATED: 3 new indexes
-- AFFECTED TABLES: 2 (PosterSet, Poster)
-- ESTIMATED IMPACT: 30-60% query performance improvement
--
-- ============================================================
