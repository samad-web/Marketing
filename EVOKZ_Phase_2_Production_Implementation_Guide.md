# EVOKZ Phase 2 – Production Implementation Guide

## Objective
Implement the project strictly from the verified audits.

Do not redesign architecture unless required by the audit.

## Phase 2.1 Foundation
- Fix all backend TypeScript errors.
- Fix all frontend TypeScript errors.
- Align Prisma models, DTOs, services and interfaces.
- Ensure backend and frontend build successfully.

## Phase 2.2 Infrastructure
Implement:
- Zod validation
- Unified error handling
- Retry logic
- Circuit breaker
- Rate limiting
- Audit logging
- Tenant isolation
- Structured logging
- Monitoring

## Phase 2.3 Complete Workflows
Approval Workflow:
- Multi-stage approvals
- Notifications
- Escalation
- Publish trigger
- Analytics

Bulk Generation:
- BullMQ integration
- Partial success
- Retry failed formats
- Resume jobs
- Cancel jobs
- Error aggregation

Smart Calendar:
- Timezone support
- Conflict detection
- AI best-time suggestions
- Calendar duplication
- Archive
- Generation integration

## Phase 2.4 AI Architecture
Create:
- BrandMemoryOrchestrator
- Prompt management
- Prompt versioning
- Unified context builder
- Feedback learning pipeline
- Brand memory cache

Integrate Brand Kit, Approval feedback and OpenAI.

## Phase 2.5 Marketing Copilot
Implement completely:
- Chat UI
- Caption generator
- CTA generator
- Hashtag generator
- Emoji suggestions
- Conversation history

## Phase 2.6 UX
Complete:
- Loading states
- Empty states
- Error states
- Success messages
- Responsive UI
- Accessibility
- Search
- Filters
- Pagination
- Confirmation dialogs

## Phase 2.7 API
Implement every missing endpoint from the audit.
Standardize API responses.
Add filtering, pagination, versioning and batch APIs.

## Phase 2.8 Database
Implement remaining schema improvements:
- Indexes
- Audit fields
- Versioning
- Prompt templates
- Generation results
- Error tracking
- Copilot models
- Prisma migrations

## Phase 2.9 Testing
Every module must include:
- Unit tests
- Integration tests
- E2E tests
- Security tests
- Performance tests
- Manual QA

## Acceptance Criteria
No phase is complete until:
- Build passes
- Runtime verified
- Feature works end-to-end
- Security validated
- Tests pass
- Production ready

Perform final regression before declaring completion.
