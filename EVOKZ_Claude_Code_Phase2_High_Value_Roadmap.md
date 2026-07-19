# EVOKZ Production Implementation Roadmap - Phase 2 (High Value)

## Instructions for Claude Code

Follow these rules strictly:

1.  Read this document from top to bottom.
2.  Implement **only one phase at a time**.
3.  After each phase:
    -   Build the project.
    -   Resolve compilation/type errors.
    -   Verify the feature works.
    -   Explain the implementation and files changed.
4.  Only after verification, return to this document and continue to the
    next phase.
5.  Do not combine multiple phases.
6.  Preserve the current architecture and coding style.
7.  Reuse existing services where possible.

------------------------------------------------------------------------

# Phase 1 -- Cancel Generation

## Goal

Allow users to safely stop a running generation job.

## Requirements

-   Add a "Cancel Generation" API.
-   Store a cancellation flag in Redis or the database.
-   Each generation worker must check the flag after processing every
    row and before starting the next one.
-   If cancellation is requested:
    -   Stop gracefully.
    -   Finish the current row only.
    -   Release generation lock.
    -   Update generation status to `cancelled`.
-   Publish final SSE progress event indicating cancellation.
-   Never leave partial locks or orphan jobs.

### Verify

-   Start a large generation.
-   Cancel midway.
-   Worker exits cleanly.
-   Lock is released.
-   New generation can start immediately.

------------------------------------------------------------------------

# Phase 2 -- Resume Generation

## Goal

Resume interrupted generation instead of restarting everything.

## Requirements

-   Introduce a Generation Session model/state.
-   Store:
    -   current row
    -   completed PosterSets
    -   completed formats
    -   status
-   On restart:
    -   Detect incomplete session.
    -   Resume from last successful checkpoint.
-   Already generated posters must never duplicate.
-   Continue existing progress reporting.

### Verify

-   Simulate crash during generation.
-   Restart worker.
-   Resume from checkpoint.
-   No duplicate PosterSets or Posters.

------------------------------------------------------------------------

# Phase 3 -- Retry Failed Formats

## Goal

Regenerate only failed formats instead of the entire PosterSet.

## Requirements

-   Use existing renderErrors.
-   Identify failed formats.
-   Add Retry Failed API.
-   Regenerate only missing/failed formats.
-   Clear renderErrors after success.
-   Update PosterSet status automatically.

### Verify

-   Simulate one failed format.
-   Retry.
-   Only failed format regenerates.
-   PosterSet becomes pending/successful.

------------------------------------------------------------------------

# Phase 4 -- Template Versioning

## Goal

Ensure previously generated posters remain linked to the template
version used.

## Requirements

-   Introduce TemplateVersion.
-   Every template edit creates a new version.
-   PosterSets reference TemplateVersion instead of the mutable
    template.
-   Existing templates migrate to Version 1.
-   Allow viewing previous versions.
-   Do not overwrite historical versions.

### Verify

-   Edit template.
-   Generate new posters.
-   Older PosterSets still reference old version.
-   New PosterSets reference latest version.

------------------------------------------------------------------------

# Phase 5 -- Audit Trail

## Goal

Track every important user action.

## Requirements

Create AuditLog.

Suggested fields:

-   id
-   userId
-   clientId
-   entity
-   entityId
-   action
-   oldValue
-   newValue
-   metadata
-   createdAt

Audit:

-   template edits
-   generation start
-   generation cancel
-   schedule changes
-   recipient changes
-   settings updates
-   user management

Provide helper service:

-   logAction()

Logs must never interrupt business logic.

If audit logging fails, log the error and continue.

### Verify

-   Perform each audited action.
-   Audit records are created correctly.
-   Business operations continue even if audit logging temporarily
    fails.

------------------------------------------------------------------------

# Final Review

After all phases are complete:

Review the implementation for:

1.  Reliability
2.  Maintainability
3.  Scalability
4.  Code duplication
5.  Transaction safety
6.  Recovery logic
7.  Architecture consistency
8.  Performance impact
9.  Edge cases
10. Future extensibility

Produce:

-   Summary of changes
-   Files modified
-   Database changes
-   API changes
-   Remaining recommendations
