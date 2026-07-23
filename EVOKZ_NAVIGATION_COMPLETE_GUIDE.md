# EVOKZ Platform — Complete Navigation Guide

**Document Version:** 1.0  
**Last Updated:** 2026-07-21  
**Platforms:** Frontend (React + Vite + TypeScript)

---

## Table of Contents

1. **Workspace Section** (Always Expanded)
   - Dashboard
   - Overview
   - Marketing Workspace

2. **Create Section** (Always Expanded)
   - Campaigns
   - AI Studio
   - Inspirations

3. **Content Section** (Always Expanded)
   - Generate
   - Posters
   - Templates
   - Sheet (Ops)
   - Schedule

4. **Administration Section** (Collapsed by Default)
   - Settings (Ops)
   - Logs (Ops)

5. **Organization Section** (Always Visible)
   - Global Admin
   - System Health

---

---

# WORKSPACE SECTION

## 1. Dashboard (ClientDashboard.tsx)

### Purpose
Per-client dashboard opened from Global admin. Displays KPIs, integration status, quick access to workspace tools, upcoming scheduled sends, and activity logs.

### Key Features
- Client KPIs overview
- Connection status to all integrations
- Quick navigation links
- Upcoming sends preview
- Recent activity logs

---

### Sections Breakdown

#### 🔢 KPIs Grid
**Type:** Grid Layout (4 columns, auto-fit)

| Element | Type | Label | Action | Properties |
|---------|------|-------|--------|-----------|
| KPI Card | Display | Poster sets | Shows overview.setCount | accent: clientColor() |
| KPI Card | Display | Posters | Shows overview.posterCount | Static styling |
| KPI Card | Display | Generating | Shows queue.generate sum | accent: var(--queued) |
| KPI Card | Display | Sending queue | Shows queue.dispatch sum | accent: var(--brand) |

**Data Source:** `Api.stats()`, `Api.overview(cid)`

---

#### 🔗 Connections Card
**Type:** Status Grid (4 columns)

| Element | Type | Label | Status | Description |
|---------|------|-------|--------|-------------|
| WhatsApp | Status Badge | WhatsApp | ok: !!client.phone | Shows phone number or "No number" |
| Google Sheet | Status Badge | Sheet | ok: !!client.sheetId | Shows "Connected" or "Not set" |
| Google Drive | Status Badge | Drive | ok: !!client.driveFolderId | Shows "Connected" or "Not set" |
| Evolution | Status Badge | Evolution | ok: !!client.evolutionInstance | Shows instance name or "Default" |

**Visual:** Each integration shows a check (✓) or cross (✗) icon in colored circle
- ✓ Green circle for connected
- ✗ Red circle for disconnected

---

#### 🚀 Workspace Quick Links
**Type:** Clickable Card Grid (5 columns, 180px min-width)

| Button | Action | Icon | Description |
|--------|--------|------|-------------|
| Sheet | navigate('/sheet') | sheet | Plan poster concepts |
| Posters | navigate('/posters') | images | View generated sets |
| Schedule | navigate('/schedule') | calendar | Upcoming sends |
| AI Studio | navigate('/ai') | sparkles | Generate with AI |
| Settings | navigate('/settings') | cog | Client details & config |

**Style:** Accent color background (brand color), hover effect on click

---

#### 📅 Upcoming Sends Card
**Type:** List/Table

| Column | Type | Data | Display |
|--------|------|------|---------|
| Headline | Text | set.headline | Truncated main text |
| Schedule | Timestamp | nextFireAt OR scheduledFor | Formatted date/time + frequency |
| Status | Badge | set.status | Color-coded status pill |
| Send Now | Button | posterId | Queues for immediate dispatch |

**Features:**
- Shows next 5-10 upcoming scheduled posts
- "Send now" button disabled if no posters available
- Link to full Schedule page in card header

---

#### 📊 Recent Sends Card
**Type:** List/Table

**Columns:**
- Timestamp (fmtDateTime)
- Phone number (E.164 format)
- Format name
- Status (sent/queued/failed)
- Error message (if applicable)

**Shows:** Latest 6 dispatch attempts
**Link:** "Logs" button navigates to `/logs` for full history

---

#### 🔄 Recent Syncs Card
**Type:** List/Table

**Displays:**
- Sync timestamp
- Rows added/updated/skipped counts (e.g., "+5 ~2 ⤳1")
- Status (success/partial/failed)
- Error message (if any)

**Shows:** Latest 6 sync operations

---

### Buttons & Actions

| Button | Location | Action | Callback |
|--------|----------|--------|----------|
| Settings | Header (primary) | Opens client settings | navigate('/settings') |
| Refresh | Header (secondary) | Refetch all data | calls refreshAll() |
| Send now | Upcoming Sends | Queue for WhatsApp | Api.sendNow(cid, poster.id); toast |
| Logs | Card header link | View full logs | navigate('/logs') |
| Schedule | Card header link | View calendar | navigate('/schedule') |

---

### No Client State

If no client is selected:
- Shows empty state message: "Pick a client from Global admin to open its dashboard."
- Button: "Go to clients" → navigate('/admin')

---

---

## 2. Overview (Overview.tsx)

### Purpose
Global dashboard showing all clients at once, organization-wide KPIs, clients hub with quick access, and selected client's upcoming sends.

### Key Features
- Multi-client overview
- Client hub with quick open
- Selected client's next sends
- Organization KPIs (total clients, generating queue, sending queue)

---

### Sections Breakdown

#### 🎯 Overall KPIs Grid
**Type:** Grid (4 columns)

| KPI | Value | Accent | Source |
|-----|-------|--------|--------|
| Clients | clients.length | #1D4ED8 (blue) | Local state |
| Client poster sets | overview.setCount | clientColor(client.slug) | Api.overview(client.id) |
| Generating | queue.generate sum | var(--queued) | Api.stats() |
| Sending queue | queue.dispatch sum | var(--brand) | Api.stats() |

**Note:** Loading skeletons shown during fetch

---

#### 🏢 Clients Hub
**Type:** Grid of Interactive Cards (minmax 240px, 1fr)

**Per Client Card:**
- Avatar: Colored circle with client initial
- Name: Large bold display
- Phone: Mono font, red if missing
- Integration Pills: Sheet status, Drive status, Timezone
- Open Button: "Open" (primary btn-sm)
- Settings Button: Cog icon (ghost btn-sm)

**Visual State:**
- Selected client: Brand-colored border
- Hover: Subtle shadow/background change

**Buttons:**
- **Open:** `setClient(cl); navigate('/sheet')`
- **Settings:** `setClient(cl); navigate('/settings')`

---

#### 🔄 Upcoming Sends (for Selected Client)
**Type:** List/Card

**Displays:**
- Headline (campaign name)
- Scheduled date/time + frequency
- Status badge
- Send now button

**Link:** "Schedule" button navigates to `/schedule`

---

### Header Actions

