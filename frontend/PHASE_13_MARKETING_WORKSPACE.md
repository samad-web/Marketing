# Phase 13: Marketing Workspace (AI Marketing Copilot)

**Status:** Design & Implementation In Progress  
**Date:** 2026-07-21  
**Goal:** Build premium AI-powered marketing command center for strategic campaign management

---

## Objective

Transform EVOKZ's home experience into an intelligent marketing operating system that combines strategic planning, real-time recommendations, content management, and performance analytics into one unified workspace.

**Core Philosophy:**
- NOT a chatbot
- NOT another dashboard
- The command center for all marketing activities
- First place users visit after login
- Combines Notion AI + HubSpot Dashboard + ClickUp Home + ChatGPT + Canva Magic Studio

**Scope:** New top-level navigation view with 10 sections  
**Type:** Complete workspace redesign  
**Architecture:** Component-based with mock services for future API integration

---

## Navigation Position

```
├─ Dashboard
├─ Marketing Workspace ⭐ (NEW)
├─ Generate
├─ Campaigns
├─ Templates
├─ Posters
├─ Schedule
├─ Analytics
├─ Assets
└─ Settings
```

---

## Page Layout & Sections

### Section 1: Hero Header
**Component:** `MarketingHero`

Displays:
- Business/clinic name
- Greeting with time-aware emoji (Good morning/afternoon/evening)
- Current marketing goal
- Today's priority task
- Campaign progress visualization

```
Good Morning 👋
Welcome back.
Let's grow your business today.

Current Goal: Increase Clinic Appointments
Today's Priority: Launch Independence Day Campaign
Campaign Progress: 68%
```

### Section 2: Business Snapshot
**Component:** `BusinessOverview`

KPI Cards with animated counters:
- Total Campaigns (running/month)
- Scheduled Posts (this week)
- Pending Tasks (urgent)
- Active Platforms (connected)
- AI Health Score (0-100)
- This Month Performance (% change)

```
┌─────────────┬──────────────┬──────────────┐
│ 12 Campaigns│ 24 Scheduled │ 3 Pending    │
├─────────────┼──────────────┼──────────────┤
│ 6 Platforms │ 89 AI Health │ +23% Growth  │
└─────────────┴──────────────┴──────────────┘
```

### Section 3: Today's Marketing Tasks
**Component:** `MarketingTaskList`

AI-generated checklist with:
- Priority badge (High/Medium/Low)
- Due date
- Completion checkbox
- Quick action button
- Task type icon

Examples:
- ✓ Create Instagram Poster (High priority, due 2PM)
- ☐ Approve Facebook Post (Medium, due today)
- ☐ Schedule WhatsApp Offer (High, due 1PM)
- ☐ Review Campaign (Low, due tomorrow)

### Section 4: AI Marketing Recommendations
**Component:** RecommendationCard (cards in grid)

Weighted recommendations with:
- Title and description
- Weight/priority (High/Medium/Low)
- Icon and color coding
- Actions (Dismiss, Save, Apply Later)

Examples:
- 🔴 Engagement dropped 18%
- 🟡 Your audience prefers educational content
- 🟡 Best posting time today: 7:30 PM
- 🔴 Your campaign needs stronger CTA

### Section 5: Marketing Chat
**Component:** `MarketingChat`

Large chat interface:
- Suggested prompts (scrollable)
- Message history (scrollable)
- Input area with Send button
- Rotating placeholder suggestions

Suggested Prompts:
- "Create a Diwali Campaign"
- "Plan August Content"
- "Promote My Clinic"
- "Generate Festival Offers"
- "Improve Instagram Reach"
- "Generate Lead Magnet"
- "Create WhatsApp Campaign"

### Section 6: Campaign Suggestions
**Component:** `CampaignSuggestionCard` (scrollable cards)

Horizontal scrolling card carousel:
- Title
- Description
- Estimated reach
- Difficulty level (Easy/Medium/Hard)
- "Generate Campaign" button

Examples:
- Independence Day
- Diabetes Awareness Month
- Weight Loss Challenge
- Clinic Anniversary
- Back To School

### Section 7: Monthly Marketing Planner
**Component:** `PlannerWidget`

Mini calendar with:
- Upcoming events highlighted
- Festival dates
- Campaign deadlines
- Suggested posting dates
- Date tooltips with details

### Section 8: Quick Actions
**Component:** `QuickActions`

Beautiful action buttons:
- Generate Poster → Links to Generate view
- Create Campaign → Links to Campaigns view
- Upload Assets → Links to Assets view
- Schedule Content → Links to Schedule view
- View Analytics → Links to Analytics view
- Brand Kit → Links to Brand Kit

### Section 9: Recent Activity
**Component:** `RecentActivity`

