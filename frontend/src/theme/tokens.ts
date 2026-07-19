/**
 * Design Token Definitions — Sage Accent Light Theme (Polished)
 *
 * Official EVOKZ Light Mode Theme
 * Complete palette utilization:
 * - Deep Navy (#0F1E3F): Primary text, icons, headers
 * - Warm Sand (#CDAA80): Secondary actions, highlights, accents
 * - Sky Blue (#6D8FA3): Links, secondary UI, charts
 * - Sage Accent (#93CACA): Primary actions, success, interactive
 * - Soft Cream (#DBD0BE): Borders, alternates, subtle sections
 * - Deep Blue (#213A56): Accents, emphasis
 */

import type { DesignTokens } from './types';

export const lightThemeTokens: DesignTokens = {
  colors: {
    // ============================================================
    // BACKGROUNDS
    // ============================================================
    background: {
      primary: '#FAFAF9',    // Softer cream (almost white)
      secondary: '#93CACA',  // Sage accent (sidebar)
      surface: '#FFFFFF',    // Pure white cards
      surfaceHover: '#F9F8F6', // Very subtle hover
      overlay: 'rgba(15, 30, 63, 0.35)', // Navy overlay
    },

    // ============================================================
    // TEXT / TYPOGRAPHY
    // ============================================================
    text: {
      primary: '#0F1E3F',    // Deep navy text
      secondary: '#213A56',  // Deep blue secondary
      tertiary: '#6D8FA3',   // Sky blue tertiary
      muted: 'rgba(15, 30, 63, 0.50)',
      inverse: '#FFFFFF',
    },

    // ============================================================
    // BORDERS & DIVIDERS
    // ============================================================
    border: {
      default: '#E8E3D8',    // Soft cream border (more refined)
      subtle: 'rgba(205, 170, 128, 0.12)', // Sand subtle
      strong: '#CDAA80',     // Warm sand strong border
      hover: '#CDAA80',      // Sand hover border
    },

    // ============================================================
    // INTERACTIVE ELEMENTS
    // ============================================================
    button: {
      primary: '#93CACA',    // Sage primary
      primaryText: '#FFFFFF',
      primaryHover: '#7BB5B5', // Darker sage

      secondary: '#CDAA80',  // Warm sand secondary
      secondaryText: '#FFFFFF',
      secondaryHover: '#B8956A', // Darker sand

      ghost: '#FFFFFF',      // White ghost
      ghostText: '#0F1E3F',
      ghostHover: '#F9F8F6',

      accent: '#6D8FA3',     // Sky blue accent
      accentText: '#FFFFFF',
      accentHover: '#5A7B8F',

      disabled: '#E8E3D8',
      disabledText: '#999999',
    },

    // ============================================================
    // FORMS & INPUTS
    // ============================================================
    input: {
      background: '#FFFFFF',
      border: '#E8E3D8',
      text: '#0F1E3F',
      placeholder: '#999999',
      focusBorder: '#CDAA80', // Warm sand focus
      focusBackground: '#FFFEF9',
    },

    // ============================================================
    // NAVIGATION
    // ============================================================
    navigation: {
      default: '#93CACA',     // Sage sidebar background
      defaultText: '#FFFFFF', // White text on sage
      hover: '#7BB5B5',       // Darker sage hover
      hoverText: '#FFFFFF',
      active: '#CDAA80',      // Warm sand active background
      activeText: '#FFFFFF',  // White text on sand
      badge: '#F0E8E0',       // Light sand badge
      badgeText: '#213A56',   // Navy badge text
    },

    // ============================================================
    // CARDS & PANELS
    // ============================================================
    card: {
      background: '#FFFFFF',
      border: '#E8E3D8',      // Soft cream border
      hover: '#FAFAF9',       // Subtle hover
      active: 'rgba(205, 170, 128, 0.08)', // Sand tint
    },

    // ============================================================
    // STATUS & SEMANTIC COLORS
    // ============================================================
    status: {
      success: '#93CACA',    // Sage success
      successLight: '#E8F5F5',
      successText: '#2D5F5F',

      warning: '#CDAA80',    // Warm sand warning
      warningLight: '#F9F0E3',
      warningText: '#6B5A3F',

      error: '#D97777',      // Soft red error
      errorLight: '#FBE8E8',
      errorText: '#8B2E2E',

      info: '#6D8FA3',       // Sky blue info
      infoLight: '#EBF2F7',
      infoText: '#2A3F56',

      processing: '#93CACA', // Sage processing
      processingLight: '#E8F5F5',
      processingText: '#2D5F5F',
    },

    // ============================================================
    // ICONS
    // ============================================================
    icon: {
      default: '#6D8FA3',    // Sky blue default
      active: '#CDAA80',     // Warm sand active
      disabled: '#CCCCCC',
      inverse: '#FFFFFF',
    },

    // ============================================================
    // SHADOWS
    // ============================================================
    shadow: {
      sm: '0 1px 3px rgba(15, 30, 63, 0.08), 0 1px 2px rgba(15, 30, 63, 0.06)',
      md: '0 4px 12px rgba(15, 30, 63, 0.10), 0 2px 6px rgba(15, 30, 63, 0.06)',
      lg: '0 12px 28px rgba(15, 30, 63, 0.14), 0 6px 14px rgba(15, 30, 63, 0.08)',
    },

    // ============================================================
    // BRAND / ACCENT COLORS
    // ============================================================
    brand: {
      primary: '#93CACA',    // Sage primary
      primaryText: '#FFFFFF',
      accent: '#CDAA80',     // Warm sand accent
      secondary: '#6D8FA3',  // Sky blue secondary
      secondaryText: '#FFFFFF',
    },

    // ============================================================
    // OPACITY / ALPHA OVERLAYS
    // ============================================================
    overlay: {
      light: 'rgba(15, 30, 63, 0.04)',
      medium: 'rgba(15, 30, 63, 0.08)',
      dark: 'rgba(15, 30, 63, 0.35)',
      darker: 'rgba(15, 30, 63, 0.55)',
    },

    // ============================================================
    // TEMPLATE COLOR PALETTE
    // ============================================================
    palette: {
      color1: '#93CACA',     // Sage
      color2: '#6D8FA3',     // Sky
      color3: '#CDAA80',     // Sand
      color4: '#213A56',     // Deep blue
      color5: '#0F1E3F',     // Deep navy
      color6: '#E8E3D8',     // Cream
    },

    // ============================================================
    // UTILITY COLORS
    // ============================================================
    utility: {
      white: '#FFFFFF',
      black: '#0F1E3F',
    },
  },

  spacing: {
    xs: '8px',
    sm: '12px',
    md: '16px',
    lg: '24px',
    xl: '32px',
  },

  radius: {
    sm: '10px',
    md: '16px',
    lg: '26px',
  },

  typography: {
    display: "'Bricolage Grotesque', 'Hanken Grotesk', sans-serif",
    ui: "'Hanken Grotesk', system-ui, sans-serif",
    mono: "'Space Mono', ui-monospace, monospace",
  },
};

export default lightThemeTokens;
