/**
 * Design Token System — Type Definitions
 *
 * This module defines the complete structure of the design token system.
 * Every token must conform to this structure for full type safety and consistency.
 */

// Core semantic color tokens organized by purpose
export interface ColorTokens {
  // ============================================================
  // BACKGROUNDS
  // ============================================================
  background: {
    // Primary page/viewport background
    primary: string;
    // Secondary surface (sidebar, secondary panels)
    secondary: string;
    // Card/container backgrounds
    surface: string;
    // Hover state for surfaces
    surfaceHover: string;
    // Overlay/modal backgrounds (with transparency intended)
    overlay: string;
  };

  // ============================================================
  // TEXT / TYPOGRAPHY
  // ============================================================
  text: {
    // Primary text (headings, body)
    primary: string;
    // Secondary text (supporting text, descriptions)
    secondary: string;
    // Tertiary text (metadata, labels)
    tertiary: string;
    // Disabled/muted text
    muted: string;
    // Inverted text (light on dark, for overlays)
    inverse: string;
  };

  // ============================================================
  // BORDERS & DIVIDERS
  // ============================================================
  border: {
    // Default border color (form inputs, cards)
    default: string;
    // Subtle border (dividers, reduced contrast)
    subtle: string;
    // Strong border (active state)
    strong: string;
    // Hover border state
    hover: string;
  };

  // ============================================================
  // INTERACTIVE ELEMENTS
  // ============================================================
  button: {
    // Primary action (CTA, important actions)
    primary: string;
    primaryText: string;
    primaryHover: string;

    // Secondary action (alternative actions)
    secondary: string;
    secondaryText: string;
    secondaryHover: string;

    // Ghost/tertiary action (low-emphasis)
    ghost: string;
    ghostText: string;
    ghostHover: string;

    // Accent button (branded/special)
    accent: string;
    accentText: string;
    accentHover: string;

    // Disabled state
    disabled: string;
    disabledText: string;
  };

  // ============================================================
  // FORMS & INPUTS
  // ============================================================
  input: {
    // Background
    background: string;
    // Border
    border: string;
    // Text
    text: string;
    // Placeholder
    placeholder: string;
    // Focus border
    focusBorder: string;
    // Focus background
    focusBackground: string;
  };

  // ============================================================
  // NAVIGATION
  // ============================================================
  navigation: {
    // Default nav item
    default: string;
    defaultText: string;
    // Hover nav item
    hover: string;
    hoverText: string;
    // Active nav item (current page)
    active: string;
    activeText: string;
    // Badge/indicator
    badge: string;
    badgeText: string;
  };

  // ============================================================
  // CARDS & PANELS
  // ============================================================
  card: {
    // Default card background
    background: string;
    // Card border
    border: string;
    // Hover state
    hover: string;
    // Active/selected state
    active: string;
  };

  // ============================================================
  // STATUS & SEMANTIC COLORS
  // ============================================================
  status: {
    // Success (positive action, valid)
    success: string;
    successLight: string;
    successText: string;

    // Warning (caution, alert)
    warning: string;
    warningLight: string;
    warningText: string;

    // Error (failure, invalid)
    error: string;
    errorLight: string;
    errorText: string;

    // Info (informational)
    info: string;
    infoLight: string;
    infoText: string;

    // Processing/Loading
    processing: string;
    processingLight: string;
    processingText: string;
  };

  // ============================================================
  // ICONS
  // ============================================================
  icon: {
    // Default icon color
    default: string;
    // Active/highlight icon
    active: string;
    // Disabled icon
    disabled: string;
    // Inverted icon (on dark backgrounds)
    inverse: string;
  };

  // ============================================================
  // SHADOWS
  // ============================================================
  shadow: {
    // Small shadow (subtle elevation)
    sm: string;
    // Medium shadow (elevated elements)
    md: string;
    // Large shadow (modal dialogs, top-level)
    lg: string;
  };

  // ============================================================
  // BRAND / ACCENT COLORS
  // ============================================================
  brand: {
    // Primary brand color
    primary: string;
    // Brand color for text
    primaryText: string;
    // Brand color for accents/soft backgrounds
    accent: string;
    // Secondary brand/accent (pop/highlight)
    secondary: string;
    secondaryText: string;
  };

  // ============================================================
  // OPACITY / ALPHA OVERLAYS
  // ============================================================
  overlay: {
    // Light overlay (15% opacity, for subtle highlighting)
    light: string;
    // Medium overlay (25% opacity)
    medium: string;
    // Dark overlay (45% opacity, for modals)
    dark: string;
    // Very dark overlay (55% opacity)
    darker: string;
  };

  // ============================================================
  // TEMPLATE COLOR PALETTE
  // ============================================================
  palette: {
    // Template layer colors (used in template editor)
    color1: string;
    color2: string;
    color3: string;
    color4: string;
    color5: string;
    color6: string;
  };

  // ============================================================
  // UTILITY COLORS
  // ============================================================
  utility: {
    // Pure white (for critical uses, e.g., icons on brand)
    white: string;
    // Pure black (for critical uses)
    black: string;
  };
}

// Spacing and sizing tokens
export interface SpacingTokens {
  xs: string;
  sm: string;
  md: string;
  lg: string;
  xl: string;
}

// Radius/border-radius tokens
export interface RadiusTokens {
  sm: string;
  md: string;
  lg: string;
}

// Typography tokens
export interface TypographyTokens {
  display: string;
  ui: string;
  mono: string;
}

// Complete design token structure
export interface DesignTokens {
  colors: ColorTokens;
  spacing: SpacingTokens;
  radius: RadiusTokens;
  typography: TypographyTokens;
}

// Theme configuration (maps tokens to actual values)
export interface ThemeConfig {
  name: string;
  colors: ColorTokens;
}

// Theme context shape
export interface ThemeContextType {
  currentTheme: string;
  tokens: DesignTokens;
  setTheme: (themeName: string) => void;
  themes: Record<string, ThemeConfig>;
}
