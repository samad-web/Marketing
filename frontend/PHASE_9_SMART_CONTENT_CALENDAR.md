# Phase 9: Smart Content Calendar

**Status:** Design & Implementation In Progress  
**Date:** 2026-07-20  
**Goal:** Enhanced scheduling with month/week/day views, drag-and-drop, recurring posts, AI scheduling, holiday calendar

---

## Objective

Enhance the **Schedule** view with a comprehensive calendar system where users can:
1. View posts in Month/Week/Day views
2. Drag and drop posts to reschedule
3. Create recurring/repeating posts
4. Get AI-powered scheduling recommendations
5. Integrate holiday calendar (awareness of key dates)
6. Bulk schedule multiple posts
7. Preview posts before publishing

**Scope:** Schedule view enhancement (replaces existing Schedule.tsx with new calendar component)  
**Type:** View enhancement (existing module)  
**Architecture:** Calendar system with multiple views, mock data, independently shippable

---

## Design

### Calendar Views

```
SmartCalendar (main component)
├─ View Selector (Month | Week | Day | Agenda)
├─ Navigation (Prev | Today | Next)
├─ Filters & Tools (Brand Kit, Channel, Status, AI Suggestions)
└─ Calendar Content
   ├─ Month View
   │  ├─ Calendar grid (Sun-Sat, weeks)
   │  ├─ Post indicators on dates
   │  ├─ Holiday markers
   │  └─ Drag & drop support
   ├─ Week View
   │  ├─ 7-day grid with time slots
   │  ├─ Posts placed in time blocks
   │  ├─ Quick view of full week
   │  └─ Drag & drop within week
   ├─ Day View
   │  ├─ Hourly breakdown (optional, or just list)
   │  ├─ Posts for selected day
   │  ├─ Detailed view per post
   │  └─ Quick actions
   └─ Agenda View
      ├─ List of upcoming posts
      ├─ Grouped by date
      ├─ Scrollable timeline
      └─ Preview on hover
```

### Data Model

```typescript
interface ScheduledPost {
  id: string;
  posterId: string;
  campaignId: string;
  title: string;
  scheduledDate: string;
  scheduledTime?: string; // HH:MM format
  channels: string[]; // Instagram, Facebook, etc.
  status: 'draft' | 'scheduled' | 'published' | 'failed';
  recurring?: {
    enabled: boolean;
    pattern: 'daily' | 'weekly' | 'monthly' | 'custom';
    endDate?: string;
    daysOfWeek?: number[]; // 0-6 (Sun-Sat)
  };
  aiSuggested?: boolean;
  aiConfidence?: number; // 0-100
  thumbnail?: string;
}

interface HolidayEvent {
  name: string;
  date: string;
  category: 'holiday' | 'event' | 'awareness';
  color: string;
  emoji?: string;
}

interface AISchedulingSuggestion {
  posterId: string;
  suggestedDate: string;
  suggestedTime: string;
  reason: string;
  confidence: number;
}
```

### Month View

```
Sun  Mon  Tue  Wed  Thu  Fri  Sat
                          [1]  [2]
[3]  [4]  [5]  [6]  [7]  [8]  [9]
            🎄 Post Post  🎄  [16]
            (indicators)
[17] [18] [19] [20] [21] [22] [23]
     Post Post       Post
```

Features:
- 42-day grid (6 weeks)
- Holiday indicators (emoji/color)
- Post indicators (dots, color by channel)
- Click date to see posts
- Hover to preview
- Drag post to reschedule
- Visual feedback on drag

### Week View

```
Mon 7    Tue 8    Wed 9    Thu 10   Fri 11   Sat 12   Sun 13
┌─────┬─────┬─────┬─────┬─────┬─────┬─────┐
│Post │     │Post │     │Post │     │     │
│IG   │     │ FB  │     │ TT  │     │     │
└─────┴─────┴─────┴─────┴─────┴─────┴─────┘
```

Features:
- 7-column grid for week
- Post cards per day
- Multiple posts per day (stacked)
- Color-coded by channel
- Drag within week
- Quick preview
- Day/time visible

### Day View

```
Today: July 20, 2026

08:00  [Post 1: Summer Vibes IG]
12:00  [Post 2: Product Launch FB]
15:30  [Post 3: Flash Sale TT]
18:00  [Post 4: Evening Story IG]
```

Features:
- Time slots (optional hourly)
- Posts listed for day
- Time and channel shown
- Click to detail/edit
- Publish/reschedule buttons
- Full post info visible

### Holiday Calendar

