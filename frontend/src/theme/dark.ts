/**
 * Dark Theme Tokens — Deep Navy
 *
 * Official EVOKZ Dark Mode Theme
 * Palette: Deep navy with warm sand and sky blue accents
 */

import type { DesignTokens } from './types';

export const darkThemeTokens: DesignTokens = {
  colors: {
    // ============================================================
    // BACKGROUNDS
    // ============================================================
    background: {
      primary: '#0F1E3F',    // Deep navy background
      secondary: '#213A56',  // Deep blue secondary
      surface: '#213A56',    // Cards, containers
      surfaceHover: '#2D4A68', // Lighter hover
      overlay: 'rgba(0, 0, 0, 0.55)', // Dark overlay
    },

    // ============================================================
    // TEXT / TYPOGRAPHY
    // ============================================================
    text: {
      primary: '#FFFFFF',    // White text
      secondary: 'rgba(255, 255, 255, 0.72)', // Secondary text
      tertiary: 'rgba(255, 255, 255, 0.45)', // Tertiary text
      muted: 'rgba(255, 255, 255, 0.45)',
      inverse: '#0F1E3F',    // Dark on light
    },

    // ============================================================
    // BORDERS & DIVIDERS
    // ============================================================
    border: {
      default: 'rgba(255, 255, 255, 0.08)', // Subtle border
      subtle: 'rgba(255, 255, 255, 0.04)',  // Very subtle
      strong: '#CDAA80',     // Sand border (active)
      hover: 'rgba(255, 255, 255, 0.12)',   // Hover border
    },

    // ============================================================
    // INTERACTIVE ELEMENTS
    // ============================================================
    button: {
      primary: '#CDAA80',    // Warm sand primary
      primaryText: '#0F1E3F',
      primaryHover: '#B8956A', // Darker sand

      secondary: '#6D8FA3',  // Sky blue secondary
      secondaryText: '#FFFFFF',
      secondaryHover: '#5A7B8F', // Darker sky

      ghost: '#213A56',      // Dark ghost
      ghostText: '#FFFFFF',
      ghostHover: '#2D4A68',

      accent: '#93CACA',     // Sage accent
      accentText: '#0F1E3F',
      accentHover: '#7BB5B5',

      disabled: 'rgba(255, 255, 255, 0.15)',
      disabledText: 'rgba(255, 255, 255, 0.45)',
    },

    // ============================================================
    // FORMS & INPUTS
    // ============================================================
    input: {
      background: '#213A56',
      border: 'rgba(255, 255, 255, 0.08)',
      text: '#FFFFFF',
      placeholder: 'rgba(255, 255, 255, 0.45)',
      focusBorder: '#CDAA80',
      focusBackground: '#213A56',
    },

    // ============================================================
    // NAVIGATION
    // ============================================================
    navigation: {
      default: '#0F1E3F',    // Deep navy sidebar
      defaultText: 'rgba(255, 255, 255, 0.72)',
      hover: '#213A56',      // Hover background
      hoverText: '#FFFFFF',
      active: 'rgba(205, 170, 128, 0.15)', // Sand tint
      activeText: '#CDAA80',
      badge: '#213A56',
      badgeText: 'rgba(255, 255, 255, 0.72)',
    },

    // ============================================================
    // CARDS & PANELS
    // ============================================================
    card: {
      background: '#213A56',
      border: 'rgba(255, 255, 255, 0.08)',
      hover: '#2D4A68',
      active: 'rgba(205, 170, 128, 0.10)',
    },

    // ============================================================
    // STATUS & SEMANTIC COLORS
    // ============================================================
    status: {
      success: '#93CACA',    // Sage success
      successLight: 'rgba(147, 202, 202, 0.15)',
      successText: '#93CACA',

      warning: '#CDAA80',    // Sand warning
      warningLight: 'rgba(205, 170, 128, 0.15)',
      warningText: '#CDAA80',

      error: '#E89B9B',      // Soft red for dark
      errorLight: 'rgba(232, 155, 155, 0.15)',
      errorText: '#E89B9B',

      info: '#6D8FA3',       // Sky blue info
      infoLight: 'rgba(109, 143, 163, 0.15)',
      infoText: '#6D8FA3',

      processing: '#93CACA', // Sage processing
      processingLight: 'rgba(147, 202, 202, 0.15)',
      processingText: '#93CACA',
    },

    // ============================================================
    // ICONS
    // ============================================================
    icon: {
      default: 'rgba(255, 255, 255, 0.72)',
      active: '#CDAA80',     // Sand active
      disabled: 'rgba(255, 255, 255, 0.25)',
      inverse: '#0F1E3F',
    },

    // ============================================================
    // SHADOWS
    // ============================================================
    shadow: {
      sm: '0 1px 3px rgba(0, 0, 0, 0.3), 0 1px 2px rgba(0, 0, 0, 0.2)',
      md: '0 4px 12px rgba(0, 0, 0, 0.35), 0 2px 6px rgba(0, 0, 0, 0.25)',
      lg: '0 12px 32px rgba(0, 0, 0, 0.45), 0 6px 16px rgba(0, 0, 0, 0.35)',
    },

    // ============================================================
    // BRAND / ACCENT COLORS
    // ============================================================
    brand: {
      primary: '#CDAA80',    // Warm sand primary
      primaryText: '#0F1E3F',
      accent: '#93CACA',     // Sage accent
      secondary: '#6D8FA3',  // Sky blue
      secondaryText: '#FFFFFF',
    },

    // ============================================================
    // OPACITY / ALPHA OVERLAYS
    // ============================================================
    overlay: {
      light: 'rgba(255, 255, 255, 0.04)',
      medium: 'rgba(255, 255, 255, 0.08)',
      dark: 'rgba(0, 0, 0, 0.45)',
      darker: 'rgba(0, 0, 0, 0.55)',
    },

    // ============================================================
    // TEMPLATE COLOR PALETTE
    // ============================================================
    palette: {
      color1: '#CDAA80',     // Sand
      color2: '#6D8FA3',     // Sky
      color3: '#93CACA',     // Sage
      color4: '#213A56',     // Deep blue
      color5: '#0F1E3F',     // Deep navy
      color6: '#FFFFFF',     // Cream/white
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

export default darkThemeTokens;
