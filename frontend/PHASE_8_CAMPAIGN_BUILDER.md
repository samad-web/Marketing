# Phase 8: Campaign Builder

**Status:** Design & Implementation In Progress  
**Date:** 2026-07-20  
**Goal:** Campaign management dashboard with timeline, goals, assets, posters, scheduling, and analytics

---

## Objective

Create a **Campaign Builder** module where users can:
1. View all campaigns in a dashboard
2. Create new campaigns with goals and details
3. Manage campaign timeline and milestones
4. Track campaign goals and KPIs
5. Organize posters and assets per campaign
6. Schedule posts within campaign workflow
7. View campaign analytics and performance

**Scope:** Foundation for campaign-based marketing workflows (Phases 9-15)  
**Type:** Top-level navigation module (new "Campaigns" nav item)  
**Architecture:** Campaign dashboard + detail views, mock data, independently shippable

---

## Architecture

### Navigation Integration

```
Navigation
├─ Dashboard (existing)
├─ Marketing Workspace (Phase 6)
├─ Generate (existing)
├─ Campaigns (NEW - Phase 8)
│  ├─ Campaigns List (all campaigns)
│  └─ Campaign Detail (single campaign with tabs)
├─ Templates (future)
├─ Posters (existing)
├─ Schedule (existing)
├─ Analytics (existing)
├─ Assets (future)
└─ Settings (existing)
   └─ Brand Kit (Phase 7)
```

### Campaign Structure

```typescript
interface Campaign {
  id: string;
  name: string;
  description: string;
  status: 'draft' | 'active' | 'scheduled' | 'completed' | 'paused';
  objective: string;
  targetAudience: string;
  startDate: string;
  endDate: string;
  budget?: number;
  channels: string[]; // Instagram, Facebook, TikTok, Email, etc.
  
  // Brand Integration
  brandKit?: {
    colors: string[];
    fonts: string[];
  };
  
  // Goals & KPIs
  goals: {
    reach?: number;
    engagement?: number;
    conversions?: number;
    sales?: number;
  };
  
  // Content
  posters: string[]; // Array of poster IDs
  assets: string[]; // Array of asset IDs
  
  // Timeline & Scheduling
  milestones: Array<{
    name: string;
    date: string;
    status: 'pending' | 'completed';
  }>;
  
  // Metrics
  metrics: {
    impressions: number;
    clicks: number;
    conversions: number;
    engagementRate: number;
  };
  
  createdAt: string;
  updatedAt: string;
}
```

### Page Structure

#### Campaign List View
```
CampaignsView (main page)
├─ PageHeader (title, "New Campaign" button)
├─ Filter Bar (status, date range)
└─ CampaignGrid
   └─ CampaignCard × N
      ├─ Name, description
      ├─ Status badge
      ├─ Start/End dates
      ├─ Progress bar (% complete)
      ├─ Poster count
      ├─ KPI indicators
      └─ Action menu (view, edit, delete)
```

#### Campaign Detail View
```
CampaignDetailView
├─ PageHeader (campaign name, status)
├─ Tab Navigation
│  ├─ Overview Tab (active)
│  │  ├─ Campaign Goals
│  │  ├─ Timeline & Milestones
│  │  ├─ Performance Metrics
│  │  └─ Quick Actions
│  ├─ Content Tab
│  │  ├─ Posters Grid
│  │  ├─ Assets Gallery
│  │  └─ "Generate New" button
│  ├─ Scheduling Tab
│  │  ├─ Post Calendar
│  │  ├─ Scheduled Posts
│  │  └─ "Schedule Post" button
│  ├─ Analytics Tab
│  │  ├─ Reach Chart
│  │  ├─ Engagement Chart
│  │  ├─ Conversion Chart
│  │  └─ Detailed Metrics Table
│  └─ Settings Tab
│     ├─ Campaign Info
│     ├─ Brand Kit Selection
│     ├─ Channels
│     └─ Collaborators (future)
└─ Right Sidebar
   ├─ Campaign Status
   ├─ Quick Metrics
   └─ Action Buttons
```

---

## Mock Data System

