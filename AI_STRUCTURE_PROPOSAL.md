# AI Generation System - Folder Structure & Dependencies

**Phase 0 Deliverable** | Implementation Structure Proposal

---

## 1. Backend Folder Structure

### New Services Folder Organization

```
backend/src/services/
├── ai/
│   ├── brand-profile.service.ts
│   ├── industry-detection.service.ts
│   ├── prompt-optimizer.service.ts
│   ├── style-engine.service.ts
│   ├── composition-engine.service.ts
│   ├── openai-image.service.ts (enhance existing)
│   ├── quality-validation.service.ts
│   ├── ai-review.service.ts
│   └── learning-engine.service.ts
│
├── existing services (unchanged)
│   ├── generate.service.ts
│   ├── image.service.ts
│   ├── ai-image.service.ts (might be renamed to openai-image.service.ts)
│   └── ...
│
└── repositories/
    ├── ai/
    │   ├── brand-profile.repository.ts
    │   ├── ai-generation-history.repository.ts
    │   ├── prompt-history.repository.ts
    │   ├── feedback-tracker.repository.ts
    │   ├── style-preset.repository.ts
    │   └── composition-preset.repository.ts
    │
    └── existing repositories (unchanged)
```

### Controllers & Routes

```
backend/src/
├── controllers/
│   └── ai/
│       ├── brand-profile.controller.ts
│       ├── generation.controller.ts
│       ├── industry.controller.ts
│       ├── styles.controller.ts
│       ├── compositions.controller.ts
│       └── feedback.controller.ts
│
├── routes/
│   └── ai.routes.ts
│       (Groups all /api/ai/v1 endpoints)
│
└── middleware/
    └── ai/
        ├── validate-brand-profile.ts
        ├── rate-limit-generation.ts
        └── validate-feedback.ts
```

### Utils & Constants

```
backend/src/
├── utils/
│   └── ai/
│       ├── prompt-templates.ts
│       ├── industry-keywords.ts
│       ├── validation-rules.ts
│       └── error-messages.ts
│
└── constants/
    └── ai/
        ├── styles.ts
        ├── compositions.ts
        ├── industries.ts
        └── constraints.ts
```

### Types & Interfaces

```
backend/src/
├── types/
│   └── ai/
│       ├── brand-profile.types.ts
│       ├── generation.types.ts
│       ├── prompt.types.ts
│       ├── quality.types.ts
│       └── feedback.types.ts
│
└── interfaces/
    └── ai/
        ├── IBrandProfileService.ts
        ├── IPromptOptimizer.ts
        ├── IQualityValidator.ts
        └── ...
```

---

## 2. Frontend Folder Structure

### New Components

```
frontend/src/
├── components/
│   └── ai/
│       ├── BrandProfileForm.tsx
│       ├── BrandProfileCard.tsx
│       ├── GenerateBrandProfileModal.tsx
│       ├── IndustrySelector.tsx
│       ├── StylePresetDropdown.tsx
│       ├── CompositionPresetDropdown.tsx
│       ├── GenerationFeedback.tsx
│       ├── GenerationHistoryList.tsx
│       └── QualityCheckResult.tsx
│
└── existing components (unchanged)
```

### Pages/Views

```
frontend/src/
├── views/ (or pages/)
│   ├── ...existing views...
│   └── ai/
│       ├── GenerationHistory.tsx
│       └── AIRecommendations.tsx
│
└── settings section
    ├── BrandProfile.tsx (new subsection)
    └── ...existing settings...
```

### Hooks & Utilities

```
frontend/src/
├── lib/
│   └── ai/
│       ├── useGenerateImage.ts
│       ├── useBrandProfile.ts
│       ├── useGenerationHistory.ts
│       ├── useIndustryPresets.ts
│       ├── useStylePresets.ts
│       ├── useCompositionPresets.ts
│       └── api-helpers.ts
│
└── utils/
    └── ai/
        ├── prompt-builder.ts
        ├── validation-helpers.ts
        └── feedback-tracker.ts
```

### Types

```
frontend/src/
└── types/
    └── ai/
        ├── brand-profile.ts
        ├── generation.ts
        ├── feedback.ts
        ├── styles.ts
        └── compositions.ts
```

---

## 3. Database Migrations Folder

