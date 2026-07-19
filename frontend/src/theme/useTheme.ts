/**
 * useTheme Hook
 *
 * Provides convenient access to theme tokens and theme switching functionality.
 * Use this in components to access semantic color tokens.
 */

import { useThemeContext } from './ThemeContext';
import type { ColorTokens, DesignTokens } from './types';

/**
 * Hook to access the current theme tokens and theme functionality
 *
 * @example
 *   const { colors, currentTheme, setTheme } = useTheme();
 *   return <div style={{ color: colors.text.primary }} />
 */
export function useTheme() {
  const context = useThemeContext();
  return {
    currentTheme: context.currentTheme,
    tokens: context.tokens,
    colors: context.tokens.colors,
    setTheme: context.setTheme,
    isDark: context.currentTheme === 'dark',
  };
}

/**
 * Hook to access only the color tokens
 * More lightweight if you don't need theme switching
 *
 * @example
 *   const colors = useColors();
 *   return <div style={{ background: colors.background.primary }} />
 */
export function useColors(): ColorTokens {
  const { tokens } = useThemeContext();
  return tokens.colors;
}

/**
 * Hook to access only the full tokens object
 *
 * @example
 *   const tokens = useTokens();
 *   return <div style={{ color: tokens.colors.text.primary }} />
 */
export function useTokens(): DesignTokens {
  const { tokens } = useThemeContext();
  return tokens;
}

/**
 * Hook to access theme switching
 *
 * @example
 *   const { setTheme, isDark } = useThemeSwitcher();
 *   return (
 *     <button onClick={() => setTheme(isDark ? 'light' : 'dark')}>
 *       Toggle Theme
 *     </button>
 *   )
 */
export function useThemeSwitcher() {
  const { currentTheme, setTheme } = useThemeContext();
  return {
    currentTheme,
    setTheme,
    isDark: currentTheme === 'dark',
    toggle: () => setTheme(currentTheme === 'dark' ? 'light' : 'dark'),
  };
}

export default useTheme;