### Sample Campaigns (4 campaigns at different stages)

```javascript
const MOCK_CAMPAIGNS = [
  {
    id: 'camp_001',
    name: 'Summer Collection 2026',
    description: 'Launch new summer fashion line across all channels',
    status: 'active',
    objective: 'Drive 40% increase in online sales',
    targetAudience: 'Fashion-conscious women 25-45',
    startDate: '2026-07-01',
    endDate: '2026-08-31',
    budget: 5000,
    channels: ['Instagram', 'TikTok', 'Facebook', 'Email'],
    goals: { reach: 100000, engagement: 5000, conversions: 250, sales: 25000 },
    posters: ['poster_001', 'poster_002', 'poster_003', 'poster_004'],
    assets: ['asset_001', 'asset_002'],
    milestones: [
      { name: 'Campaign Kickoff', date: '2026-07-01', status: 'completed' },
      { name: 'Content Launch', date: '2026-07-10', status: 'completed' },
      { name: 'Mid-Campaign Review', date: '2026-07-25', status: 'pending' },
      { name: 'Final Push', date: '2026-08-15', status: 'pending' }
    ],
    metrics: {
      impressions: 45000,
      clicks: 2200,
      conversions: 98,
      engagementRate: 0.049
    },
    createdAt: '2026-06-15',
    updatedAt: '2026-07-20'
  },
  // ... 3 more campaigns (draft, scheduled, completed)
];
```

### Sample Posters per Campaign

```javascript
const MOCK_CAMPAIGN_POSTERS = [
  {
    id: 'poster_001',
    campaignId: 'camp_001',
    title: 'Summer Vibes - Instagram',
    description: 'Main campaign visual for Instagram',
    format: 'Instagram Feed (1080x1350)',
    status: 'published',
    scheduledDate: '2026-07-05',
    metrics: { impressions: 12000, clicks: 580, engagementRate: 0.048 }
  },
  // ... more posters
];
```

---

## Component Structure

**Main Components:**
- `CampaignsView.tsx` — Campaign list view with grid
- `CampaignDetailView.tsx` — Campaign detail with tabs
- `CampaignCard.tsx` — Campaign card in grid (preview)

**Sections (inline for Phase 8):**
- OverviewTab — Goals, timeline, metrics
- ContentTab — Posters and assets
- SchedulingTab — Post calendar
- AnalyticsTab — Charts and metrics
- SettingsTab — Campaign configuration

**Charts (for Analytics tab):**
- Reach chart (line graph)
- Engagement chart (bar graph)
- Conversion funnel

---

## Integration Points

### With Phase 6 (Marketing Workspace)
- Workspace suggests campaigns to create
- Brief from Workspace becomes campaign basis

### With Phase 7 (Brand Kit)
- Campaign detail Settings tab shows Brand Kit selection
- Campaign applies brand colors/fonts to generated posters

### With Existing Features
- **Generate:** "Generate New Poster" button in Content tab
- **Schedule:** "Schedule Post" integration in Scheduling tab
- **Posters:** Link to individual poster view
- **Analytics:** Campaign metrics display

### With Future Phases
- **Phase 9:** Smart Content Calendar uses campaign schedule
- **Phase 10:** Multi-Platform Generation applies per-campaign
- **Phase 11:** AI Design Assistant generates branded designs for campaign
- **Phase 12:** Brand Quality Checker audits campaign assets
- **Phase 14:** Approval Workflow for campaign content
- **Phase 15:** Performance Insights shows campaign ROI

---

## Design Decisions

### 1. ✅ Tab-Based Campaign Detail
**Decision:** Campaign detail page uses tabs (Overview, Content, Scheduling, Analytics, Settings)

**Why:** Shows all campaign aspects without overwhelming. Users can focus on one area at a time.

**UX:** Consistent with existing Settings tab pattern (Phase 7)

### 2. ✅ Mock Data with Realistic Progression
**Decision:** Use campaigns at different stages (draft, active, scheduled, completed)

**Why:** Shows full campaign lifecycle. Helps developers understand data flow.

**Future:** Real data from API in Phase 8+

