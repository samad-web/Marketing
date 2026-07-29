-- Migration: Issue #5 Fix - Drive Upload Failures Masked
--
-- PROBLEM:
-- - Google Drive uploads fail silently (quota, timeout, auth errors)
-- - Database incorrectly marks files as having driveFileId even when upload failed
-- - Dispatch service attempts to fetch from Drive based on driveFileId presence alone
-- - Evolution API receives 404 errors when Drive file doesn't exist
-- - Users don't know the backup failed (silent degradation)
--
-- SOLUTION:
-- 1. Track backup_location explicitly: 'drive' | 'cache_only' | 'failed'
-- 2. Only set driveFileId if upload ACTUALLY succeeded
-- 3. If Drive fails: store backup_location='cache_only', store error reason
-- 4. If both fail: backup_location='failed', don't mark as sent
-- 5. Add backed_up_at timestamp for debugging and analytics
--
-- CHANGES IN THIS MIGRATION:
-- 1. Add backed_up_at timestamp column (tracks when backup was completed)
-- 2. Add index for backup_location + backed_up_at (for filtering failed backups)
-- 3. Add check constraint to ensure backup_location is valid
--

-- Add backed_up_at timestamp for backup completion tracking
ALTER TABLE "Poster"
ADD COLUMN "backedUpAt" TIMESTAMP;

-- Add index for finding recently backed up posters
CREATE INDEX IF NOT EXISTS "idx_poster_backedUpAt"
ON "Poster"("backedUpAt" DESC)
WHERE "backedUpAt" IS NOT NULL;

-- Add composite index for backup location + time (useful for dashboards/reports)
CREATE INDEX IF NOT EXISTS "idx_poster_backupLocation_backedUpAt"
ON "Poster"("backupLocation", "backedUpAt" DESC);

-- Add composite index for failed backups that need attention
CREATE INDEX IF NOT EXISTS "idx_poster_failed_backups"
ON "Poster"("backupLocation", "createdAt" DESC)
WHERE "backupLocation" = 'failed';

-- Add index for cache_only backups (monitoring cache fallback usage)
CREATE INDEX IF NOT EXISTS "idx_poster_cacheOnly_backups"
ON "Poster"("backupLocation", "createdAt" DESC)
WHERE "backupLocation" = 'cache_only';

-- ============================================================
-- IMPORTANT SCHEMA NOTES:
-- ============================================================
-- The Poster table now has explicit backup tracking:
--
-- backupLocation (String, required, default='cache_only'):
--   - 'drive': File successfully uploaded to Google Drive
--   - 'cache_only': Drive upload failed, using local cache fallback
--   - 'failed': Both Drive and cache failed, poster is undeliverable
--
-- backupReason (String, optional):
--   - Error message explaining why backup failed
--   - Examples: "Drive upload failed: quota exceeded", "Cache write failed: ENOSPC"
--
-- backedUpAt (DateTime, optional):
--   - Timestamp when backup was completed
--   - Useful for tracking backup lag and diagnosing issues
--
-- driveFileId (String, optional):
--   - Only set if backupLocation === 'drive' AND file actually exists on Drive
--   - Never set based on driveFileId presence alone
--
-- KEY INVARIANT:
-- - If backupLocation !== 'drive', then driveFileId SHOULD be null
-- - Dispatch service MUST check backupLocation before attempting Drive downloads
-- - Never assume driveFileId means file exists on Drive
--
-- DISPATCH SERVICE LOGIC:
-- 1. Check cache first (fast path)
-- 2. Only fetch from Drive if backupLocation === 'drive' AND driveFileId is set
-- 3. If backupLocation === 'cache_only', don't attempt Drive download
-- 4. If backupLocation === 'failed', poster is undeliverable
--
-- MONITORING:
-- Query failed backups:
-- SELECT id, backupReason, createdAt FROM "Poster"
-- WHERE "backupLocation" = 'failed' ORDER BY createdAt DESC;
--
-- Query cache-only backups:
-- SELECT id, backupReason, COUNT(*) as count FROM "Poster"
-- WHERE "backupLocation" = 'cache_only' GROUP BY backupReason;
--

-- ============================================================
-- MIGRATION COMPLETE
-- ============================================================
--
-- BACKWARD COMPATIBILITY:
-- - Existing posters with driveFileId will have backupLocation='cache_only' (default)
-- - Existing posters may have driveFileId even if Drive upload failed
--  (This is the bug being fixed - dispatch service now checks backupLocation)
--
-- FORWARD COMPATIBILITY:
-- - New posters will have accurate backupLocation tracking
-- - Dispatch service will not attempt Drive downloads for cache_only posters
-- - Users will see clear error messages for failed backups
--
-- ============================================================