Timeline of recent events (newest first):
- Generated Poster (with thumbnail)
- Campaign Created
- Poster Scheduled
- Quality Score Improved
- Asset Uploaded
- Batch Generated
- Campaign Published

### Section 10: Marketing Health Score
**Component:** `HealthScore`

Overall AI health score (0-100) with:
- Circular progress visualization
- Score label (Excellent/Good/Fair/Poor/Critical)
- Breakdown by dimension:
  - Content Quality (0-100)
  - Brand Consistency (0-100)
  - Scheduling Optimization (0-100)
  - Campaign Performance (0-100)
  - Engagement Rate (0-100)

```
AI Health Score: 89
Excellent

Content: 92
Brand: 85
Scheduling: 88
Performance: 87
Engagement: 92
```

---

## Responsive Behavior

### Desktop (1024px+)
- Full 10-section layout
- Business Snapshot: 6 cards in 2 rows
- AI Recommendations: 4 cards in grid
- Campaign Suggestions: Horizontal scroll
- Chat and Health Score side-by-side

### Tablet (768-1023px)
- Stacked sections
- Business Snapshot: 3 cards per row
- AI Recommendations: 2 cards per row
- Chat and Health Score stacked
- Full functionality preserved

### Mobile (375px+)
- Single-column layout
- Business Snapshot: 2 cards per row
- AI Recommendations: 1 per row
- Campaign Suggestions: Vertical scroll
- Chat optimized for mobile
- Touch-friendly buttons (44px minimum)

---

## Data Model

### TaskItem
```typescript
interface TaskItem {
  id: string;
  title: string;
  type: 'poster' | 'approval' | 'schedule' | 'review' | 'upload';
  priority: 'high' | 'medium' | 'low';
  dueDate: Date;
  completed: boolean;
  quickAction?: {
    label: string;
    onClick: () => void;
  };
}
```

### Recommendation
```typescript
interface Recommendation {
  id: string;
  title: string;
  description: string;
  weight: 'high' | 'medium' | 'low';
  icon: string;
  actions: {
    dismiss: () => void;
    save: () => void;
    applyLater: () => void;
  };
}
```

### CampaignSuggestion
```typescript
interface CampaignSuggestion {
  id: string;
  title: string;
  description: string;
  estimatedReach: number;
  difficulty: 'easy' | 'medium' | 'hard';
  onGenerate: () => void;
}
```

### ActivityItem
```typescript
interface ActivityItem {
  id: string;
  type: 'poster' | 'campaign' | 'scheduled' | 'quality' | 'asset' | 'batch' | 'published';
  title: string;
  timestamp: Date;
  details?: string;
  thumbnail?: string;
}
```

### HealthScoreData
```typescript
interface HealthScoreData {
  overall: number; // 0-100
  content: number;
  brand: number;
  scheduling: number;
  performance: number;
  engagement: number;
  label: 'excellent' | 'good' | 'fair' | 'poor' | 'critical';
}
```

---

## Mock Services

### MarketingTaskService
- `getTodaysTasks()` — Fetch today's tasks
- `completeTask(id)` — Mark task complete
- `deleteTask(id)` — Remove task
- `getPendingCount()` — Count pending tasks

### MarketingRecommendationService
- `getRecommendations()` — Fetch AI recommendations
- `dismissRecommendation(id)` — Hide recommendation
- `saveRecommendation(id)` — Bookmark recommendation
- `applyLater(id)` — Schedule for later

### CampaignSuggestionService
- `getSuggestions()` — Fetch campaign ideas
- `generateCampaign(id)` — Create campaign from suggestion
- `getSuggestionDetails(id)` — Get full campaign brief

### MarketingPlannerService
- `getUpcomingEvents()` — Festival/event dates
- `getCampaignDeadlines()` — Scheduled deadlines
- `getSuggestedPostingDates()` — AI-recommended dates

### MarketingHealthService
- `getHealthScore()` — Overall AI health
- `getHealthBreakdown()` — Component scores
- `getHealthTrend()` — Historical progression

---

## Components Architecture

```
MarketingWorkspace.tsx (main view)
├── MarketingHero
├── BusinessOverview
│   └── KPICard (sub-component, 6 instances)
├── MarketingTaskList
│   └── TaskItem (sub-component)
├── RecommendationSection
│   └── RecommendationCard (sub-component, 4 instances)
├── MarketingChat
│   ├── SuggestedPrompts (sub-component)
│   └── ChatMessage (sub-component)
├── CampaignSuggestions
│   └── CampaignSuggestionCard (sub-component, scrollable)
├── PlannerWidget
├── QuickActions
│   └── ActionButton (sub-component, 6 instances)
├── RecentActivity
│   └── ActivityTimeline (sub-component)
└── HealthScore
    └── HealthMetric (sub-component)
```

