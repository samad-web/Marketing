# EVOKZ AI Generation System - Architecture Design

**Phase 0 Deliverable** | Architecture & Technical Design (No Production Code)

---

## 1. Executive Summary

The EVOKZ AI Generation System evolves the platform from **template-based + inspiration-based** generation to a **universal, brand-aware AI generation engine** that produces professional marketing creatives for any industry.

**Core Philosophy:**
- Business data (Client) stays separate from AI behavior (ClientBrandProfile)
- Industry-agnostic, extensible architecture
- Quality validation at every step
- Learning from user feedback
- No text/logo/watermark in AI-generated images (overlaid via Sharp)

---

## 2. Existing Architecture Analysis

### Current Strengths
✅ **Image Generation:** OpenAI integration (gpt-image-1) working  
✅ **Prompt Building:** Sheet row → structured prompt  
✅ **Template System:** SVG-based templates with layers  
✅ **Format Support:** Multi-format rendering (Instagram, LinkedIn, Facebook, custom)  
✅ **Scheduling:** Cron + BullMQ job queue  
✅ **Database:** PostgreSQL with Prisma ORM  
✅ **Storage:** Google Drive + local cache  
✅ **Dispatch:** Evolution API (WhatsApp)  
✅ **Auth:** JWT + role-based access control  

### Current Limitations
❌ No brand profile data structure  
❌ Generic prompts (no industry optimization)  
❌ No quality validation automation  
❌ No learning/feedback system  
❌ No style/composition presets  
❌ Manual prompt building  
❌ No brand consistency checks  
❌ Limited industry classification  

---

## 3. Proposed AI Service Architecture

### High-Level Service Map

```
┌─────────────────────────────────────────────────────────┐
│                   API Layer (Express)                    │
├─────────────────────────────────────────────────────────┤
│  Controllers: /api/ai/brand, /api/ai/generate, etc.     │
├─────────────────────────────────────────────────────────┤
│                  Service Layer (Business Logic)          │
├──────────────────┬──────────────────┬──────────────────┤
│ Brand Services   │ Generation Svcs  │ Quality/Learning │
├──────────────────┼──────────────────┼──────────────────┤
│ • BrandProfile   │ • PromptOptimizer│ • QualityValidator
│ • IndustryDetect │ • StyleEngine    │ • AIReview
│ • StylePresets   │ • CompositionEng │ • LearningEngine
│ • Composition    │ • OpenAI Service │ • FeedbackTracker
└──────────────────┴──────────────────┴──────────────────┘
            ↓                    ↓
    ┌─────────────────────────────────────┐
    │    Repository Layer (Data Access)   │
    ├─────────────────────────────────────┤
    │ • ClientBrandProfileRepo            │
    │ • AIGenerationHistoryRepo           │
    │ • PromptHistoryRepo                 │
    │ • QualityCheckRepo                  │
    │ • FeedbackRepo                      │
    └─────────────────────────────────────┘
            ↓
    ┌─────────────────────────────────────┐
    │       Database (PostgreSQL)         │
    └─────────────────────────────────────┘
```

### Service Responsibilities

#### 3.1 Brand Profile Service
**Purpose:** Centralized management of brand/industry data

```typescript
// Methods:
- createBrandProfile(clientId, data)
- updateBrandProfile(clientId, data)
- getBrandProfile(clientId)
- generateBrandProfileAI(businessData)  // Auto-generate from description
- deleteBrandProfile(clientId)
- validateBrandProfile(profile)
```

**Data Owned:**
- Business name, industry, sub-industry
- Personality, tone, target audience
- Style preferences, color palette
- Keywords, negative keywords
- Preferred imagery type
- Composition preferences

---

#### 3.2 Industry Detection Service
**Purpose:** Automatic industry & campaign classification

```typescript
// Methods:
- detectIndustry(businessData)  // Returns: industry, sub_industry, confidence
- detectCampaignType(brandProfile, userPrompt)  // Returns: campaign_type
- getIndustryPresets(industry)  // Returns: style, tone, keywords, etc.
- validateIndustryData(industry, subIndustry)
```