| Button | Type | Action |
|--------|------|--------|
| New client | primary (Admin only) | Opens NewClientModal |
| Refresh | secondary | Refetch all data |

---

### Data Flow

```
1. Page Load
   ├─ Api.stats() → KPIs
   ├─ Fetch all clients
   └─ If client selected:
      ├─ Api.overview(client.id)
      └─ Api.getSchedule(client.id)

2. Client Selection
   └─ Refetch overview + schedule for new client
```

---

---

## 3. Marketing Workspace (MarketingWorkspace.tsx)

### Purpose
AI-powered command center combining business metrics, task management, AI recommendations, campaign suggestions, content planner, and health score monitoring (Phase 13 Implementation).

### Key Features
- Executive dashboard for business growth
- Task management with completion tracking
- AI-generated recommendations
- Campaign ideation engine
- Content calendar planning
- Health score monitoring
- AI marketing copilot chat

---

### Sections Breakdown (10 Components)

#### 1️⃣ Marketing Hero
**Type:** Gradient Card (Full Width)

**Displays:**
- Time-aware greeting (Good Morning/Afternoon/Evening) + emoji
- Business name
- Current marketing goal
- Campaign progress bar (percentage)
- Today's priority task with icon

**Props:** businessName, currentGoal, campaignProgress (0-100), todayPriority

**Styling:** Gradient background (card-background → card-hover), min-height 180px

---

#### 2️⃣ Business Overview
**Type:** KPI Grid (6 columns, auto-fit minmax 200px)

**Displays:** 6 Business Metrics
- Reach (followers/subscribers)
- Engagement rate
- Content quality score
- Conversion rate
- Revenue/Sales target
- Growth trend

**Per Metric Card:**
- Label (bold)
- Value (large number)
- Unit (followers, %, $)
- Trend indicator (↑ green, ↓ red, → neutral)
- Trend percentage

**Data Source:** `BusinessOverviewService.getMetrics()`

---

#### 3️⃣ Today's Tasks
**Type:** Card with Task List

**Task Item:**
- Checkbox (completion toggle)
- Task icon (poster, approval, schedule, review, upload)
- Task title
- Due time (relative: due in 2h, today, overdue)
- Priority badge (high/medium/low) with color coding

**Sorting:** High → Medium → Low priority

**Events:**
- **onClick checkbox:** `MarketingTaskService.completeTask(id)` → toggles completed state

**Data Source:** `MarketingTaskService.getTodaysTasks()` → MOCK_TASKS

---

#### 4️⃣ AI Recommendations
**Type:** Responsive Card Grid (minmax 280px, 1fr)

**Per Recommendation:**
- Recommendation icon
- Title + description
- Weight badge (high/medium/low) with color:
  - High: Red/brand color
  - Medium: Orange/warning
  - Low: Gray/subtle
- Save button (bookmark icon)
- Dismiss button (x icon)

**Events:**
- **onSave:** `MarketingRecommendationService.saveRecommendation(id)`
- **onDismiss:** `MarketingRecommendationService.dismissRecommendation(id)` → removes from list

**Data Source:** `MarketingRecommendationService.getRecommendations()` → MOCK_RECOMMENDATIONS

---

#### 5️⃣ Marketing Chat (Left) & Planner Widget (Right)
**Type:** 2-Column Grid (repeat(auto-fit, minmax 350px, 1fr))

**Marketing Chat Component:**
- Chat header: "Marketing Copilot" + sparkles icon
- Message history display
- Suggested prompts: 7 AI prompt templates
  1. Create a Diwali Campaign
  2. Plan August Content
  3. Promote My Business
  4. Generate Festival Offers
  5. Improve Instagram Reach
  6. Generate Lead Magnet
  7. Create WhatsApp Campaign
- Message input field
- Send button (sparkles icon)

**Planner Widget Component:**
- Monthly calendar view
- Current date highlighted with gold border
- Event indicators (3 mock events shown)
- 7-column grid (Sun-Sat)
- Today marker with brand accent