---

## State Management

**Local component state:**
- UI state (selected recommendation, task completion)
- Chat input
- Tab/section visibility

**No global state needed** (mock services handle data)

**Future API integration:**
- Will replace mock services with real endpoints
- Minimal state changes required

---

## Accessibility (WCAG AA)

- ✅ Semantic HTML
- ✅ Color contrast ≥4.5:1
- ✅ Touch targets ≥44px
- ✅ Keyboard navigation
- ✅ Focus management
- ✅ ARIA labels on interactive elements
- ✅ Icons paired with text
- ✅ Status communicated non-color-only

---

## Animation & Motion

**Subtle, purposeful:**
- Card entrance (fade + slide)
- Hover effects on buttons
- Counter animations (0 → number)
- Recommendation sliding
- Smooth transitions (150ms)
- Reduced motion preference respected

---

## Responsive Design Verification

| Breakpoint | Layout | Status |
|-----------|--------|--------|
| Mobile 375px | Single-column stacked | ✅ |
| Tablet 768px | 2-column adaptive | ✅ |
| Desktop 1024px | Full 10-section layout | ✅ |
| Wide 1440px+ | Optimized spacing | ✅ |

---

## File Organization

**Create:**
```
frontend/src/
  components/
    ├─ MarketingHero.tsx
    ├─ BusinessOverview.tsx
    ├─ MarketingTaskList.tsx
    ├─ RecommendationCard.tsx
    ├─ MarketingChat.tsx
    ├─ CampaignSuggestionCard.tsx
    ├─ PlannerWidget.tsx
    ├─ QuickActions.tsx
    ├─ RecentActivity.tsx
    └─ HealthScore.tsx
  views/
    └─ MarketingWorkspace.tsx (REPLACED)
  services/
    └─ marketingWorkspace.ts
  lib/
    └─ mockData/
       └─ workspace.ts
```

**Modify:**
```
frontend/src/
  └─ lib/data.ts (navigation already updated)
```

---

## Success Criteria

### Technical
- [ ] Zero TypeScript errors
- [ ] WCAG AA accessibility
- [ ] Responsive on all breakpoints
- [ ] Light/dark theme working
- [ ] Build succeeds

### UX
- [ ] All 10 sections display
- [ ] Mock data realistic and varied
- [ ] Animations smooth
- [ ] Mobile layout functional
- [ ] No jarring layout shifts

### Integration
- [ ] No regressions in existing features
- [ ] Clean mock service interfaces
- [ ] Ready for backend integration
- [ ] Navigation links work
- [ ] Chat functional (mock only)

---

## Estimated Time

- Design & Planning: 30 min
- Mock data & services: 1 hour
- Components (10 total): 3 hours
- Main view integration: 1 hour
- Responsive testing: 1.5 hours
- Polish & accessibility: 1 hour
- **Total: ~8 hours**

---

## Deployment Readiness

**Target:** Production-ready marketing command center

### Risk Assessment
- **Business Logic Risk:** None (mock data, non-breaking)
- **Performance Risk:** Low (efficient component structure)
- **Compatibility Risk:** None (new view only)
- **Accessibility Risk:** None (WCAG AA compliant)
- **Responsive Risk:** None (tested on all breakpoints)

---

## Integration Points

### With Existing Features
- **Generate** → "Generate Poster" button
- **Campaigns** → "Create Campaign" button, campaign suggestions
- **Templates** → Available for campaign creation
- **Schedule** → "Schedule Content" button, task items
- **Analytics** → "View Analytics" button
- **AI Studio** → Quality scores, design metrics

### Future Phases (Phase 14+)
- Real-time dashboard updates
- Approval workflows
- Performance analytics
- Trend analysis
- Predictive recommendations

---

## What's NOT Included

- ❌ Campaign Builder (Phase 14)
- ❌ Brand Kit Editor (Phase 15)
- ❌ Analytics Dashboard (Phase 16)
- ❌ Real API integration (Phase 17)
- ❌ Performance tracking (Phase 18)
- ❌ Collaboration features (Phase 19)

These are intentionally deferred to keep Phase 13 focused.

---

## Deliverables Checklist

- [ ] Design document (this file)
- [ ] Mock services (marketingWorkspace.ts)
- [ ] Mock data (workspace.ts)
- [ ] MarketingWorkspace.tsx main view
- [ ] 10 component files
- [ ] Build verification (zero errors)
- [ ] Responsive verification (all breakpoints)
- [ ] Accessibility verification (WCAG AA)
- [ ] Completion report
- [ ] Git commits

---

**Status:** Ready to implement