**Logic:**
- Zero hardcoded industry rules
- Industry → Presets mapping (Style, Tone, Keywords)
- Confidence scoring

---

#### 3.3 Prompt Optimizer Service
**Purpose:** Convert user intent + brand data → optimized OpenAI prompt

```typescript
// Methods:
- optimizePrompt(userPrompt, brandProfile, context)
- buildSystemPrompt(brandProfile, industryPresets)
- injectConstraints(prompt)  // no text, no logo, no watermark
- formatCompositionInstructions(compositionPrefs)
```

**Algorithm:**
1. Extract user intent from prompt
2. Load industry presets (tone, style, keywords)
3. Merge brand profile data
4. Inject non-negotiable constraints
5. Add composition instructions
6. Return optimized prompt

**Never send raw user prompts to OpenAI.**

---

#### 3.4 Style Engine
**Purpose:** Reusable, industry-independent style presets

```typescript
// Styles (shared across all industries):
Luxury, Premium, Corporate, Minimal, Editorial, 
Industrial, Elegant, Modern, Playful

// Methods:
- getStyle(styleId)
- listStyles()
- getStylesForIndustry(industry)
- applyStyleToPrompt(prompt, style)
- validateStyle(styleData)
```

**Style Data:**
```json
{
  "id": "luxury",
  "name": "Luxury",
  "description": "High-end, sophisticated, minimal text",
  "colorTone": "warm golds, deep blacks, rich textures",
  "photographyStyle": "premium, studio-lit, high contrast",
  "composition": "minimalist, balanced negative space",
  "promptKeywords": ["luxurious", "sophisticated", "premium"],
  "industries": ["jewelry", "finance", "real_estate", "fashion"]
}
```

---

#### 3.5 Composition Engine
**Purpose:** Layout instructions for consistent visual structure

```typescript
// Composition Types:
LeftTextSpace, RightTextSpace, CenterFocus, TopFocus, BottomFocus,
Portrait, Landscape, Square

// Methods:
- getComposition(compositionId)
- listCompositions()
- applyCompositionToPrompt(prompt, composition)
- getCompositionForAspectRatio(width, height)
- validateComposition(compositionData)
```

**Composition Data:**
```json
{
  "id": "left_text_space",
  "name": "Left Text Space",
  "description": "Subject on right, text overlay space on left",
  "aspectRatios": ["1:1", "9:16", "16:9"],
  "promptInstructions": "Left 40% clear for text overlay, subject fills right 60%",
  "safeZone": { "top": 10, "bottom": 10, "left": 5, "right": 50 }
}
```

---

#### 3.6 OpenAI Image Generation Service
**Purpose:** Wrapper around OpenAI Images API

```typescript
// Methods:
- generateImage(optimizedPrompt, model)  // Uses gpt-image-1
- generateImageBatch(prompts, model)
- validateOpenAIResponse(response)
- handleOpenAIError(error)
```

**Constraints:**
- Never ask AI to generate text, logos, or watermarks
- Always request: "no text", "no logo", "commercial photography"
- Use consistent seed for reproducibility (if available)

---

#### 3.7 Quality Validation Service
**Purpose:** Automated post-generation verification

```typescript
// Methods:
- validateImage(imageBuffer)
- checkOrientation(image)
- checkResolution(image)
- detectText(image)  // Ensure no embedded text
- detectLogo(image)  // Ensure no logo
- detectWatermark(image)  // Ensure no watermark
- validateComposition(image, compositionType)
- assessVisualQuality(image)
- shouldRegenerate(validationResult)
```

**Validation Checks:**
- ✓ Correct orientation (portrait/landscape/square)
- ✓ Minimum resolution (1080px for Instagram)
- ✓ No text detected
- ✓ No logo detected
- ✓ No watermark detected
- ✓ Subject is visible and centered
- ✓ Overlay space available
- ✓ No major visual defects

---

#### 3.8 AI Review Service
**Purpose:** Brand & marketing suitability verification

```typescript
// Methods:
- reviewGeneration(image, brandProfile, prompt)
- checkBrandConsistency(image, brandProfile)
- checkMarketingSuitability(image, prompt)
- checkIndustryRelevance(image, industry)
- checkProfessionalQuality(image)
- requestRegeneration(generationId, reason)
```