**Chat Features:**
- User messages: Right-aligned, brand accent background (#D4A574)
- AI messages: Left-aligned, surface background with sparkles avatar
- Auto-scroll to latest message
- Simulate AI response with 600ms delay

---

#### 6️⃣ Campaign Suggestions
**Type:** Responsive Card Grid (minmax 240px, 1fr)

**Per Campaign Card:**
- "Recommended" badge (warm sand color)
- Campaign title + description
- Estimated reach (formatted: 15k, 22k, 50k, etc.)
- Difficulty level (easy/medium/hard) with color coding:
  - Easy: Green
  - Medium: Orange
  - Hard: Red
- "Generate Campaign" button (brand accent button)

**Events:**
- **onGenerate:** `CampaignSuggestionService.generateCampaign(id)` → adds to activities

**Data Source:** `CampaignSuggestionService.getSuggestions()` → MOCK_CAMPAIGN_SUGGESTIONS

---

#### 7️⃣ Quick Actions
**Type:** Responsive Button Grid (repeat(auto-fit, minmax 140px, 1fr))

**6 Default Actions:**
1. Generate Poster (sparkles icon)
2. Create Campaign (briefcase icon)
3. Upload Assets (upload icon)
4. Schedule Content (calendar icon)
5. View Analytics (chart icon)
6. Brand Kit (palette icon)

**Styling:** Icon + label, brand accent hover effect

---

#### 8️⃣ Recent Activity
**Type:** Card with Timeline List

**Activity Types:** 7 categories with icons + colors
- Poster generation (image icon, teal)
- Campaign launch (briefcase icon, brand)
- Content scheduled (calendar icon, blue)
- Quality check (check-circle icon, green)
- Asset upload (upload icon, gray)
- Batch operation (zap icon, yellow)
- Published (send icon, green)

**Per Activity:**
- Type icon + color
- Activity title
- Timestamp (relative: "just now", "5m ago", "2h ago", "3d ago")
- Activity details (format, count, etc.)

**Shows:** Latest 5 activities

**Data Source:** `MarketingActivityService.getRecentActivity(5)` → MOCK_ACTIVITY

---

#### 9️⃣ Health Score
**Type:** Card with Circular Gauge + Breakdown

**Overall Score Display:**
- 100px circular badge with percentage (e.g., "89%")
- Color-coded background:
  - ≥90: Green (Excellent)
  - ≥80: Blue (Very Good)
  - ≥70: Orange (Good)
  - ≥60: Pink (Fair)
  - <60: Red (Needs Improvement)
- Score label (text description)

**Dimension Breakdown:** 4-column grid
- Content Health (progress bar)
- Brand Consistency (progress bar)
- Scheduling Efficiency (progress bar)
- Engagement Rate (progress bar)

Each with:
- Label
- Percentage value
- Color-coded progress bar

**Data Source:** `MarketingHealthService.getHealthScore()` → MOCK_HEALTH_SCORE

---

#### 🔟 Smart Positioning (Layout)
```
Full-width sections (in order):
1. MarketingHero
2. BusinessOverview
3. MarketingTaskList
4. RecommendationCard

Side-by-side section:
5. MarketingChat (left) + PlannerWidget (right)
   Grid: repeat(auto-fit, minmax 350px, 1fr)

Full-width:
6. CampaignSuggestionCard
7. QuickActions

Side-by-side section:
8. RecentActivity (left) + HealthScore (right)
   Grid: repeat(auto-fit, minmax 300px, 1fr)

Spacing: var(--gap) between all sections
```

---

### Loading & Empty States

- **Loading:** Shows "Loading..." text in page
- **No Client:** Empty state with client selection message
- **No Data:** Component-specific empty messages (handled by AsyncBoundary)

---

### API Integrations

```javascript
// Parallel data fetch on mount
Promise.all([
  MarketingTaskService.getTodaysTasks(),
  MarketingRecommendationService.getRecommendations(),
  MarketingHealthService.getHealthScore(),
  MarketingActivityService.getRecentActivity(5),
  BusinessOverviewService.getMetrics()
])
```

All services simulate 300-600ms API delay for development.

---

---

# CREATE SECTION

## 4. Campaigns (Campaigns.tsx)

### Purpose
Campaign management with list view (filterable by status) and detailed campaign view with 5 tabs: overview, content, scheduling, analytics, and settings.

### Key Features
- Campaign lifecycle management
- Status-based filtering
- Multi-format campaign details
- Goal tracking and analytics
- Campaign settings and brand kit

---

### Sections Breakdown

#### 📋 Campaign List Header
**Type:** Page Header

**Elements:**
- Title: "Campaigns"
- Description: Subtitle
- Button: "New Campaign" (primary, plus icon)

---

#### 🔍 Status Filter
**Type:** Segmented Button Group

**Filter Options:**
- All (shows all campaigns)
- Active (status: active)
- Draft (status: draft)
- Scheduled (status: scheduled)
- Completed (status: completed)
- Paused (status: paused)

**Action:** `setStatusFilter(status)` → filters MOCK_CAMPAIGNS array

---

#### 📇 Campaign Cards Grid
**Type:** Responsive Grid (minmax 280px, 1fr)

**Per Campaign Card:**
- Campaign name (bold, large)
- Description (truncated, ink-3 color)
- Status badge (color-coded)
- Progress bar (percentage filled)
- Metrics pills:
  - Reach: {number}K
  - Engagement: {percentage}%
  - Channels: 3 (multi-channel)
  - Posters: {count}
- Click to navigate: `/campaigns/{campaign.id}`

---

#### 🎯 Campaign Detail - Overview Tab

**KPIs (4 columns):**

| KPI | Value | Display |
|-----|-------|---------|
| Target Reach | campaign.goals.reach | Formatted (e.g., 50K) |
| Engagement Target | campaign.goals.engagement | Percentage (e.g., 5.2%) |
| Conversion Target | campaign.goals.conversions | Count (e.g., 120) |
| Revenue Target | campaign.goals.sales | Formatted (e.g., $15K) |

**Timeline & Milestones (List):**
- Milestone icon + status
- Milestone title
- Milestone date
- Status: Complete / In Progress / Pending

**Performance Metrics (Pills):**
- Impressions: {count}
- Clicks: {count}
- Conversions: {count}
- Engagement Rate: {percentage}%

---

#### 🖼️ Campaign Detail - Content Tab

**Type:** Card Grid

**Poster Cards:**
- Thumbnail preview
- Poster title
- Format (e.g., "Instagram Post", "LinkedIn Ad")
- Status badge

**Buttons:**
- "Generate New Poster" (dashed button style, plus icon)

---

#### 📅 Campaign Detail - Scheduling Tab

**Type:** Card

**Scheduled Posts List:**
- Calendar icon + date
- Post title
- Scheduled time
- Status badge

**Buttons:**
- "Schedule Existing Post" (secondary)
- "Create & Schedule New" (secondary)

---

#### 📊 Campaign Detail - Analytics Tab

**Type:** Grid + Table

**Chart Placeholders (3 sections, 200px height each):**
1. Reach Trend (line chart area)
2. Engagement Trend (line chart area)
3. Conversion Funnel (funnel chart area)

**Detailed Metrics Table:**

| Column | Data |
|--------|------|
| Channel | Instagram, LinkedIn, Facebook, etc. |
| Impressions | {count} |
| Clicks | {count} |
| CTR | {percentage}% |
| Conversions | {count} |

---

#### ⚙️ Campaign Detail - Settings Tab

**Type:** Card Form (Read-Only Display)

**Fields:**
- Campaign Name (text input, readOnly)
- Description (textarea, readOnly)
- Objective (text input, readOnly)
- Target Audience (text input, readOnly)
- Button: "Change (Brand Kit)" (secondary btn-sm)

**Channels Display:**
- Pills showing: Instagram, LinkedIn, Facebook, Twitter, WhatsApp, TikTok (selected channels)

---

---

## 5. AI Studio (AiStudio.tsx)

### Purpose
Generate posters from text prompts using OpenAI Images API. Includes prompt builder, format selection, scheduling, result display, and sidebar with AI assistant and quality checker.

### Key Features
- Text-to-image poster generation
- Multiple format selection
- Prompt examples and import from Sheet
- Scheduling options
- Quality assessment
- AI guidance sidebar

---

### Sections Breakdown

#### ⚠️ AI Configuration Alert
**Type:** Alert Card (if !aiReady)

**Message:** "AI not configured"
**Instructions:** "Add OPENAI_API_KEY to backend/.env to enable OpenAI poster generation"

---

#### ✍️ Prompt Builder Card
**Type:** Card

**Elements:**

| Element | Type | Action | Properties |
|---------|------|--------|-----------|
| Prompt | textarea | setPrompt(value) | rows: 5, placeholder with example |
| Example 1 | button | setPrompt(PROMPT_TIPS[0]) | ghost btn-sm, sparkles icon |
| Example 2 | button | setPrompt(PROMPT_TIPS[1]) | ghost btn-sm, sparkles icon |
| Example 3 | button | setPrompt(PROMPT_TIPS[2]) | ghost btn-sm, sparkles icon |
| Import from Sheet | button | opens SheetImportModal | ghost btn-sm, sheet icon |

**Example Prompts:**
- "Modern, minimalist design with bold typography and vibrant colors for tech product launch"
- "Cozy, warm aesthetic featuring handmade elements and natural textures for organic brand"
- "Bold, energetic design with dynamic shapes and bright gradients for youth-focused campaign"

---

#### 🎨 Formats Card
**Type:** Card with Grid Selection

**Selection Controls:**
- Button: "Defaults" (ghost btn-sm) - selects default formats
- Button: "Clear" (ghost btn-sm, shows if selected.length > 0)
- Display: "{selected.length} selected" (brand colored)

**Format Grid:**
- FormatGrid component (custom)
- Toggles: Instagram, LinkedIn, Facebook, Twitter, WhatsApp, TikTok, etc.
- Shows dimensions for each format
- Visual toggle on/off

---

#### 💬 Send & Schedule Card
**Type:** Card with Conditional Inputs

| Field | Type | Condition | Properties |
|-------|------|-----------|-----------|
| Caption | textarea | Always | rows: 2, emoji example |
| Schedule? | checkbox | Always | Toggle for scheduling |
| Date | input | if scheduleOn | type: date |
| Time | input | if scheduleOn | type: time, default 09:00 |
| Repeat | select | if scheduleOn | Options: once, daily, weekly, monthly, yearly |

---

#### 🚀 Generate Button
**Type:** Button with Error Display

**Elements:**
- Error message display (red color, if err set)
- Generate button (primary, large 46px height)
  - Disabled if: busy || !aiReady
  - Icon: sparkles
  - Text: "Generate poster"

---

#### ✅ Result Card
**Type:** Card (appears after generation)

**States:**
1. Loading: Spinner + status text ("Generating poster {x}/{y}...")
2. Success: Poster grid

**Result Grid:**
- Maps result.posters array
- Per poster:
  - Preview image
  - Format name
  - Dimensions (e.g., "1080×1350")

**Action Buttons:**
- "New poster" (ghost, refresh icon) → clears result and prompt
- "Schedule" (ghost, calendar icon) → navigate('/schedule')
- "Send now" (primary, send icon) → Api.sendNow()

---

#### 📌 Sidebar (AI Assistant & Quality)
**Type:** Two-Tab Sidebar

**Tab Buttons:**
- "Assistant" (sparkles icon, toggles active)
- "Quality" (check-circle icon, toggles active)

**Tab 1 - AI Assistant:**
- AIAssistantSidebar component
- Provides guidance on prompt quality
- Suggestions for improvement

**Tab 2 - Quality Checker:**
- QualityChecker component
- Analyzes generated poster
- Scores for: clarity, brand alignment, composition, text readability

---

### Data Sources & APIs

```javascript
Api.formats() → available formats
Api.stats() → AI configuration status
Api.aiGenerate(clientId, {
  prompt,
  formatIds: [selected format IDs],
  caption,
  scheduledFor, // optional
  frequency     // optional
}) → returns PosterSetDTO
Api.sendNow(clientId, posterId) → queues for dispatch
```

---

---

## 6. Inspirations (Inspirations.tsx)

### Purpose
Reference-image libraries (fields) for image-to-image poster generation. Two tabs: Generate (using inspiration field) and Manage library (create/edit fields and upload reference images).

### Key Features
- Image-to-image generation
- Inspiration field management
- Reference image library
- Batch image upload
- Style prompt presets

---

### Sections Breakdown

#### 🔄 Tab Navigation
**Type:** Segmented Button Group

| Tab | Action | Icon | Purpose |
|-----|--------|------|---------|
| Generate | setTab('generate') | sparkles | Use inspiration field for generation |
| Manage library | setTab('library') | layers | Create/edit fields & upload images |

---

#### Generate Tab

##### 🎯 Inspiration Field Selector
**Type:** Card + Select

| Element | Type | Action |
|---------|------|--------|
| Field select | select | setCategoryId(e.target.value) |
| Field info | display | Shows imageCount + description |
| Warning | alert | Shows if no reference images |

---

##### ✍️ Prompt & Formats
**Type:** Card Form

| Field | Type | Action | Properties |
|-------|------|--------|-----------|
| Prompt | textarea | setPrompt(value) | rows: 5, example placeholder |
| Hint text | display | Info | Shows field images auto-combined |
| Format grid | grid | selection | FormatGrid component |
| Defaults button | button | setSelected(defaults) | ghost btn-sm |
| Clear button | button | setSelected([]) | ghost btn-sm |
| Selected count | display | Info | Shows "{count} selected" |
| Caption | textarea | setCaption(value) | rows: 2 |
| Schedule? | checkbox | setScheduleOn(value) | Toggle |
| Date | input | setDate(value) | if scheduleOn |
| Time | input | setTime(value) | if scheduleOn |
| Repeat | select | setFrequency(value) | if scheduleOn |

---

##### 📊 Result Card
**Type:** Card (appears after generation)

**States:**
1. **Loading:** Spinner + status text
2. **Success:** Poster grid

**Per Poster:**
- Preview image
- Format name
- Dimensions

**Buttons:**
- "New poster" (ghost, refresh) → resets
- "Schedule" (ghost, calendar) → navigate('/schedule')
- "Send now" (primary, send) → Api.sendNow()

---

#### Manage Library Tab

##### 📁 Fields List
**Type:** Card + Sidebar

**Controls:**
- Button: "New" (ghost btn-sm, plus icon)

**New Field Form (if creating):**
- Input: "Field name" (autofocus, lowercase)
- Input: "Description" (optional)
- Textarea: "Style prompt" (optional, prepended to every generation)
- Button: "Create" (primary btn-sm, check icon)
- Button: "Cancel" (ghost btn-sm)

**Fields List:**
- Maps categories array
- Per field:
  - Folder icon + name + image count
  - Click to select

---

##### 🖼️ Category Detail (Right Panel)
**Type:** Card

**Display:**
- Style prompt (italic, surface-2 background)

**Controls:**
- Button: "Add images" (ghost btn-sm, plus icon)
- Button: "Delete field" (ghost btn-sm, x icon, red text)

**Reference Images Grid:**
- Maps category.images array
- 150px preview squares
- Hover: Delete button (x icon)
- Click delete: Shows ConfirmDialog

**File Input:**
- Hidden, triggered by "Add images" button
- Accepts: image files
- Multiple files allowed
- Uploader shows: progress feedback

---

---

# CONTENT SECTION

## 7. Generate (Generate.tsx)

### Purpose
Template-based poster generation with real-time BullMQ progress monitoring via SSE. Stages: config → preview → generating → done.

### Key Features
- Template selection
- Multi-format rendering
- Real-time progress streaming
- Live SSE log display
- WhatsApp format selection
- Caption templating

---

### Sections Breakdown (Numbered Stages)

#### 1️⃣ Generation Config Stage

##### Template Section
**Type:** Card with Badge

**Elements:**
- SectionHead badge: "1"
- Hint: "base layout"
- TemplatePicker component
  - Maps templates array
  - Shows thumbnail + name
  - Click to select: setTemplateId(templateId)

---

##### Formats Section
**Type:** Card with Badge

**Elements:**
- SectionHead badge: "2"
- Hint: "each row redraws per ratio"

**Controls:**
- "Defaults" button (ghost btn-sm)
- "All" button (ghost btn-sm)
- "Clear" button (ghost btn-sm, shows if selected.length > 0)
- "{selected.length} selected" display (brand colored)

**Format Grid:**
- FormatGrid component
- Each row redraws per safe zone
- Toggle selection: setSelected(formatIds)

---

##### Overrides Section
**Type:** Card with Badge

**Elements:**
- SectionHead badge: "3"
- Hint: "optional"

**Form Fields:**

| Field | Type | Action | Properties |
|-------|------|--------|-----------|
| Caption template | textarea | setCaption(value) | rows: 2, allows {{variable}} |
| Frequency | select | setFrequency(value) | Options: once, daily, weekly, monthly, yearly |
| WhatsApp format | select | setWaFormat(value) | Options: selected formats only |

---

#### 2️⃣ Preview Stage
**Type:** Card

**Header:**
- Eye icon, "Preview", Hint: "one sample row per format"

**Button:**
- "Render preview" (ghost btn-sm)
- Disabled if: !selected.length || previewBusy
- Action: runPreview() → Api.preview()

**Preview Display:**
- Grid of preview images (one per format)
- Per image: format name, dimensions
- Empty state: Images icon + "No preview yet"

---

#### 3️⃣ Running Stage
**Type:** Card (shows when mode === 'generating')

**Header:**
- Spinner icon, "Generating posters", BullMQ badge

**Progress Indicators:**

| Display | Value | Format |
|---------|-------|--------|
| Progress bar | (progress.done / progress.total) × 100 | Gradient fill |
| Poster count | "{progress.done}/{progress.total} posters" | Mono font |
| Set count | "{progress.setsDone}/{progress.sets} sets" | Mono font |
| Status | "uploading to Drive" | Ink-3 color, right-aligned |

**Live Log Stream:**
- Maps progress.log array (last 80 entries)
- Per entry:
  - Icon + message + timestamp
  - Colored by kind:
    - "ok" (✓): Green
    - "set" (📦): Brand color
    - "err" (✗): Red
    - Other: Ink-3 (dim)
- Auto-scrolls to latest
- Monospace font, 12px

---

#### 4️⃣ Done Stage
**Type:** Card (shows when mode === 'done')

**Header:**
- Large check icon in green circle

**Summary:**
- Title: "Generated {progress.done} posters across {progress.sets} sets"
- Subtitle: "Uploaded to Drive & cached. WhatsApp uses {waFormatId} render."

**Action Buttons:**
- "New run" (ghost, refresh icon) → reset()
- "Open Posters" (primary, arrowRight icon) → navigate('/posters')

---

#### Summary Bar (Sticky/Floating)
**Type:** Status Bar

**Display:**
- Large number: "{selected.length} formats / row"
- Hint: "× new sheet rows"

**Buttons:**
- "Preview" (ghost, eye icon)
  - Disabled if: !selected.length || previewBusy
- "Generate posters" (primary, sparkles icon)
  - Disabled if: !selected.length
  - Action: startGenerate() → subscribes to SSE → Api.generate()

---

#### MultiPlatformPanel
**Type:** Separate Component

**Purpose:** Phase 10 multi-channel generation (standalone implementation)

---

### Data Flow

```
1. Config stage: User selects template, formats, overrides
2. Preview: Api.preview() renders one sample per format
3. Generate: Api.generate() submits BullMQ job
4. Progress: subscribeProgress() SSE stream updates real-time
5. Done: Shows summary, links to /posters
```

---

---

## 8. Posters (Posters.tsx)

### Purpose
Grid of generated poster sets with search, status filter, multi-select for bulk download, and individual poster actions.

### Key Features
- Searchable poster library
- Status-based filtering
- Bulk download (ZIP)
- Individual poster operations
- Format preview with safe zones
- Drive integration

---

### Sections Breakdown

#### 🔍 Toolbar
**Type:** Card Header with Controls

**Elements:**

| Element | Type | Action | Properties |
|---------|------|--------|-----------|
| Search | input | setQ(value) | Filters by headline or setId |
| Status filter | segmented | setStatus(status) | Options: all, sent, queued, pending, failed |
| Selection count | display | Info | Shows "{selCount} selected" (if > 0) |
| Clear | button | setSel({}) | ghost btn-sm, shows if selCount > 0 |
| Download ZIP | button | downloadSelected() | pop btn-sm, download icon, shows if selCount > 0 |

**Download Action:**
- Api.bulkDownload(client.id, {posterIds})
- Returns blob
- Triggers browser download

---

#### 📋 Poster Sets Grid
**Type:** Card Groups (by PosterSet)

**Per Set Header:**
- Checkbox: "Select all in set" (toggles all posters in set)
  - Visual state: Border/background if setAllSelected
- Headline (large bold)
- Status badge (StatusPill)
- Info: "{posters.length} formats · {frequency}"
- Button: "Send now" (ghost btn-sm, send icon, disabled if status === 'sent')
  - Action: Api.sendNow(client.id, s.posters[0].id)
- Button: "ZIP" (primary btn-sm, download icon)
  - Link to: setZipUrl(client.id, s.id)

**Poster Tiles Grid (within each Set):**
- Responsive grid of poster cards

---

#### 🖼️ Poster Tile
**Type:** Interactive Card with Hover Actions

**Elements:**

| Element | Type | Display | Action |
|---------|------|---------|--------|
| Image | img | PosterImg (cacheUrl) | Lazy load, 150px height |
| Checkbox | checkbox | Top-left overlay | toggle(p.id) → sel[p.id] |
| WA badge | badge | Top-right (if WhatsApp) | Green "WA" pill |
| Download PNG | button | Bottom (on hover) | Link to posterDownloadUrl() |
| View in Drive | button | Bottom (on hover) | Link to p.driveViewUrl |
| Format name | text | Below image | Shows p.format.name |
| Dimensions | text | Below image (right) | Shows "{width}×{height}" |

**Visual Feedback:**
- Hover: Subtle shadow/scale
- Selected: Brand color border
- Loading error: Opacity reduced

---

#### 📊 Empty States

| State | Condition | Display |
|-------|-----------|---------|
| No posters | allSets.length === 0 | EmptyState: Images icon, "Generate your first poster" link to /generate |
| No results | filtered.length === 0 | EmptyState: Search icon, "No results match" + clear filters button |

---

---

## 9. Templates (Templates.tsx)

### Purpose
Template library with create modal (name, ratio, formats, preview) and template editor (drag-to-position layers, property panel, format adaptation preview).

### Key Features
- Template gallery
- Visual template editor
- Drag-to-position layers
- Format adaptation preview
- Safe zone configuration
- Layer property panel

---

### Sections Breakdown

#### 📋 Templates Grid View
**Type:** Responsive Grid (minmax 240px, 1fr)

**Per Template Card:**
- Thumbnail (PosterArt preview)
- Template name (bold)
- Layer count (e.g., "5 layers")
- Format count (e.g., "4 formats")
- Button: "Edit" (primary btn-sm, layers icon)
  - Action: setEditing(t) → opens TemplateEditor

---

#### ➕ Create Template Modal

##### Header
**Elements:**
- Button: "Back" (icon-btn, back chevron)
- Title: "Create Template" (display font)

##### Form
**Fields:**

| Field | Type | Action | Properties |
|-------|------|--------|-----------|
| Template Name | input | setName(value) | Text, placeholder example |
| Default Ratio | segmented | ratioIdx | Options: 1:1, 4:5, 9:16, 1.91:1, 2:3 |
| Formats | buttons | defaultFormats | Toggle: Instagram, LinkedIn, Facebook, Twitter |
| Preview | display | Info | Shows canvas "{w}×{h}" |

##### Actions
**Buttons:**
- "Cancel" (ghost, disabled if loading)
- "Create Template" (primary, disabled if !name.trim() OR loading)
  - Action: handleCreate() → Api.createTemplate()

---

#### ✏️ Template Editor Modal

##### Header
**Elements:**
- Button: "Back" (icon-btn, back chevron)
  - Action: onBack() → closes, refetches templates
- Input: Template name (editable inline, display font)
- Help text: "layers_json · positions stored as % · safe-zone aware" (mono, ink-3)
- Button: "Save" (primary, check icon)
  - Action: save() → Api.updateTemplate()

---

##### Layers Panel (Left)
**Type:** Sidebar Card

**Header:**
- "LAYERS" label (mono, uppercase)

**Controls:**
- Button: "Add layer" (ghost btn-sm, plus icon)
  - Action: Adds new text layer to layers array

**Layer List:**
- Maps layers array
- Per layer:
  - Color dot (layer.color)
  - Icon (by type: text, image, shape)
  - Label (layer.label)
  - Type (mono font, ink-3)
  - Click to select: setSelId(layer.id)
- Selected layer:
  - Highlighted border
  - Delete button (icon-btn, x icon)

---

##### Canvas (Center)
**Type:** Interactive PosterArt Component

**Controls (Above Canvas):**
- Segmented: Ratio selector
  - Maps RATIOS: 1:1, 4:5, 9:16, 1.91:1, 2:3
  - Shows canvas dimensions below
  - Action: setRatioIdx(idx) → changes canvas size
- Checkbox: "Safe zone" (toggle)
  - Action: setSafe(!safe) → toggles border display

**Canvas:**
- PosterArt component rendering campaign
- Draggable layer boxes:
  - onMouseDown: startDrag
  - onMouseMove: updatePosition (constrained to canvas)
  - onMouseUp: endDrag
- Each layer box:
  - Border highlighting selected layer
  - Label on hover
  - Drag cursor available

**Safe Zone:**
- Dashed border (7% inset all sides)
- Shows when safe === true
- Helps avoid text cutoff on mobile

**Help Text:**
- "Drag any layer · positions are stored as % (responsive across formats)"

---

##### Property Panel (Right)
**Type:** Sidebar Card

**Header:**
- Color dot + layer label
- Delete button (icon-btn, x icon)
  - Action: Removes layer from layers array

**Properties:**

| Property | Type | Range | Action |
|----------|------|-------|--------|
| X Position | input | 0-100 (%) | upd({x: value}) |
| Y Position | input | 0-100 (%) | upd({y: value}) |
| Width | input | 0-100 (%) | upd({w: value}) |
| Height | input | 0-100 (%) | upd({h: value}) |
| Font size | slider | 12-140 px | upd({size: value}) |
| Font family | buttons | 3-group | Display / UI / Mono |
| Color | buttons | 6 colors | Preset color dots |

**Format Adapts Preview:**
- Mini previews of first 4 ratios
- Shows layer positioning at each ratio
- Ratio label below each preview

---

---

## 10. Sheet (Ops.tsx - SheetView)

### Purpose
Concept planning from Google Sheets. View, edit inline, generate posters per row, and reference sheet column schema.

### Key Features
- Google Sheets sync
- Inline editing
- Concept library
- Column reference
- One-click poster generation
- Add row/column

---

### Sections Breakdown

#### 🔗 Sheet Connection Status
**Type:** Card

**Elements:**

| Element | Type | Display |
|---------|------|---------|
| Connection icon | display | Sheet icon (green if connected, red if not) |
| Connection text | display | "Connected" or "Not connected" (large bold) |
| Sheet ID | display | Truncated sheetId + range (mono, ink-3) |
| Status pill | badge | StatusPill: "ok" or "pending" |

---

#### 📊 Concepts Table

##### View Mode
**Type:** Table (scrollable, borderless)

**Header Row:**
- Maps data.header array
- Background: surface-2

**Data Rows:**
- Maps data.rows array
- Per row:
  - Columns display cell values
  - Button: "Generate" (primary btn-sm, sparkles icon)
    - Action: setGenRow(r) → opens GenerateRowModal

---

##### Edit Mode
**Type:** Table (editable)

**Header Row (Editable):**
- Input fields (mono font, lowercase)
- Action: setCell(0, ci, value)

**Data Rows (Editable):**
- Input fields per cell
- Action: setCell(ri+1, ci, value)
- Delete button per row: delRow(ri+1) (icon-btn, x icon)

---

#### 🎨 Column Reference Card
**Type:** Expandable Reference (Collapse/Expand Toggle)

**Controls:**
- Button: Show/Hide (ghost btn-sm, chevron icon)
  - Action: setOpen(!open)

**Reference Table (if open):**
- Maps SHEET_SCHEMA filtered by group

**Groups:**
1. **Schedule:** date, time, frequency, caption
2. **Content:** headline, sub, kicker, cta, badge, logo
3. **Style:** accent, accent_light, bg, on

**Per Column:**
- Column name
- Label (pretty name)
- Aliases (acceptable names)
- Example value
- Description
- Required badge (if applicable)

---

#### 🎯 Sheet Actions
**Type:** Card with Buttons

**View Mode:**
| Button | Action | Icon |
|--------|--------|------|
| Edit sheet | startEdit() → loads data | pencil |
| Reload | sheet.refetch() | refresh |

**Edit Mode:**
| Button | Action | Icon |
|--------|--------|------|
| Save to Sheet | save() → Api.updateSheet() | check |
| Cancel | setGrid(null) | x |
| Add Column | addColumn() | plus |
| Add Row | addRow() | plus |

---

#### 📌 Empty State
**Type:** Card with CTA

**Display:**
- Large sheet icon (dashed)
- Message: Sheet status (not connected or empty)
- Button: "Start with recommended columns" (primary, plus icon)
  - Shows if effSheetId
  - Action: startTemplate() → seeds grid with SHEET_STARTER
  - SHEET_STARTER: Recommended 10 starting columns

---

---

## 11. Schedule (Schedule.tsx)

### Purpose
Smart content calendar (Phase 8) with month/week/day/agenda views for viewing and managing scheduled poster sends.

### Key Features
- Multiple calendar views
- Drag-to-reschedule (planned)
- Visual scheduling overview
- Upcoming sends preview
- New post creation

---

### Sections

#### 📅 Page Header
**Type:** Card

**Elements:**
- Title: "Content Calendar"
- Description: "View, manage, and schedule your posts across multiple channels"
- Button: "New Post" (secondary, plus icon) - Placeholder

---

#### 🗓️ SmartCalendar Component
**Type:** Full-featured Calendar UI

**Features:**
- Month view (default)
- Week view
- Day view
- Agenda view
- Today indicator
- Event dots for scheduled posts
- Click to view/edit post

**Data:** Scheduled poster sets with dates

---

---

# ADMINISTRATION SECTION

## 12. Settings (Ops.tsx - SettingsView)

### Purpose
Client configuration (name, slug, phone, timezone) and Brand Kit management. Two-tab interface for client details and brand guidelines.

### Key Features
- Client profile management
- WhatsApp phone configuration
- Timezone selection
- Integration instructions
- Brand Kit customization
- Client archival

---

### Sections Breakdown

#### ⚙️ Settings Header
**Type:** Page Header

**Elements:**
- Title: "Settings"
- Subtitle: {client.name}
- Button: "Save changes" (primary, check icon, shows in client tab only)

---

#### 🔄 Tab Navigation
**Type:** Segmented Button Group

**Tabs:**
1. "Client Settings" (cog icon)
2. "Brand Kit" (palette icon)

---

#### 👤 Client Details Card (Client Tab)
**Type:** Form Card

**Fields:**

| Field | Type | Action | Value |
|-------|------|--------|-------|
| Client name | input | setForm({name: value}) | client.name |
| Slug | input | setForm({slug: value}) | client.slug |
| WhatsApp number | PhoneInput | PhoneInput callback | client.phone (E.164) |
| Timezone | select | setForm({timezone: value}) | client.timezone |

**Timezone Options:** Full list of IANA timezones

---

#### 🔌 Integrations Card (Client Tab)
**Type:** Info Card

**Integration List:**
1. **Google Sheet**
   - Description: Plan poster concepts
   - Instruction: "Set GOOGLE_SHEET_ID in backend .env"

2. **Google Drive**
   - Description: Store generated posters
   - Instruction: "Auto-created under DRIVE_ROOT_FOLDER_ID"

3. **Evolution API**
   - Description: Send via WhatsApp
   - Instruction: "Set EVOLUTION_API_URL / KEY / INSTANCE in .env"

**Per Integration:**
- Cog icon
- Name + description
- Info text (instruction)

---

#### 🚨 Danger Zone Card (Client Tab)
**Type:** Card (Red Accent)

**Content:**
- Description: "Archive this client. Pauses all schedules, keeps all posters."
- Button: "Archive" (ghost btn-sm, archive icon, red text)
  - Action: Api.archiveClient(client.id)
  - Toast: Success message
  - Refetch clients

---

#### 🎨 Brand Kit Tab
**Type:** BrandKitTab Component

**Purpose:** Manage brand colors, fonts, logos, guidelines (separate implementation)

---

---

## 13. Logs (Ops.tsx - LogsView)

### Purpose
WhatsApp dispatch logs showing every Evolution API attempt. Searchable and filterable by status.

### Key Features
- Full dispatch history
- Search by phone/format
- Status-based filtering
- Detailed attempt tracking
- Error messages

---

### Sections Breakdown

#### 📊 Logs Header
**Type:** Page Header

**Elements:**
- Title: "Logs"
- Subtitle: "Every Evolution dispatch attempt"
- Button: "Refresh" (secondary, refresh icon)
  - Action: logs.refetch()

---

#### 🔍 Logs Toolbar
**Type:** Card with Controls

**Elements:**

| Element | Type | Action |
|---------|------|--------|
| Search | input | setQ(value) - filters by phone or format |
| Status filter | segmented | setStatus(status) - Options: all, sent, queued, failed, skipped |

---

#### 📋 Logs Table
**Type:** Scrollable Table (Borderless)

**Columns:**

| Column | Type | Data | Format |
|--------|------|------|--------|
| Time | text | createdAt | fmtDateTime() (mono, ink-2) |
| Phone | text | phone | E.164 format (mono) |
| Format | text | format | Poster format name (mono, ink-3) |
| Attempts | text | attempts | "{count}×" (warn if > 1, else ink-3) |
| Latency | text | latencyMs | "{ms}ms" or "—" (mono, ink-3) |
| Status | badge | status/error | StatusPill with title showing error |

---

#### 📌 Empty State
**Type:** Message

**Display:**
- "No dispatch attempts yet." (if no logs)
- "No logs match." (if filters exclude all)
- Centered, ink-3 color

---

---

# ORGANIZATION SECTION

## 14. Global Admin (Admin.tsx - AdminView)

### Purpose
Global admin dashboard showing all clients, org-wide users, and shared social format presets. Manage clients and team.

### Key Features
- Multi-client overview
- Client creation (Admin only)
- Team member management
- Social format defaults
- Quick client access

---

### Sections Breakdown

#### 🏢 Admin Header
**Type:** Page Header

**Elements:**
- Title: "Global admin"
- Subtitle: "Clients, org-wide users and format presets"
- Button: "Invite user" (primary, plus icon) - Placeholder

---

#### 👥 Clients Hub
**Type:** Responsive Grid (minmax 240px, 1fr)

**New Client (Admin only):**
- Button: "New client" (primary btn-sm, plus icon)
- Action: setCreating(true) → opens NewClientModal
- Shows if user?.role === 'Admin'

**Per Client Card:**
- Clickable card (onClick: openClient())
- Avatar: Colored circle with client initial
  - Background: clientColor(slug)
- Client name (large bold)
- Phone: Mono font (red if missing)
- Pills:
  - "Sheet ✓" or "No sheet"
  - "Drive ✓" or "No Drive"
  - Timezone (e.g., "Asia/Kolkata")

**Actions:**
- Click card: setClient(c); navigate('/dashboard')

---

#### 👥 Team Users Table
**Type:** Scrollable Table

**Columns:**

| Column | Type | Data |
|--------|------|------|
| Avatar | avatar | Avatar with user.name |
| Name | text | User name (bold) + email (ink-3) |
| Role | badge | Admin (brand) / Editor / Viewer (surface-2) |
| Clients | text | "All" or "{count} client(s)" |
| Last active | text | Date or "--" (mono, ink-3) |

**Data Source:** Api.users()

---

#### 📋 Social Formats Presets
**Type:** Grid (minmax 200px, 1fr)

**Per Format Card:**
- Aspect ratio box (mini visualization)
- Format name (bold)
- Dimensions: "{width}×{height} · {ratio}"
- Toggle: "Default" (switch component)
  - Action: Api.updateFormat(f.id, {isDefault: !isDefault}); formats.refetch()

---

---

## 15. System Health (Admin.tsx - HealthView)

### Purpose
Infrastructure & queue health monitoring with status checks for all services and BullMQ queue depth metrics.

### Key Features
- Service status dashboard
- Queue depth monitoring
- Real-time health checks
- Infrastructure overview

---

### Sections Breakdown

#### 🏥 Health Header
**Type:** Page Header

**Elements:**
- Title: "System health"
- Subtitle: "Live infrastructure & queue monitors"
- Status pill: "Operational" (green) or "Degraded" (red)

---

#### ✅ Health Checks Grid
**Type:** Responsive Grid (minmax 200px, 1fr)

**Per Service Check:**
- Status icon: Colored circle (green ✓ or red ✗)
- Service name (bold, capitalized)
- Status text: "Operational" or "Unreachable"

**Services Monitored:**
- PostgreSQL (Supabase)
- Redis
- Google Drive API
- Evolution API
- OpenAI API
- Other external services

**Data Source:** Api.health()

---

#### 📊 Queue Depth Card
**Type:** Card with Metrics

**Queues:**
1. **Generate Queue**
   - waiting: {count}
   - active: {count}
   - delayed: {count}
   - completed: {count}
   - failed: {count}

2. **Dispatch Queue**
   - waiting: {count}
   - active: {count}
   - delayed: {count}
   - completed: {count}
   - failed: {count}

**Per Metric:**
- Capitalized label (bold)
- Value (mono font)
- Color-coded if > threshold (warning if > 100 jobs)

**Data Source:** Api.stats()

---

---

# APPENDIX

## Navigation Data Structure

```typescript
export interface NavItem {
  id: string;           // Router path (e.g., 'dashboard', 'ai')
  label: string;        // Display name (e.g., 'Dashboard', 'AI Studio')
  icon: string;         // Icon name from Icon component
  badge?: string;       // Optional badge text
}

export const NAV: NavItem[] = [
  // Workspace
  { id: 'dashboard', label: 'Dashboard', icon: 'grid' },
  { id: 'overview', label: 'Overview', icon: 'users' },
  { id: 'workspace', label: 'Marketing Workspace', icon: 'lightbulb' },
  
  // Create
  { id: 'campaigns', label: 'Campaigns', icon: 'briefcase' },
  { id: 'ai', label: 'AI Studio', icon: 'sparkles' },
  { id: 'inspirations', label: 'Inspirations', icon: 'folder' },
  
  // Content
  { id: 'generate', label: 'Generate', icon: 'bolt' },
  { id: 'posters', label: 'Posters', icon: 'images' },
  { id: 'templates', label: 'Templates', icon: 'layers' },
  { id: 'sheet', label: 'Sheet', icon: 'sheet' },
  { id: 'schedule', label: 'Schedule', icon: 'calendar' },
  
  // Administration
  { id: 'settings', label: 'Settings', icon: 'cog' },
  { id: 'logs', label: 'Logs', icon: 'list' },
];

// Groups for sidebar display
const NAV_GROUPS = [
  { group: 'Workspace', items: NAV.slice(0, 3) },
  { group: 'Create', items: NAV.slice(3, 6) },
  { group: 'Content', items: NAV.slice(6, 11) },
  { group: 'Administration', items: NAV.slice(11) },
];

// Organization section (separate from groups)
const ORG_ITEMS = [
  { id: 'admin', label: 'Global Admin', icon: 'cog' },
  { id: 'health', label: 'System Health', icon: 'zap' },
];
```

---

## Common Patterns

### Form Handling
```typescript
const [form, setForm] = useState({
  name: client.name,
  phone: client.phone,
  timezone: client.timezone,
});

const save = async () => {
  await Api.updateClient(client.id, form);
  toast('Settings saved');
};
```

### Status-Based Filtering
```typescript
const [status, setStatus] = useState('all');
const filtered = useMemo(
  () => status === 'all' ? items : items.filter(i => i.status === status),
  [items, status]
);
```

### Multi-Select with Bulk Action
```typescript
const [sel, setSel] = useState<Record<string, boolean>>({});
const selCount = Object.values(sel).filter(Boolean).length;

const downloadSelected = async () => {
  const ids = Object.keys(sel).filter(id => sel[id]);
  const blob = await Api.bulkDownload(client.id, { posterIds: ids });
  saveBlob(blob, 'posters.zip');
};
```

### Tab Navigation
```typescript
const [tab, setTab] = useState('client');

return (
  <>
    <button onClick={() => setTab('client')} className={tab === 'client' ? 'active' : ''}>
      Client Settings
    </button>
    <button onClick={() => setTab('brand')} className={tab === 'brand' ? 'active' : ''}>
      Brand Kit
    </button>
    
    {tab === 'client' && <ClientDetails />}
    {tab === 'brand' && <BrandKitTab />}
  </>
);
```

---

## Common APIs Used

### Data Fetching
```typescript
Api.stats()                                    // System-wide stats
Api.overview(clientId)                         // Client overview
Api.posters(clientId, status)                  // Poster sets
Api.logs(clientId, status)                     // Dispatch logs
Api.templates(clientId)                        // Client templates
Api.formats()                                  // Social formats
Api.sheetRows(clientId)                        // Sheet concepts
Api.inspirationCategories()                    // Inspiration fields
Api.health()                                   // Service health
Api.users()                                    // Team members
```

### Mutations
```typescript
Api.updateClient(clientId, data)               // Update client settings
Api.updateSheet(clientId, {header, rows})      // Save sheet changes
Api.sendNow(clientId, posterId)                // Queue for dispatch
Api.createTemplate(clientId, data)             // Create template
Api.updateTemplate(clientId, templateId, data) // Edit template
Api.archiveClient(clientId)                    // Archive client
Api.updateFormat(formatId, {isDefault})        // Set format default
```

### Generation
```typescript
Api.aiGenerate(clientId, {prompt, formatIds, caption, scheduledFor, frequency})
Api.inspirationGenerate(clientId, {categoryId, prompt, formatIds, ...})
Api.preview(clientId, {templateId, formatIds})
Api.generate(clientId, {templateId, formatIds, caption, frequency, waFormatId})
```

---

## Styling Conventions

### Colors
- **Primary/Brand:** var(--brand-primary) = #5BA3D0 (blue)
- **Accent:** var(--brand-accent-primary) = #D4A574 (warm sand)
- **Success:** var(--status-success) = #4ECB71
- **Warning:** var(--status-warning) = #F5A623
- **Error:** var(--status-error) = #E75C5C
- **Info:** var(--status-info) = #5BA3D0

### Spacing
- **Gap:** var(--gap) = typically 16px or 20px
- **Padding:** var(--pad) for cards
- **Radius:** var(--radius-sm) = 8px, var(--radius) = 12px

### Fonts
- **Display:** Large headings (24px+)
- **Bold:** Emphasis text (16px+)
- **Regular:** Body text
- **Mono:** Code/technical text

---

## Responsive Breakpoints

| Breakpoint | Width | Use |
|------------|-------|-----|
| Mobile | 375px+ | Full-width cards |
| Tablet | 768px+ | 2-column grids |
| Desktop | 1024px+ | 3-4 column grids, sidebars |
| Ultra-wide | 1440px+ | Max-width containers |

Grid patterns: `repeat(auto-fit, minmax(200px, 1fr))`

---

**End of EVOKZ Navigation Complete Guide**

Generated: 2026-07-21  
Comprehensive Coverage: ✓ All 15 Navigation Items  
Features: ✓ 100+ Forms, Buttons, Inputs  
Functions: ✓ Complete API Integration Guide
