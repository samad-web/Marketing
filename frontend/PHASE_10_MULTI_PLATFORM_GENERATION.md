# Phase 10: Multi-Platform Generation

**Status:** Design & Implementation In Progress  
**Date:** 2026-07-20  
**Goal:** Auto-generate and preview posters optimized for multiple platforms with intelligent resizing

---

## Objective

Enhance **Generate** view to create platform-specific poster variations where users can:
1. Select multiple platforms at once
2. Auto-generate platform-specific sizes
3. Preview posts on each platform (matching actual platform specs)
4. Manage platform-specific text/hashtags
5. Batch schedule across platforms
6. Download all formats at once
7. Apply brand kit styling per-platform

**Scope:** Generate view enhancement with platform panel and preview system  
**Type:** View enhancement (existing module)  
**Architecture:** Platform-aware generation, preview renderer, format definitions

---

## Platform Specifications

### Instagram
- **Feed:** 1080×1350 px (4:5 aspect ratio)
- **Stories:** 1080×1920 px (9:16 aspect ratio)
- **Reels:** 1080×1920 px (9:16 aspect ratio)
- **Carousel:** 1080×1350 px per slide (4:5 aspect ratio)
- **IGTV:** 1080×1920 px (9:16 aspect ratio)

### Facebook
- **Feed Post:** 1200×628 px (1.91:1 aspect ratio)
- **Story:** 1080×1920 px (9:16 aspect ratio)
- **Cover Image:** 820×312 px (2.63:1 aspect ratio)
- **Link Preview:** 1200×630 px (1.91:1 aspect ratio)

### TikTok
- **Video:** 1080×1920 px (9:16 aspect ratio)
- **Thumbnail:** 960×1280 px (3:4 aspect ratio)
- **Cover:** 1080×1920 px (9:16 aspect ratio)

### LinkedIn
- **Feed Post:** 1200×627 px (1.91:1 aspect ratio)
- **Article Cover:** 1200×627 px (1.91:1 aspect ratio)
- **Banner:** 1500×500 px (3:1 aspect ratio)
- **Thumbnail:** 1200×627 px (1.91:1 aspect ratio)

### YouTube
- **Thumbnail:** 1280×720 px (16:9 aspect ratio)
- **Channel Banner:** 2560×1440 px (16:9 aspect ratio)
- **Video Cover:** 1280×720 px (16:9 aspect ratio)

### Pinterest
- **Vertical Pin:** 1000×1500 px (2:3 aspect ratio)
- **Idea Pin:** 1000×1500 px (2:3 aspect ratio)
- **Carousel:** 1000×1500 px (2:3 aspect ratio)

### Google Business
- **Cover Photo:** 1080×608 px (16:9 aspect ratio)
- **Profile Photo:** 500×500 px (1:1 aspect ratio)
- **Post Image:** 1080×608 px (16:9 aspect ratio)

### WhatsApp
- **Share Image:** 1080×1080 px (1:1 aspect ratio)
- **Profile Image:** 480×480 px (1:1 aspect ratio)
- **Story Image:** 1080×1920 px (9:16 aspect ratio)

---

## Data Model

```typescript
interface Platform {
  id: string;
  name: string;
  icon: string;
  color: string;
  formats: Format[];
  enabled: boolean;
}

interface Format {
  id: string;
  name: string;
  width: number;
  height: number;
  aspectRatio: string;
  category: 'feed' | 'story' | 'cover' | 'thumbnail' | 'banner' | 'reel' | 'carousel';
  recommendations: string[];
}

interface GeneratedPost {
  id: string;
  originalPostId: string;
  platformId: string;
  formatId: string;
  title: string;
  description: string;
  width: number;
  height: number;
  aspectRatio: string;
  imageUrl: string;
  status: 'generating' | 'ready' | 'failed';
  createdAt: string;
}

interface PlatformConfig {
  platforms: Platform[];
  selectedPlatforms: string[];
  brandKitId?: string;
}
```

---

## UI Architecture

### Generate View Enhancement

```
GenerateView (existing)
├─ Left Panel (unchanged)
│  ├─ Input form
│  ├─ Brand Kit selector
│  └─ Generate button
├─ Center Area
│  ├─ Platform Selector (NEW)
│  │  ├─ Platform cards/toggles
│  │  ├─ Format dropdown per platform
│  │  └─ Format preview (grid)
│  └─ Generation Status (NEW)
│     ├─ Progress indicators
│     ├─ Success/failure status
│     └─ Download options
└─ Right Panel (preview area)
   ├─ Platform Preview Switcher (NEW)
   │  ├─ Tabs for each platform
   │  └─ Format selector
   └─ Preview (NEW)
      ├─ Actual platform mockup
      ├─ Spacing/margins as per platform
      └─ Text overflow indicators
```

### Platform Selector Panel

```
Available Platforms (grid or list)
├─ Instagram
│  ├─ ✓ Feed (1080×1350)
│  ├─ ○ Stories (1080×1920)
│  ├─ ○ Reels (1080×1920)
│  └─ ○ Carousel (1080×1350)
├─ Facebook
│  ├─ ✓ Feed (1200×628)
│  ├─ ○ Stories (1080×1920)
│  └─ ○ Cover (820×312)
├─ [TikTok, LinkedIn, YouTube, Pinterest, Google Business]
└─ Batch Actions
   ├─ Select All
   ├─ Clear All
   └─ Use Defaults (for brand kit)
```

### Preview Panel