**Review Dimensions:**
- Brand color consistency
- Style alignment with profile
- Industry-appropriate imagery
- Marketing effectiveness
- Professional quality

---

#### 3.9 Learning Engine
**Purpose:** Feedback loop for continuous improvement

```typescript
// Methods:
- trackUserAction(generationId, action)  // download, like, regenerate, edit, reject
- updatePromptEffectiveness(promptId, feedback)
- updateStylePreferences(clientId, styleId, feedback)
- updateCompositionPreferences(clientId, compositionId, feedback)
- getRecommendedPrompt(brandProfile, context)
- getRecommendedStyle(brandProfile)
```

**Feedback Signals:**
- Downloads (positive)
- Likes/Hearts (positive)
- Regenerations (negative)
- Edits (neutral/iterative)
- Rejections (negative)

---

## 4. Database Design

### New Entities

#### 4.1 ClientBrandProfile
```sql
CREATE TABLE ClientBrandProfile (
  id UUID PRIMARY KEY,
  clientId UUID UNIQUE REFERENCES Client(id) ON DELETE CASCADE,
  
  -- Basic Info
  businessName TEXT NOT NULL,
  industry VARCHAR(50) NOT NULL,
  subIndustry VARCHAR(50),
  businessDescription TEXT,
  
  -- Brand Identity
  personality VARCHAR(50),  -- e.g., "professional", "playful", "sophisticated"
  preferredStyle VARCHAR(50),  -- Reference to Style
  preferredTone VARCHAR(50),  -- e.g., "friendly", "formal", "casual"
  
  -- Visual Preferences
  colorPalette JSONB,  -- {primary, secondary, accent, neutrals}
  preferredImagery TEXT[],  -- ["lifestyle", "product", "people"]
  preferredComposition VARCHAR(50),  -- Reference to Composition
  
  -- Audience & Goals
  targetAudience TEXT,
  campaignGoals TEXT[],
  
  -- Keywords
  keywords TEXT[],
  negativeKeywords TEXT[],
  
  -- Quality Preferences
  visualQuality VARCHAR(50),  -- "draft", "professional", "premium"
  lightingPreference VARCHAR(50),  -- "bright", "moody", "natural"
  aspectRatioPreference VARCHAR(20),  -- "square", "portrait", "landscape"
  
  -- Audit
  createdAt TIMESTAMP DEFAULT NOW(),
  updatedAt TIMESTAMP DEFAULT NOW(),
  updatedBy UUID REFERENCES User(id),
  
  -- Status
  isActive BOOLEAN DEFAULT true,
  generationCount INT DEFAULT 0
);
```

#### 4.2 AIGenerationHistory
```sql
CREATE TABLE AIGenerationHistory (
  id UUID PRIMARY KEY,
  clientId UUID REFERENCES Client(id),
  
  -- Input
  userPrompt TEXT NOT NULL,
  optimizedPrompt TEXT NOT NULL,
  industryDetected VARCHAR(50),
  styleUsed VARCHAR(50),
  compositionUsed VARCHAR(50),
  
  -- Generation
  generationMethod VARCHAR(50),  -- "ai", "template", "inspiration"
  openAIModel VARCHAR(50),
  openAIImageUrl TEXT,
  
  -- Output
  posterSetId UUID REFERENCES PosterSet(id),
  
  -- Quality
  qualityScore DECIMAL(3,2),  -- 0.0 to 1.0
  qualityChecksPassed BOOLEAN,
  qualityCheckDetails JSONB,
  
  -- Review
  aiReviewScore DECIMAL(3,2),
  aiReviewDetails JSONB,
  
  -- User Feedback
  userFeedback VARCHAR(50),  -- "liked", "regenerated", "edited", "rejected", null
  
  -- Audit
  createdAt TIMESTAMP DEFAULT NOW(),
  duration_ms INT
);
```

