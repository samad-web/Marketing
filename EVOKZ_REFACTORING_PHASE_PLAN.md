# EVOKZ Refactoring Implementation Plan (Claude Code)

## Global Instructions

For **every phase**: 1. Read the phase completely. 2. Analyze the
existing implementation first. 3. Produce a short implementation plan.
4. Implement only the current phase. 5. Do NOT start the next phase
automatically. 6. Verify: - Build passes - No TypeScript errors - No
broken imports - Routes work - UI works 7. Stop and return a summary. 8.
Re-read this document before starting the next phase.

------------------------------------------------------------------------

# Phase 1 -- Navigation Cleanup

Goal: Simplify navigation only.

Tasks: - Rename Global Admin → Clients - Keep Clients as top-level
navigation - Remove from sidebar: - Overview - Marketing Workspace -
Campaigns - Inspirations - Logs - System Health - Do NOT delete code. -
Keep routes working.

Verify and stop.

------------------------------------------------------------------------

# Phase 2 -- Clients Module

Keep: - Client List - Create Client - Edit Client - Archive Client -
Search - Integration Status - Open Client

Move out: - Team Users - Social Format Presets

Verify and stop.

------------------------------------------------------------------------

# Phase 3 -- Dashboard

Merge into Dashboard: - Quick Actions - Recent Activity - Today's
Tasks - KPI Cards - AI Summary - Upcoming Schedule

Retire Marketing Workspace usage.

Verify and stop.

------------------------------------------------------------------------

# Phase 4 -- Generate

Merge Inspirations into Generate.

Generate should contain: - Prompt Builder - Inspiration Browser - Prompt
Examples - Format Selection - Preview - Generate

Verify and stop.

------------------------------------------------------------------------

# Phase 5 -- AI Studio

Merge: - Assistant - Quality Checker - Recommendations - Copilot

Tabs: - Assistant - Quality - Improve - History

Verify and stop.

------------------------------------------------------------------------

# Phase 6 -- Posters

Replace Campaigns with Collections.

Improve: - Bulk Actions - Export - Duplicate - Archive

Verify and stop.

------------------------------------------------------------------------

# Phase 7 -- Schedule

Move Planner into Schedule.

Verify and stop.

------------------------------------------------------------------------

# Phase 8 -- Settings

Tabs: - Brand Kit - Integrations - Logs - System Health - Format Presets

Verify and stop.

------------------------------------------------------------------------

# Phase 9 -- Cleanup

Delete only unused code: - Marketing Workspace - Overview - Campaign
module - Inspirations page - Dead navigation - Unused imports

Verify production build.

------------------------------------------------------------------------

# Final Validation

Verify: - Build - Routing - Navigation - Client switching - Generate -
AI Studio - Posters - Templates - Schedule - Settings

Produce: - Summary - Modified files - Remaining technical debt -
Suggested improvements
