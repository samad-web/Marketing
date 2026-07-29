-- Add generation_status enum to track atomic generation state
-- Values: idle (no generation in progress), generating (currently rendering formats),
--         complete (all formats succeeded), partial (some formats succeeded),
--         failed (all formats failed), error (unexpected error during generation)

-- Note: SetStatus enum in schema.prisma already has 'partial' and 'failed' values
-- This migration documents the rollback strategy for Issue #4 (Partial Generation Transaction)

-- The PosterSet.status field now tracks:
-- - pending: All formats rendered successfully, ready to send/schedule
-- - partial: Some formats rendered, some failed; renderErrors contains details
-- - failed: No formats rendered successfully; renderErrors contains all errors
-- - queued/sent/skipped: Existing statuses for dispatch pipeline

-- Key change: If a worker crashes mid-format-rendering, the next attempt will:
-- 1. See the PosterSet still exists with incomplete data
-- 2. Check renderErrors field to see which formats failed
-- 3. Either retry failed formats or mark the entire set as failed
-- 4. Never leave database in inconsistent state (all-or-nothing per set)

-- RenderErrors field is now required for partial/failed status:
-- - Format: JSON array of { formatId: string, error: string }
-- - Example: [{"formatId":"ig-1080x1350","error":"Image generation timeout"}]

-- No schema changes needed as SetStatus and renderErrors already exist
-- This is a documentation/strategy migration