#### 4.3 PromptHistory
```sql
CREATE TABLE PromptHistory (
  id UUID PRIMARY KEY,
  clientId UUID REFERENCES Client(id),
  userPrompt TEXT NOT NULL,
  optimizedPrompt TEXT NOT NULL,
  
  -- Effectiveness
  generationAttempts INT DEFAULT 1,
  successCount INT DEFAULT 0,
  successRate DECIMAL(3,2),  -- 0.0 to 1.0
  
  -- Feedback
  userLikes INT DEFAULT 0,
  userRejects INT DEFAULT 0,
  avgQualityScore DECIMAL(3,2),
  
  -- Metadata
  industry VARCHAR(50),
  createdAt TIMESTAMP DEFAULT NOW(),
  lastUsedAt TIMESTAMP
);
```

#### 4.4 FeedbackTracker
```sql
CREATE TABLE FeedbackTracker (
  id UUID PRIMARY KEY,
  generationId UUID REFERENCES AIGenerationHistory(id),
  clientId UUID REFERENCES Client(id),
  
  -- Action
  action VARCHAR(50) NOT NULL,  -- "download", "like", "regenerate", "edit", "reject"
  
  -- Context
  actionContext JSONB,  -- Additional details about the action
  
  -- Timestamp
  createdAt TIMESTAMP DEFAULT NOW()
);
```

#### 4.5 StylePreset
```sql
CREATE TABLE StylePreset (
  id VARCHAR(50) PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  
  -- Visual Definition
  colorTone TEXT,
  photographyStyle TEXT,
  composition TEXT,
  
  -- Prompt Keywords
  promptKeywords TEXT[],
  
  -- Industry Applicability
  applicableIndustries TEXT[],
  
  -- Audit
  createdAt TIMESTAMP DEFAULT NOW(),
  isActive BOOLEAN DEFAULT true
);
```

#### 4.6 CompositionPreset
```sql
CREATE TABLE CompositionPreset (
  id VARCHAR(50) PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  
  -- Technical
  aspectRatios VARCHAR(20)[],
  promptInstructions TEXT,
  safeZone JSONB,  -- {top, bottom, left, right}
  
  -- Audit
  createdAt TIMESTAMP DEFAULT NOW(),
  isActive BOOLEAN DEFAULT true
);
```

---

## 5. API Contract Design

### Authentication
All endpoints require JWT Bearer token in Authorization header.

### Base URL
```
/api/ai/v1
```

### Endpoints

#### 5.1 Brand Profile Endpoints

**POST /api/ai/v1/brand-profile**
- Create brand profile for a client
- Body: { businessName, industry, subIndustry, businessDescription, ... }
- Response: { id, clientId, ... }

**GET /api/ai/v1/brand-profile**
- Get brand profile for current client
- Response: { id, clientId, ... }

**PATCH /api/ai/v1/brand-profile**
- Update brand profile
- Body: { field1, field2, ... }
- Response: { id, clientId, ... }

**POST /api/ai/v1/brand-profile/generate-ai**
- Auto-generate brand profile using AI
- Body: { businessName, businessDescription }
- Response: { personality, tone, style, colors, keywords, ... }

---

#### 5.2 Generation Endpoints

**POST /api/ai/v1/generate**
- Generate AI poster
- Body: {
    userPrompt: string,
    styleId?: string,
    compositionId?: string,
    formatIds: string[],
    scheduledFor?: DateTime,
    frequency?: "once" | "daily" | "weekly" | "monthly" | "yearly"
  }
- Response: { generationId, status: "processing" }

**GET /api/ai/v1/generate/:generationId**
- Poll generation status
- Response: { generationId, status: "processing" | "completed" | "failed", posterSetId? }

**GET /api/ai/v1/generations**
- List generation history
- Query: { limit: 20, offset: 0, status?: string }
- Response: { total, items: [ { id, userPrompt, status, createdAt, ... } ] }

---

#### 5.3 Industry & Style Endpoints

**GET /api/ai/v1/industries**
- List supported industries
- Response: [ { id, name, subIndustries: [...] } ]

**GET /api/ai/v1/industries/:industryId/presets**
- Get industry-specific presets
- Response: { industry, styles: [...], compositions: [...], keywords: [...] }

**GET /api/ai/v1/styles**
- List all styles
- Response: [ { id, name, description, industries: [...] } ]