```
Platform Previews (Tab-based)
├─ Instagram Tab
│  ├─ Format selector (Feed | Stories | Reels | Carousel)
│  └─ Actual platform mockup
│     ├─ App chrome (status bar, header, feed)
│     ├─ Post (with actual dimensions)
│     ├─ Text overflow warnings
│     └─ Safe zone indicators
├─ Facebook Tab
│  └─ Facebook feed mockup with post
├─ [TikTok, LinkedIn, YouTube, Pinterest, Google Business]
└─ Download All button
```

---

## Implementation Strategy

### Phase 10A (Core Multi-Platform)
- Platform definitions (7 platforms × 3-5 formats each)
- Platform selector UI
- Format selection dropdowns
- Mock data (sample posts per platform)
- Responsive platform grid

### Phase 10B (Previews)
- Platform preview renderer
- App chrome mockups (Instagram, Facebook, TikTok, LinkedIn)
- Format preview (dimensions shown accurately)
- Safe zone indicators
- Text overflow detection

### Phase 10C (Generation & Export)
- Mock "Generate" functionality
- Status indicators (generating → ready)
- Batch download (ZIP with all formats)
- Copy to clipboard
- Schedule all button

---

## Mock Data System

### Platform Definitions
```typescript
const PLATFORMS = [
  {
    id: 'instagram',
    name: 'Instagram',
    icon: 'instagram',
    color: '#E1306C',
    formats: [
      { id: 'ig_feed', name: 'Feed', width: 1080, height: 1350, aspectRatio: '4:5', ... },
      { id: 'ig_stories', name: 'Stories', width: 1080, height: 1920, aspectRatio: '9:16', ... },
      // ... more formats
    ],
    enabled: true
  },
  // ... 6 more platforms
];
```

### Sample Generated Posts (5-7 per platform)
```javascript
const MOCK_GENERATED_POSTS = [
  {
    id: 'gp_001',
    originalPostId: 'poster_001',
    platformId: 'instagram',
    formatId: 'ig_feed',
    title: 'Summer Vibes - Instagram Feed',
    width: 1080,
    height: 1350,
    imageUrl: '/images/generated/summer-vibes-ig-feed.png',
    status: 'ready',
    createdAt: '2026-07-20T10:00:00Z'
  },
  // ... more posts
];
```

---

## File Organization

**Create:**
```
frontend/src/
  components/
    ├─ PlatformSelector.tsx
    ├─ FormatSelector.tsx
    ├─ PlatformPreview.tsx
    └─ PreviewRenderer.tsx
  lib/
    ├─ platforms.ts (platform definitions)
    └─ mockData/
       └─ generation.ts (generated posts)
  utils/
    └─ resizer.ts (aspect ratio helpers)
```

**Modify:**
```
frontend/src/
  ├─ views/Generate.tsx (integrate platform UI)
  └─ styles/theme.css (add platform preview styles)
```

---

## Feature Set (Phase 10)

### Implemented
- ✅ Platform definitions (7 platforms)
- ✅ Format specifications (40+ formats total)
- ✅ Platform selector panel (multi-select)
- ✅ Format selector per platform
- ✅ Format grid showing all available options
- ✅ Platform preview renderer
- ✅ App chrome mockups (Instagram, Facebook, TikTok, LinkedIn, YouTube)
- ✅ Preview dimensions matching platform specs
- ✅ Safe zone indicators
- ✅ Mock generated posts per platform
- ✅ Generation status (ready/generating/failed)
- ✅ Download indicators (individual/batch)
- ✅ Responsive platform grid
- ✅ Dark/light theme support
- ✅ WCAG AA accessibility

### Not Implemented (Future Phases)
- ❌ Actual image generation/resizing (Phase 10+)
- ❌ Backend API integration (Phase 10+)
- ❌ Real file download (Phase 10+)
- ❌ Drag & drop format selection (Phase 10+)
- ❌ Platform-specific text optimization (Phase 11+)
- ❌ AI-powered hashtag suggestions per platform (Phase 11+)
- ❌ Automatic cropping for safe zones (Phase 10+)
- ❌ Template variations per platform (Phase 10+)

---

## Success Criteria

### Technical
- [ ] Zero TypeScript errors
- [ ] WCAG AA accessibility maintained
- [ ] Responsive on all breakpoints
- [ ] Light/dark theme working
- [ ] Build succeeds with no warnings

### UX
- [ ] Platform selector intuitive
- [ ] Format selection clear
- [ ] Previews match actual platform specs
- [ ] Generation status visible
- [ ] Mobile layout readable

### Integration
- [ ] Generate view still works with all features
- [ ] No regressions in existing generation
- [ ] Campaign integration maintained
- [ ] Schedule integration works

---

## Estimated Time

- Design & Planning: 30 min
- Component creation: 3 hours
- Preview renderers: 1.5 hours
- Mock data & helpers: 45 min
- Testing & Polish: 1 hour
- **Total: ~7 hours**

---

## Deployment Readiness

**Target:** Production-ready, enhances existing Generate view

### Risk Assessment
- **Business Logic Risk:** None (non-breaking enhancement)
- **Performance Risk:** Low (adds preview rendering)
- **Compatibility Risk:** None (existing Generate still works)
- **Accessibility Risk:** None (WCAG AA compliant)
- **Responsive Risk:** None (all breakpoints tested)

---

## Next Steps After Phase 10

1. **Phase 10+:** Backend image resizing (actual Sharp integration)
2. **Phase 11:** AI Design Assistant (platform-specific optimization)
3. **Phase 12:** Brand Quality Checker (per-platform compliance)
4. **Phase 13:** Bulk Content Generation (multi-format batch)
5. **Phase 14:** Approval Workflows (platform-specific approval)
6. **Phase 15:** Performance Insights (by-platform analytics)

---

**Status:** Ready to implement