```
backend/prisma/
├── migrations/
│   ├── existing migrations...
│   │
│   ├── 20250101000000_create_client_brand_profile/
│   │   └── migration.sql
│   │
│   ├── 20250101000001_create_ai_generation_history/
│   │   └── migration.sql
│   │
│   ├── 20250101000002_create_prompt_history/
│   │   └── migration.sql
│   │
│   ├── 20250101000003_create_feedback_tracker/
│   │   └── migration.sql
│   │
│   ├── 20250101000004_create_style_preset/
│   │   └── migration.sql
│   │
│   └── 20250101000005_create_composition_preset/
│       └── migration.sql
│
└── schema.prisma (updated with new models)
```

---

## 4. Test Folder Structure

```
backend/tests/
├── services/
│   └── ai/
│       ├── brand-profile.service.test.ts
│       ├── industry-detection.service.test.ts
│       ├── prompt-optimizer.service.test.ts
│       ├── style-engine.service.test.ts
│       ├── composition-engine.service.test.ts
│       ├── quality-validation.service.test.ts
│       ├── ai-review.service.test.ts
│       └── learning-engine.service.test.ts
│
├── controllers/
│   └── ai/
│       ├── brand-profile.controller.test.ts
│       ├── generation.controller.test.ts
│       └── ...
│
├── repositories/
│   └── ai/
│       ├── brand-profile.repository.test.ts
│       └── ...
│
├── mocks/
│   └── ai/
│       ├── mock-brand-profile.ts
│       ├── mock-openai-response.ts
│       └── mock-generated-image.ts
│
└── fixtures/
    └── ai/
        ├── sample-brand-profiles.json
        ├── sample-prompts.json
        └── sample-images/
```

---

## 5. Dependencies to Add

### Backend New Dependencies

#### Image Processing & Analysis
```json
{
  "sharp": "^0.33.0",          // Already exists
  "tesseract.js": "^5.0.0",    // OCR for text detection
  "jimp": "^0.22.0",            // Alternative image analysis
  "node-canvas": "^2.11.0"      // Canvas for image manipulation
}
```

#### AI & ML
```json
{
  "openai": "^4.0.0",           // Already exists
  "zod": "^3.22.0",             // Schema validation
  "nanoid": "^5.0.0"            // Unique ID generation
}
```

#### Database
```json
{
  "@prisma/client": "^5.0.0",   // Already exists
  "prisma": "^5.0.0"            // Already exists
}
```

#### Testing
```json
{
  "jest": "^29.0.0",            // Already exists
  "@testing-library/react": "^14.0.0",  // Already exists
  "node-mocks-http": "^1.14.0"  // Mock HTTP for testing
}
```

### Frontend New Dependencies

```json
{
  "react": "^18.0.0",           // Already exists
  "zustand": "^4.4.0",          // State management for AI state
  "swr": "^2.2.0"               // Already likely exists
}
```

### DevDependencies (No Changes)
- TypeScript, ESLint, Prettier already in place
- Jest, Testing Library already in place

---

## 6. Configuration Files

### Backend .env Variables

```bash
# OpenAI Configuration
OPENAI_API_KEY=sk-...
OPENAI_IMAGE_MODEL=gpt-image-1
OPENAI_IMAGE_QUALITY=medium
OPENAI_REQUEST_TIMEOUT=60000
OPENAI_MAX_RETRIES=3

# AI Generation
AI_GENERATION_QUALITY_THRESHOLD=0.7  # 0.0 to 1.0
AI_ENABLE_QUALITY_VALIDATION=true
AI_ENABLE_AUTO_REGENERATE=true
AI_MAX_REGENERATION_ATTEMPTS=3

# Learning
AI_ENABLE_LEARNING=true
AI_LEARNING_FEEDBACK_WEIGHT=0.8

# Rate Limiting
AI_GENERATION_RATE_LIMIT=10  # per hour per client
AI_GENERATION_RATE_LIMIT_WINDOW=3600000  # milliseconds
```

### Prisma Configuration
No changes needed to existing `prisma/schema.prisma` config.

---

## 7. Build & Bundle Impact

### Expected Changes
- **Backend Bundle Size:** +2-3 MB (new services)
- **Frontend Bundle Size:** +1-2 MB (new components)
- **Database Size:** +50-100 MB (for storing generation history & feedback)
- **Build Time:** +5-10 seconds