**GET /api/ai/v1/compositions**
- List all compositions
- Response: [ { id, name, description, aspectRatios: [...] } ]

---

#### 5.4 Feedback & Learning Endpoints

**POST /api/ai/v1/feedback**
- Record user action on generation
- Body: { generationId, action: "download" | "like" | "regenerate" | "edit" | "reject" }
- Response: { success: true }

**GET /api/ai/v1/recommendations**
- Get recommended styles/prompts based on history
- Response: { recommendedStyles: [...], recommendedPrompts: [...] }

---

## 6. Frontend Architecture

### Pages & Components

#### 6.1 Brand Profile Setup
- **Location:** `/settings/brand-profile` (within Settings)
- **UI:**
  - Form: Business Name, Industry, Sub-Industry, Description
  - Button: "✨ Generate AI Brand Profile"
  - Modal: Display generated suggestions (personality, tone, style, colors, keywords)
  - Editable fields for all suggestions
  - Save button

#### 6.2 Enhanced Client Cards (Global Admin)
- **Location:** `/admin` (Client list cards)
- **Display:**
  - Business name, industry, logo
  - Brand personality, preferred style
  - Target audience, campaign goals
  - AI Profile Status (✓ Complete / ⚠️ Incomplete / ✗ Missing)
- **Expandable Sections:**
  - Brand Details (tone, keywords, negative keywords)
  - Visual Preferences (imagery, composition, lighting)
  - All inline editable

#### 6.3 AI Generation UI
- **Location:** `/generate` (existing, enhanced)
- **Additions:**
  - Auto-populated style/composition from brand profile
  - Industry-specific presets dropdown
  - Quality preview before submission
  - Regenerate button (if quality fails)

#### 6.4 Generation History & Learning
- **Location:** `/posters` (existing, enhanced) or new `/ai/history`
- **Display:**
  - List of recent generations
  - Feedback buttons (like, regenerate, reject)
  - Quality score & review details
  - Prompt used

---

## 7. Implementation Order

### Phase Sequence
1. **Phase 0:** Architecture (THIS PHASE - Design Only)
2. **Phase 1:** ClientBrandProfile entity + CRUD
3. **Phase 2:** Global Admin client card enhancements
4. **Phase 3:** AI Brand Profile generator
5. **Phase 4:** Industry detection engine
6. **Phase 5:** Prompt optimizer service
7. **Phase 6:** Style engine
8. **Phase 7:** Composition engine
9. **Phase 8:** OpenAI integration (already exists, wrap it)
10. **Phase 9:** Quality validation
11. **Phase 10:** Brand overlay (exists, enhance)
12. **Phase 11:** AI review service
13. **Phase 12:** Learning engine
14. **Final:** Cross-industry validation

---

## 8. Technology Stack (No Changes Required)

| Layer | Tech |
|-------|------|
| Frontend | React 18 + TypeScript + Vite + Tailwind |
| Backend | Node.js + Express + TypeScript |
| Database | PostgreSQL + Prisma ORM |
| Image Gen | OpenAI Images API (gpt-image-1) |
| Image Proc | Sharp (overlays, crops) |
| Storage | Google Drive + local cache |
| Queue | BullMQ + Redis |
| Dispatch | Evolution API (WhatsApp) |
| Auth | JWT + role-based access |

---

## 9. Risks & Mitigation

| Risk | Mitigation |
|------|-----------|
| OpenAI API rate limiting | Implement exponential backoff + queuing |
| Poor quality generations | Quality validation + regeneration loop |
| Hallucinated text in images | Strong negative prompts + detection |
| Brand inconsistency | AI Review service + feedback learning |
| Scalability at high volume | BullMQ job queue + horizontal scaling |
| Industry overfitting | Industry-agnostic styles + flexible presets |

---

## 10. Success Criteria

Phase 0 complete when:
- ✅ Database schema designed
- ✅ API contracts defined
- ✅ Service architecture documented
- ✅ Frontend flows sketched
- ✅ No production code written
- ✅ Ready for Phase 1 implementation

**Next Step:** Await approval to proceed to Phase 1 (ClientBrandProfile Implementation)