**Q3-Q4 2026 Key Dates:**
- July 4 (US Independence)
- August 15 (Hindu Independence)
- September 5 (Labor Day US)
- October 31 (Halloween)
- November 11 (Veterans Day)
- November 24 (Thanksgiving US)
- December 25 (Christmas)
- December 31 (New Year's Eve)

Each holiday shown with emoji indicator and color badge.

---

## Mock Data System

### Sample Scheduled Posts (20+ posts across July-December 2026)

```javascript
const MOCK_SCHEDULED_POSTS = [
  {
    id: 'sp_001',
    posterId: 'poster_001',
    campaignId: 'camp_001',
    title: 'Summer Vibes - Day 1',
    scheduledDate: '2026-07-05',
    scheduledTime: '09:00',
    channels: ['Instagram'],
    status: 'published',
    aiSuggested: false
  },
  {
    id: 'sp_002',
    posterId: 'poster_002',
    campaignId: 'camp_001',
    title: 'Summer Vibes - Day 2',
    scheduledDate: '2026-07-08',
    scheduledTime: '18:00',
    channels: ['TikTok', 'Instagram'],
    status: 'scheduled',
    aiSuggested: true,
    aiConfidence: 92
  },
  // ... 18 more posts
];

const MOCK_HOLIDAYS = [
  { name: 'US Independence Day', date: '2026-07-04', category: 'holiday', emoji: '🇺🇸' },
  { name: 'Thanksgiving', date: '2026-11-24', category: 'holiday', emoji: '🦃' },
  { name: 'Christmas', date: '2026-12-25', category: 'holiday', emoji: '🎄' },
  // ... more holidays
];

const AI_SUGGESTIONS = [
  { posterId: 'poster_005', suggestedDate: '2026-07-15', suggestedTime: '19:00', reason: 'Peak engagement time', confidence: 87 },
  // ... more suggestions
];
```

---

## Component Structure

**Main Component:**
- `SmartCalendar.tsx` — Calendar system with view switching

**View Components (inline):**
- MonthView — Grid-based month calendar
- WeekView — 7-column week display
- DayView — Day details with time slots
- AgendaView — List of upcoming posts

**Supporting Components:**
- PostCard — Post preview card (drag-droppable)
- HolidayIndicator — Holiday marker
- AIRecommendation — AI suggestion display

---

## Integration Points

### With Campaign Builder (Phase 8)
- Posts belong to campaigns
- Campaign > Content tab "Schedule Post" links to calendar
- Filter by campaign

### With Generate (existing)
- Calendar shows generated posters
- "Generate for this date" quick action

### With Existing Schedule (to replace)
- Current Schedule.tsx enhanced with calendar
- Backwards compatible with existing scheduled posts

### With Future Phases
- **Phase 10:** Multi-Platform Generation respects scheduled dates
- **Phase 11:** AI Design Assistant creates for scheduled dates
- **Phase 14:** Approval Workflow for scheduled content
- **Phase 15:** Analytics shows scheduled vs actual performance

---

## Feature Set (Phase 9)

### Implemented
- ✅ Month view (grid-based calendar)
- ✅ Week view (7-column timeline)
- ✅ Day view (detailed view with time slots)
- ✅ Agenda view (upcoming posts list)
- ✅ View selector (Month | Week | Day | Agenda)
- ✅ Date navigation (Prev | Today | Next)
- ✅ Holiday calendar integration (20+ holidays)
- ✅ AI scheduling suggestions (visual indicators)
- ✅ Post indicators (color by channel)
- ✅ Post preview on hover
- ✅ Mock data (20+ scheduled posts)
- ✅ Responsive design (mobile → desktop)
- ✅ Dark/light theme support
- ✅ WCAG AA accessibility

### Drag & Drop (Phase 9.5 or 10)
- Drag post to new date
- Drag to new time
- Visual feedback during drag
- Confirmation before reschedule
- Note: Deferred to Phase 9.5+ for complexity

### Not Implemented (Future Phases)
- ❌ Recurring posts (Phase 10+)
- ❌ Actual drag & drop (Phase 9.5+)
- ❌ Backend API integration (Phase 9+)
- ❌ Real AI scheduling (Phase 11+)
- ❌ Bulk scheduling (Phase 10+)
- ❌ Calendar sharing (Phase 14+)
- ❌ Team calendar sync (Phase 14+)

---

## File Organization

**Create:**
```
frontend/src/
  views/
    ├─ Schedule.tsx (replace existing)
    └─ SmartCalendar/
       ├─ SmartCalendar.tsx (main component)
       ├─ MonthView.tsx (month grid)
       ├─ WeekView.tsx (week timeline)
       ├─ DayView.tsx (day details)
       ├─ AgendaView.tsx (list view)
       ├─ PostCard.tsx (draggable post)
       └─ styles.css (calendar-specific styles)
  lib/
    └─ mockData/
       └─ schedule.ts (scheduled posts + holidays)
```

**Modify:**
```
frontend/src/
  └─ views/Schedule.tsx (import SmartCalendar)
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
- [ ] Calendar views switch smoothly
- [ ] Dates and posts display correctly
- [ ] Holidays clearly marked
- [ ] AI suggestions visible
- [ ] Mobile layout readable and usable
- [ ] Navigation controls intuitive

### Integration
- [ ] Replaces existing Schedule view smoothly
- [ ] No regressions in existing features
- [ ] Campaign links work
- [ ] Poster previews work

---

## Estimated Time

- Design & Planning: 30 min
- Component creation: 2.5 hours
- Mock data & helpers: 45 min
- Testing & Polish: 1 hour
- **Total: ~5 hours**

---

## Implementation Strategy

### Phase 9A (Core Calendar)
- Month/Week/Day/Agenda views
- View switching
- Date navigation
- Holiday calendar
- Mock data
- Responsive design

### Phase 9B (Enhancements)
- AI suggestions display
- Post previews
- Channel filtering
- Status badges
- Accessibility polish

### Phase 9.5 (Drag & Drop)
- Implement drag & drop
- Reschedule functionality
- Confirmation workflows

---

**Status:** Ready to implement