### Optimization Strategies
- Tree-shake unused exports
- Lazy-load AI components in frontend
- Use indexed queries for history/feedback
- Archive old generation history quarterly

---

## 8. Documentation Files to Create

```
docs/
├── ai-generation/
│   ├── ARCHITECTURE.md (✅ Already created)
│   ├── IMPLEMENTATION_CHECKLIST.md (✅ Already created)
│   ├── FOLDER_STRUCTURE.md (✅ This file)
│   ├── API_REFERENCE.md (TODO - Phase 1)
│   ├── SERVICE_GUIDE.md (TODO - Phase 1)
│   ├── DATABASE_GUIDE.md (TODO - Phase 1)
│   └── TESTING_GUIDE.md (TODO - Phase 1)
```

---

## 9. Migration Strategy

### Phase-by-Phase Rollout

**Phase 0:** Architecture design ✅

**Phase 1-12:** Implement services incrementally
- No breaking changes to existing APIs
- New `/api/ai/v1/*` endpoints isolated
- Existing generation flow untouched
- Gradual feature enablement via feature flags

### Backward Compatibility
- Existing `/api/generate` endpoint continues to work
- Template-based generation unchanged
- Sheet sync unchanged
- Only new AI features added

### Feature Flags
```typescript
// In backend config
const AI_FEATURES = {
  BRAND_PROFILES: true,
  INDUSTRY_DETECTION: false,
  PROMPT_OPTIMIZER: false,
  QUALITY_VALIDATION: false,
  AUTO_REGENERATE: false,
  LEARNING_ENGINE: false,
};
```

---

## 10. Deployment Considerations

### Database Migrations
- Create migration files for each phase
- Use Prisma's safe migration feature
- Test on staging environment first
- Plan zero-downtime deployment strategy

### Environment Variables
- Add new env vars to deployment pipeline
- Update CI/CD with new dependencies
- Verify OpenAI API quotas

### Monitoring
- Add metrics for AI generation success rate
- Track OpenAI API usage & costs
- Monitor quality validation results
- Track user feedback signals

### Rollback Plan
- Each phase is independently deployable
- Disable via feature flags if needed
- Keep old endpoints functioning
- Archive data for new tables before deletion

---

## 11. Success Criteria for Phase 0

- ✅ Architecture document complete
- ✅ Database schema designed
- ✅ API contracts defined
- ✅ Folder structure proposed
- ✅ Dependencies identified
- ✅ No production code written
- ✅ Team has clear implementation roadmap

---

## 12. Risks & Mitigation (Refined)

| Risk | Mitigation |
|------|-----------|
| OpenAI costs escalation | Rate limiting + cost monitoring + feature flags |
| Slow image analysis | Cache results + async processing + CDN optimization |
| Database growth | Archival strategy + indexes + partitioning for large tables |
| API rate limits | Exponential backoff + queuing + BullMQ |
| Model/tool availability | Use stable releases + vendor diversification ready |

---

## 13. Timeline Estimates

| Phase | Backend | Frontend | DB | Testing | Hours |
|-------|---------|----------|-----|---------|-------|
| **1** | 3 | 1 | 1 | 1 | **4-5** |
| **2** | 1 | 2 | - | 1 | **3-4** |
| **3** | 2 | 2 | - | 1 | **4-5** |
| **4** | 2 | 1 | 1 | 1 | **3-4** |
| **5** | 2 | - | - | 1 | **2-3** |
| **6** | 1 | - | 1 | 1 | **2** |
| **7** | 1 | - | 1 | 1 | **2** |
| **8** | 1 | - | - | 1 | **1-2** |
| **9** | 3 | 1 | - | 1 | **4-5** |
| **10** | - | 1 | - | 1 | **1** |
| **11** | 2 | - | - | 1 | **3-4** |
| **12** | 2 | 1 | 2 | 1 | **4-5** |
| **Final** | - | - | - | - | **5** |
| **TOTAL** | **~22** | **~9** | **~6** | **~12** | **~40-45** |

---

## 14. Next Steps

1. ✅ Approve Phase 0 architecture
2. ⏭️ Begin Phase 1: ClientBrandProfile implementation
3. ⏭️ Follow implementation checklist phase-by-phase
4. ⏭️ Cross-industry validation at end

**Current Status:** Phase 0 Complete (Design Only)

**Ready to proceed to Phase 1.**
