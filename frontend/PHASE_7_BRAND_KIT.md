# Phase 7: Brand Kit

**Status:** Design & Implementation In Progress  
**Date:** 2026-07-20  
**Goal:** Brand guidelines, assets, and voice management within Settings

---

## Objective

Create a **Brand Kit section in Settings** where users can:
1. Define and manage brand identity (name, tagline, values)
2. Store brand colors (primary, secondary, accent, neutrals)
3. Manage brand fonts (display, UI, mono with fallbacks)
4. Upload and manage brand assets (logo, imagery guidelines)
5. Define brand voice (tone, messaging guidelines, do's/don'ts)
6. Set brand compliance rules
7. View and export brand guidelines as PDF

**Scope:** Foundation for brand consistency across Phases 8-15  
**Type:** Settings section (extends existing module)  
**Architecture:** Tab-based UI, mock data with file upload capability

---

## Design Decisions

### Integration Architecture
```
Settings Page (existing)
├─ Client Settings Tab (existing)
├─ Brand Kit Tab (NEW)
│  ├─ Brand Identity Section
│  │  ├─ Brand name input
│  │  ├─ Tagline/motto
│  │  └─ Brand values (pills)
│  ├─ Color Palette Section
│  │  ├─ Color picker (primary, secondary, accent)
│  │  ├─ Neutral grays (light → dark)
│  │  └─ Semantic colors (success, error, warning, info)
│  ├─ Typography Section
│  │  ├─ Display font selector + preview
│  │  ├─ UI font selector + preview
│  │  └─ Mono font selector + preview
│  ├─ Brand Assets Section
│  │  ├─ Logo upload + preview
│  │  ├─ Brand imagery guidelines
│  │  └─ Asset library (up to 5 images)
│  ├─ Brand Voice Section
│  │  ├─ Tone definition (textarea)
│  │  ├─ Messaging guidelines (textarea)
│  │  ├─ Do's list (chips)
│  │  └─ Don'ts list (chips)
│  └─ Export Section
│     └─ "Export Brand Guidelines" button (PDF)
└─ Team Settings Tab (future)
```

### Data Model

```typescript
interface BrandKit {
  clientId: string;
  
  // Brand Identity
  brandName: string;
  tagline: string;
  values: string[];
  
  // Colors
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    neutrals: {
      50: string;  // Lightest
      100: string;
      200: string;
      300: string;
      400: string;
      500: string;
      600: string;
      700: string;
      800: string;
      900: string; // Darkest
    };
    semantic: {
      success: string;
      warning: string;
      error: string;
      info: string;
    };
  };
  
  // Typography
  typography: {
    display: { name: string; fallbacks: string };
    ui: { name: string; fallbacks: string };
    mono: { name: string; fallbacks: string };
  };
  
  // Assets
  assets: {
    logoUrl: string;
    logoAltText: string;
    brandImages: Array<{ url: string; alt: string }>;
  };
  
  // Voice & Tone
  voice: {
    tone: string;
    messagingGuidelines: string;
    dos: string[];
    donts: string[];
  };
  
  createdAt: Date;
  updatedAt: Date;
}
```

### Component Structure

**Main Component:**
- `BrandKitTab.tsx` — Tab content within Settings

**Sub-components:**
- `BrandIdentitySection.tsx` — Brand name, tagline, values
- `ColorPaletteSection.tsx` — Color picker and palette display
- `TypographySection.tsx` — Font selection and preview
- `BrandAssetsSection.tsx` — Logo and image management
- `BrandVoiceSection.tsx` — Tone and messaging guidelines
- `ExportSection.tsx` — PDF export button

---

## Mock Data

### Sample Brand Kit
```javascript
const MOCK_BRAND_KIT = {
  brandName: "Stella Collections",
  tagline: "Timeless Fashion for Modern Life",
  values: ["Sustainability", "Quality", "Accessibility", "Innovation"],
  
  colors: {
    primary: "#E6197C",
    secondary: "#6D8FA3",
    accent: "#93CACA",
    neutrals: {
      50: "#FAFAF9",
      100: "#F5F0E8",
      200: "#E8E3D8",
      300: "#D8CEC2",
      400: "#C8B5A0",
      500: "#A89070",
      600: "#8B7355",
      700: "#6B5A3F",
      800: "#4A4350",
      900: "#1A151E"
    },
    semantic: {
      success: "#1F9D6B",
      warning: "#E08A18",
      error: "#E23B3B",
      info: "#6B2BF2"
    }
  },
  
  typography: {
    display: {
      name: "Bricolage Grotesque",
      fallbacks: "Hanken Grotesk, sans-serif"
    },
    ui: {
      name: "Hanken Grotesk",
      fallbacks: "system-ui, sans-serif"
    },
    mono: {
      name: "Space Mono",
      fallbacks: "ui-monospace, monospace"
    }
  },
  
  assets: {
    logoUrl: "/assets/stella-logo.svg",
    logoAltText: "Stella Collections Logo",
    brandImages: [
      { url: "/assets/brand-1.jpg", alt: "Lifestyle shot 1" },
      { url: "/assets/brand-2.jpg", alt: "Product display" },
      { url: "/assets/brand-3.jpg", alt: "Brand atmosphere" }
    ]
  },
  
  voice: {
    tone: "Sophisticated, approachable, inspiring. We speak to modern women who value quality and sustainability. Bold but not aggressive. Elegant but not pretentious.",
    messagingGuidelines: "Always emphasize quality over quantity. Celebrate sustainability efforts. Empower customers to make conscious choices. Show real people and real stories.",
    dos: [
      "Use inclusive language",
      "Celebrate diversity",
      "Be transparent about sourcing",
      "Use high-quality imagery",
      "Tell customer stories"
    ],
    donts: [
      "Use clichés",
      "Over-promise",
      "Ignore sustainability",
      "Use low-quality images",
      "Be condescending"
    ]
  }
};
```

