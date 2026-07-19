# EVOKZ Component Library Guide

**Version:** 1.0.0  
**Date:** 2026-07-19  
**Status:** Production Ready  

---

## Table of Contents

1. [Overview](#overview)
2. [Design Tokens](#design-tokens)
3. [UI Primitives](#ui-primitives)
4. [Navigation Components](#navigation-components)
5. [Form Elements](#form-elements)
6. [Interactive States](#interactive-states)
7. [Accessibility](#accessibility)
8. [Theming](#theming)
9. [Best Practices](#best-practices)

---

## Overview

The EVOKZ component library provides a complete set of professionally designed, accessible UI components built with TypeScript, React, and Tailwind CSS. All components are integrated with a comprehensive design token system supporting both light and dark themes.

### Key Features

✅ **Design Token System** — Semantic, theme-aware color and spacing tokens  
✅ **Theme Support** — Full light and dark theme implementation  
✅ **Accessibility First** — WCAG AA compliance, keyboard navigation, screen readers  
✅ **State Management** — Comprehensive hover, focus, active, and disabled states  
✅ **Type Safety** — Full TypeScript support with strict typing  
✅ **Responsive Design** — Mobile, tablet, and desktop optimized  
✅ **Performance** — CSS variables for instant theme switching  

---

## Design Tokens

### Color Tokens

All colors are defined as CSS variables in `src/styles/theme.css` and organized semantically:

#### Text Colors
- `--text-primary` — Main text (#0F1E3F light, #FFFFFF dark)
- `--text-secondary` — Secondary text (#213A56 light, rgba(255,255,255,0.72) dark)
- `--text-tertiary` — Muted/tertiary text (#6D8FA3 light, rgba(255,255,255,0.45) dark)
- `--text-muted` — Disabled text (rgba(15, 30, 63, 0.50) light)
- `--text-inverse` — White on dark (#FFFFFF light, #0F1E3F dark)

#### Background Colors
- `--background-primary` — Page background (#FAFAF9 light, #0F1E3F dark)
- `--background-secondary` — Sidebar (#93CACA light, #213A56 dark)
- `--background-surface` — Cards/modals (#FFFFFF light, #213A56 dark)
- `--background-surface-hover` — Hover state (#F9F8F6 light, #2D4A68 dark)

#### Status Colors
- `--status-success` — Success state (#93CACA)
- `--status-warning` — Warning state (#CDAA80)
- `--status-error` — Error state (#D97777)
- `--status-info` — Info state (#6D8FA3)
- `--status-processing` — Processing state (#93CACA)

#### Brand Colors
- `--brand-primary` — Primary brand (#93CACA Sage)
- `--brand-secondary` — Secondary brand (#6D8FA3 Sky)
- `--brand-accent` — Accent brand (#CDAA80 Sand)

### Spacing Tokens

- `--spacing-xs` — 8px
- `--spacing-sm` — 12px
- `--spacing-md` — 16px
- `--spacing-lg` — 24px
- `--spacing-xl` — 32px

### Typography Tokens

- `--font-display` — 'Bricolage Grotesque' (headlines)
- `--font-ui` — 'Hanken Grotesk' (body)
- `--font-mono` — 'Space Mono' (code, data)

---

## UI Primitives

### Buttons

#### Primary Button
```tsx
<button className="btn btn-primary">Create Template</button>
```

**States:**
- Hover: Darker background + enhanced shadow
- Focus: Shadow ring with color
- Active: Pressed effect with reduced shadow
- Disabled: Reduced opacity

**Usage:** Call-to-action, primary actions

#### Secondary Button
```tsx
<button className="btn btn-secondary">Save Changes</button>
```

**States:**
- Hover: Darker background + shadow
- Focus: Color ring
- Active: Pressed effect
- Disabled: Reduced opacity

**Usage:** Alternative actions, secondary flows

#### Ghost Button
```tsx
<button className="btn btn-ghost">Cancel</button>
```

**States:**
- Hover: Background tint + border
- Focus: Border + shadow ring
- Active: Subtle background
- Disabled: Border + opacity reduction

**Usage:** Destructive actions, secondary options

#### Small Button
```tsx
<button className="btn btn-sm btn-primary">Generate</button>
```

**Sizes:** 32px height (vs 40px for regular)

#### Icon Button
```tsx
<button className="icon-btn" title="Settings">
  <Icon name="cog" size={16} />
</button>
```

**States:**
- Hover: Background tint + elevation
- Focus: Shadow ring
- Active: Scale reduction + color emphasis
- Disabled: Opacity reduction

---

### Form Elements

#### Text Input
```tsx
<input
  type="text"
  placeholder="Enter text..."
  className="input-field"
/>
```

**States:**
- Default: Soft border, light background
- Hover: Sand border + subtle shadow
- Focus: Strong border + background tint + ring
- Disabled: Reduced opacity + desaturated colors

#### Select Dropdown
```tsx
<select className="input-field">
  <option>Option 1</option>
  <option>Option 2</option>
</select>
```

**States:** Same as text input

#### Textarea
```tsx
<textarea
  rows={3}
  placeholder="Enter text..."
  className="input-field"
></textarea>
```

**States:** Same as text input

#### Date/Time Inputs
```tsx
<input type="date" className="input-field" />
<input type="time" className="input-field" />
<input type="datetime-local" className="input-field" />
```

**States:** Same as text input

### Cards

#### Basic Card
```tsx
<div className="card">
  Content here
</div>
```

**States:**
- Default: Subtle shadow
- Hover: Enhanced shadow + border color change
- Focus-within: Strong border + shadow ring

**Props:** Pairs with padding and optional styles

#### Card Component
```tsx
<Card title="Connections" sub="Integrations powering this client">
  {/* Content */}
</Card>
```

**Props:**
- `title` (string) — Card title
- `sub` (string) — Subtitle
- `right` (ReactNode) — Right-aligned content
- `children` (ReactNode) — Card body
- `pad` (number) — Padding (default 18)
- `style` (CSSProperties) — Custom styles

---

### Status Indicators

#### Status Pill
```tsx
<StatusPill status="sent" />
<StatusPill status="pending" />
<StatusPill status="failed" />
```

**Available statuses:**
- `sent`, `ok`, `up`, `delivered` — Success (green)
- `queued` — Processing (sage)
- `scheduled` — Scheduled (brand)
- `pending`, `busy` — Warning (sand)
- `failed`, `error` — Error (red)
- `nochange`, `skipped` — Neutral (gray)

**Features:**
- Colored dot indicator
- Status label
- Subtle background tint
- Hover: Elevation + scale

#### Badges/Pills
```tsx
<span className="pill">Status Label</span>
```

**States:**
- Default: Sand background
- Hover: Strong sand + elevation
- Focus: Shadow ring

---

### Tables

#### Table Structure
```tsx
<table>
  <thead>
    <tr>
      <th>Column 1</th>
      <th>Column 2</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Data 1</td>
      <td>Data 2</td>
    </tr>
  </tbody>
</table>
```

**Features:**
- Alternating row backgrounds (subtle sage tint)
- Hover rows highlight
- Focus-within highlighting
- Proper spacing and typography

**Usage:** Data display, lists, activities

---

## Navigation Components

### Breadcrumb
```tsx
import { Breadcrumb } from './components/Navigation';

<Breadcrumb />
```

**Features:**
- Auto-generates from current route
- Clickable segments for navigation
- Shows hierarchical path
- Responsive (hides on mobile)

**Example Output:**
```
Dashboard > Posters > Templates
```

### Page Header
```tsx
import { PageHeader } from './components/Navigation';

<PageHeader
  title="Templates"
  description="Percentage-based layouts that redraw across every format"
  action={{
    label: 'Create Template',
    icon: 'plus',
    onClick: () => handleCreate(),
  }}
  secondaryAction={{
    label: 'Refresh',
    icon: 'refresh',
    onClick: () => handleRefresh(),
  }}
  status={{
    label: 'Operational',
    type: 'success',
  }}
>
  {/* Optional: tabs or additional content */}
</PageHeader>
```

**Props:**
- `title` (string) — Page title (required)
- `description` (string) — Optional description
- `action` (object) — Primary action button
  - `label` (string)
  - `icon` (string)
  - `onClick` (function)
- `secondaryAction` (object) — Secondary action button (same structure)
- `status` (object) — Status badge
  - `label` (string)
  - `type` ('success' | 'warning' | 'error' | 'info')
- `children` (ReactNode) — Optional tabs or controls

---

## Form Elements

### Search Box
```tsx
import { SearchBox } from './components/ui';

<SearchBox
  value={query}
  onChange={setQuery}
  placeholder="Search..."
/>
```

### Segmented Control
```tsx
import { Segmented } from './components/ui';

<Segmented
  value={selected}
  onChange={setSelected}
  options={['all', 'sent', 'failed']}
/>
```

### Toggle
```tsx
import { Toggle } from './components/ui';

<Toggle on={isEnabled} onClick={() => setIsEnabled(!isEnabled)} />
```

---

## Interactive States

### Hover States

All interactive components respond to hover with visual feedback:

**Buttons**
- Background color shift
- Shadow elevation
- Smooth 150ms transition

**Inputs**
- Border color change (to sand)
- Subtle shadow addition
- Smooth 200ms transition

**Cards**
- Border color change
- Shadow elevation
- Background subtle shift

**Links**
- Color change
- Opacity shift
- Underline (when text-based)

### Focus States

All interactive elements show clear focus rings for keyboard navigation:

**Buttons**
- Colored shadow ring (3px)
- Smooth outline

**Inputs**
- Colored border (sand)
- Background tint
- 3px shadow ring

**Links**
- Colored shadow ring
- Slight underline

**Breadcrumbs**
- Color emphasis
- Optional underline

### Active/Pressed States

**Buttons**
- Slightly darker background
- Reduced shadow (pressed effect)
- Slight scale reduction (1px down transform)

**Icon Buttons**
- Colored tint background
- Scale reduction (0.96)
- Color emphasis

**Links**
- Darker color
- Slight opacity change

### Disabled States

All disabled elements show consistent styling:

- Reduced opacity (0.5-0.7)
- Desaturated colors
- `cursor: not-allowed`
- No hover/focus effects
- Clear visual distinction

---

## Accessibility

### WCAG AA Compliance

All components meet WCAG AA standards:

✅ **Color Contrast** — Minimum 4.5:1 for text  
✅ **Focus States** — Visible on all interactive elements  
✅ **Keyboard Navigation** — Full support via Tab/Enter/Space  
✅ **ARIA Labels** — Proper roles and labels  
✅ **Semantic HTML** — Proper element hierarchy  
✅ **Screen Readers** — Full support  

### Keyboard Navigation

**Tab** — Move focus forward  
**Shift+Tab** — Move focus backward  
**Enter/Space** — Activate buttons/links  
**Arrow Keys** — Navigate within selects/dropdowns  
**Escape** — Close modals/dropdowns  

### Focus Management

- Always visible focus rings (3px colored shadow)
- `:focus-visible` for keyboard-only focus (cleaner for mouse users)
- Proper focus order following DOM structure
- Focus restoration in modals

### Screen Reader Support

- `role` attributes on custom components
- `aria-label` on icon-only buttons
- `aria-describedby` for additional descriptions
- Semantic HTML structure
- Landmark regions (`<nav>`, `<main>`, etc.)

---

## Theming

### Theme Switching

Themes are controlled by the `data-theme` attribute on the root element:

```tsx
// Light theme (default)
document.documentElement.removeAttribute('data-theme');

// Dark theme
document.documentElement.setAttribute('data-theme', 'dark');
```

### Using Theme Context

```tsx
import { useThemeSwitcher } from './theme/useTheme';

export function ThemeToggle() {
  const { isDark, toggle } = useThemeSwitcher();
  return (
    <button onClick={toggle}>
      {isDark ? '🌙 Dark' : '☀️ Light'}
    </button>
  );
}
```

### Smooth Transitions

Theme switching includes smooth 300ms transitions:
```css
* {
  transition: background-color 300ms, color 300ms, border-color 300ms;
}
```

Respects `prefers-reduced-motion` for accessibility.

### Custom Themes

To add a new theme, define CSS variables in `src/styles/theme.css`:

```css
[data-theme="custom"] {
  --text-primary: #000000;
  --text-secondary: #333333;
  /* ... all other tokens ... */
}
```

---

## Best Practices

### Component Usage

**Do:**
- Use semantic HTML elements
- Include proper ARIA labels on custom components
- Provide clear focus states
- Use design tokens for styling
- Test with keyboard navigation
- Support theme switching

**Don't:**
- Use `<div>` for buttons (use `<button>`)
- Rely on color alone to convey information
- Remove focus outlines
- Hardcode colors (use tokens)
- Ignore accessibility requirements
- Break responsive design

### Performance

✅ **CSS Variables** — Instant theme switching without re-renders  
✅ **No Heavy Animations** — Smooth but performant transitions  
✅ **Event Delegation** — Reduced event listeners  
✅ **Lazy Loading** — Images and heavy components load on demand  

### Accessibility Best Practices

1. **Always provide alternatives to color:**
   ```tsx
   // ✅ Good: Status + icon + text
   <span className="pill">
     <Icon name="check" /> Complete
   </span>

   // ❌ Bad: Color only
   <span style={{ color: 'green' }}>✓</span>
   ```

2. **Keyboard support:**
   ```tsx
   // ✅ Good: Proper button element
   <button onClick={handleClick}>Action</button>

   // ❌ Bad: div pretending to be button
   <div onClick={handleClick}>Action</div>
   ```

3. **Focus management:**
   ```tsx
   // ✅ Good: Focus visible
   button:focus-visible {
     outline: 2px solid var(--brand-primary);
   }

   // ❌ Bad: No focus indication
   button:focus {
     outline: none;
   }
   ```

4. **Labels for form inputs:**
   ```tsx
   // ✅ Good: Proper labels
   <label htmlFor="email">Email Address</label>
   <input id="email" type="email" />

   // ❌ Bad: No association
   <input type="email" placeholder="Email" />
   ```

### Testing Components

When adding new components or states, test:

1. **Visual** — Compare light/dark themes
2. **Keyboard** — Tab through all interactive elements
3. **Screen Reader** — Test with NVDA, JAWS, or VoiceOver
4. **Responsive** — Check mobile, tablet, desktop
5. **States** — Test hover, focus, active, disabled

---

## Migration Guide

### From Old Component System

If updating from an older component system:

1. **Replace hardcoded colors with tokens:**
   ```tsx
   // Old
   const buttonColor = '#93CACA';

   // New
   <button className="btn btn-primary">Button</button>
   ```

2. **Use semantic components:**
   ```tsx
   // Old
   <div className="custom-card">

   // New
   <Card title="Title">Content</Card>
   ```

3. **Update state handling:**
   ```tsx
   // Old
   onMouseEnter={() => setHover(true)}

   // New
   // Use CSS :hover pseudo-class instead
   ```

---

## Troubleshooting

### Theme Not Switching

Check that:
- `ThemeProvider` wraps your app
- `data-theme` attribute is being set
- CSS variables are defined in `theme.css`
- Browser DevTools shows correct CSS variables

### Focus States Not Visible

Check that:
- Component has proper focus styling in theme.css
- No `outline: none` overriding focus
- Browser zoom is set to 100%
- CSS specificity isn't too high

### Colors Look Different in Dark Mode

Check that:
- Dark theme variables are defined in `[data-theme="dark"]`
- Color contrast still meets WCAG AA
- Theme switching is working (check DevTools)

---

## Version History

### v1.0.0 (2026-07-19) — Phase 5 Complete

✅ Design Token System  
✅ UI Primitives (buttons, forms, cards)  
✅ Navigation Components (breadcrumbs, page headers)  
✅ Interactive States (hover, focus, active, disabled)  
✅ Theming (light/dark with smooth transitions)  
✅ WCAG AA Accessibility  
✅ TypeScript Type Safety  
✅ Responsive Design  

---

## Resources

- **Theme System:** `src/theme/`
- **Components:** `src/components/`
- **Styles:** `src/styles/theme.css`
- **TypeScript Definitions:** `src/theme/types.ts`
- **Design Tokens:** `src/theme/tokens.ts` (light), `src/theme/dark.ts` (dark)

---

## Support

For component questions or issues:
1. Check this guide and the inline code comments
2. Review recent commits in `src/components/` and `src/theme/`
3. Open an issue with reproduction steps

---

**Generated:** 2026-07-19  
**Status:** Production Ready  
**Maintenance:** Ongoing
