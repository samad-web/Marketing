/**
 * Theme System — Public API
 *
 * Export all theme utilities for easy access throughout the application.
 */

// Types
export type {
  ColorTokens,
  SpacingTokens,
  RadiusTokens,
  TypographyTokens,
  DesignTokens,
  ThemeConfig,
  ThemeContextType,
} from './types';

// Tokens
export { lightThemeTokens, default as tokens } from './tokens';
export { darkThemeTokens } from './dark';

// CSS Variables
export {
  generateCSSVariables,
  generateCSSRuleSet,
  generateThemedCSSRuleSet,
  injectCSSVariables,
  getCSSVariable,
  cssVar,
  cssVarCompose,
} from './cssVariables';

// Context
export { ThemeContext, useThemeContext, defaultThemeContextValue } from './ThemeContext';

// Hooks
export {
  useTheme,
  useColors,
  useTokens,
  useThemeSwitcher,
} from './useTheme';

// Provider
export { ThemeProvider } from './ThemeProvider';

export default {};