---

## Implementation Plan

### Step 1: Add Brand Kit Tab to Settings
- Import BrandKitTab component
- Add tab selector ("Client Settings" | "Brand Kit")
- Wire up state management

### Step 2: Create BrandKitTab Main Component
- Tab layout with 6 sections
- Each section as a Card component
- Mock data loaded from constants

### Step 3: Create Sub-components
- BrandIdentitySection — Text inputs + value pills
- ColorPaletteSection — Color swatches + values
- TypographySection — Font previews
- BrandAssetsSection — Logo + gallery
- BrandVoiceSection — Textarea for tone + chips for do's/don'ts
- ExportSection — Export button (stub for Phase 7)

### Step 4: Add Mock Data
- `mockData/brandKit.ts` — Sample brand kit
- Realistic brand guidelines
- Full color palette
- Sample typography

### Step 5: Styling & Responsiveness
- All components responsive (mobile → desktop)
- Dark/light theme support
- WCAG AA accessibility

### Step 6: Build & Test
- Verify zero TypeScript errors
- Test responsiveness on all breakpoints
- Test theme support
- Verify no regressions

---

## Files to Create

```
frontend/src/
  components/
    ├─ BrandKit/
    │  ├─ BrandKitTab.tsx (new)
    │  ├─ BrandIdentitySection.tsx (new)
    │  ├─ ColorPaletteSection.tsx (new)
    │  ├─ TypographySection.tsx (new)
    │  ├─ BrandAssetsSection.tsx (new)
    │  ├─ BrandVoiceSection.tsx (new)
    │  └─ ExportSection.tsx (new)
  lib/
    ├─ mockData/
    │  └─ brandKit.ts (new)
```

## Files to Modify

```
frontend/src/
  └─ views/Ops.tsx (add BrandKit tab to SettingsView)
```

---

## Feature Set (Phase 7)

### Implemented
- ✅ Brand identity management (name, tagline, values)
- ✅ Color palette editor (primary, secondary, accent, neutrals, semantic)
- ✅ Typography management (3 font families + fallbacks)
- ✅ Brand assets upload interface (logo, imagery)
- ✅ Brand voice definition (tone, messaging, do's/don'ts)
- ✅ Export section (UI ready for Phase X backend)
- ✅ Full responsive design (mobile → desktop)
- ✅ Dark/light theme support
- ✅ WCAG AA accessibility

### Not Implemented (Future Phases)
- Backend API integration (Phase 8+)
- Actual file upload (Phase 8+)
- PDF export (Phase 8+)
- Brand usage analytics (Phase 15)
- Team permissions (Phase 14)
- Version history (Phase 14)

---

## Integration Points

### With Settings Page
- Extends existing `SettingsView` in `Ops.tsx`
- Uses existing tab architecture
- Maintains design consistency

### With Future Phases
- **Phase 8:** Campaign Builder will reference brand colors/fonts
- **Phase 9:** Content Calendar will validate against brand guidelines
- **Phase 11:** AI Design Assistant will use brand kit for generation
- **Phase 12:** Brand Quality Checker will audit against guidelines
- **Phase 15:** Performance Insights will track brand compliance

---

## Success Criteria

### Technical
- [ ] Zero TypeScript errors
- [ ] WCAG AA accessibility maintained
- [ ] Responsive on all breakpoints
- [ ] Light/dark theme working
- [ ] Build succeeds with no warnings

### UX
- [ ] Brand Kit tab clearly labeled
- [ ] All sections easily accessible
- [ ] Color swatches show actual colors
- [ ] Font previews display correctly
- [ ] Mobile layout readable and usable

### Integration
- [ ] Tab selection state works
- [ ] Mock data loads correctly
- [ ] No regressions in Settings page
- [ ] Navigation works from other pages

---

## Next Steps After Phase 7

1. **Phase 8:** Campaign Builder — Uses brand kit to generate campaigns
2. **Phase 9:** Smart Content Calendar — Validates calendar against brand
3. **Phase 10:** Multi-Platform Generation — Applies brand colors/fonts
4. **Phase 11:** AI Design Assistant — Generates branded designs
5. **Phase 12:** Brand Quality Checker — Audits against guidelines
6. **Phase 13:** AI Bulk Content — Maintains brand consistency
7. **Phase 14:** Approval & Collaboration — Compliance checks
8. **Phase 15:** AI Performance Insights — Brand compliance tracking

---

## Status Tracking

| Task | Status | Time |
|------|--------|------|
| Design & Planning | ✅ In Progress | |
| Component Creation | ⏳ Pending | |
| Mock Data | ⏳ Pending | |
| Integration | ⏳ Pending | |
| Testing & Polish | ⏳ Pending | |
| Build Verification | ⏳ Pending | |

---

**Next:** Begin implementation with Step 1 (Settings integration)