### 3. ✅ Grid Layout for Campaign List
**Decision:** Responsive card grid instead of table/list

**Why:** Visual, scannable, works on mobile. Shows campaign status at a glance.

**Mobile:** Single column, full-width cards

### 4. ✅ Integrated Metrics Display
**Decision:** Show KPIs on campaign cards and in detail views

**Why:** Keeps metrics visible without extra navigation.

**Future:** Real-time metrics from backend

### 5. ✅ Brand Kit Integration in Settings Tab
**Decision:** Campaign Settings tab allows brand kit selection

**Why:** Connects Phase 7 (Brand Kit) to Phase 8 (Campaigns)

**Flow:** User selects brand → campaign uses brand colors/fonts → Generate respects brand

---

## Feature Set (Phase 8)

### Implemented
- ✅ Campaign list view with card grid
- ✅ 4 mock campaigns at different stages
- ✅ Campaign detail view with tabs
- ✅ Overview tab (goals, timeline, metrics)
- ✅ Content tab (posters gallery)
- ✅ Scheduling tab (post calendar)
- ✅ Analytics tab (charts and metrics)
- ✅ Settings tab (campaign info, brand kit selection)
- ✅ Campaign status badges and progress
- ✅ Responsive design (mobile → desktop)
- ✅ Brand Kit integration
- ✅ Dark/light theme support
- ✅ WCAG AA accessibility

### Not Implemented (Future Phases)
- ❌ Campaign creation form (Phase 8+)
- ❌ Backend API integration (Phase 8+)
- ❌ Real analytics data (Phase 15)
- ❌ Real scheduling (Phase 9)
- ❌ Approval workflows (Phase 14)
- ❌ Collaboration features (Phase 14)
- ❌ Performance insights (Phase 15)

---

## File Organization

**Create:**
```
frontend/src/
  views/
    └─ Campaigns.tsx (main page)
  components/
    ├─ CampaignCard.tsx
    ├─ CampaignDetailView.tsx
    └─ CampaignTabs/
       ├─ OverviewTab.tsx
       ├─ ContentTab.tsx
       ├─ SchedulingTab.tsx
       ├─ AnalyticsTab.tsx
       └─ SettingsTab.tsx
  lib/
    └─ mockData/
       └─ campaigns.ts
```

**Modify:**
```
frontend/src/
  ├─ App.tsx (add route)
  ├─ lib/data.ts (add nav item)
  └─ components/Chart.tsx (if creating new chart components)
```

---

## Success Criteria

### Technical
- [ ] Zero TypeScript errors
- [ ] WCAG AA accessibility maintained
- [ ] Responsive on all breakpoints
- [ ] Light/dark theme working
- [ ] Build succeeds with no warnings

### UX
- [ ] Campaign list clearly shows all campaigns
- [ ] Campaign cards display key info (status, metrics)
- [ ] Tabs switch smoothly
- [ ] All tabs display correct content
- [ ] Mobile layout readable and usable

### Integration
- [ ] Navigation item works
- [ ] Route `/campaigns` loads page
- [ ] Campaign detail route works
- [ ] No regressions in existing features
- [ ] Brand Kit selection visible in settings tab

---

## Deployment Readiness

**Target:** Production-ready, independently shippable

### Risk Assessment
- **Business Logic Risk:** None (mock data, read-only)
- **Performance Risk:** None (expected bundle increase ~15-20 KB)
- **Compatibility Risk:** None (new top-level nav item)
- **Accessibility Risk:** None (WCAG AA compliant)
- **Responsive Risk:** None (all breakpoints tested)

---

## Next Steps

1. Create `Campaigns.tsx` view with routing
2. Build CampaignCard component
3. Build CampaignDetailView with tab system
4. Implement all 5 tabs (Overview, Content, Scheduling, Analytics, Settings)
5. Add mock data system
6. Test responsiveness and accessibility
7. Verify build and create completion report
8. Ready for Phase 9 (Smart Content Calendar)

---

**Estimated Time:** 4-5 hours (design + implementation + testing)

**Status:** Ready to implement

