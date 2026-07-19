/**
 * Theme Context
 *
 * React context for managing the current theme and providing token access
 * throughout the application.
 */

import { createContext, useContext } from 'react';
import type { ThemeContextType, DesignTokens } from './types';
import { lightThemeTokens } from './tokens';
import { darkThemeTokens } from './dark';

/**
 * Default context value with light theme
 */
export const defaultThemeContextValue: ThemeContextType = {
  currentTheme: 'light',
  tokens: lightThemeTokens,
  setTheme: () => {},
  themes: {
    light: {
      name: 'light',
      colors: lightThemeTokens.colors,
    },
    dark: {
      name: 'dark',
      colors: darkThemeTokens.colors,
    },
  },
};

/**
 * Theme Context
 * Provides theme name, tokens, and setTheme function to components
 */
export const ThemeContext = createContext<ThemeContextType>(defaultThemeContextValue);

/**
 * Hook to access the theme context
 *
 * @example
 *   const { currentTheme, tokens, setTheme } = useTheme();
 *
 * @throws Error if used outside ThemeProvider
 */
export function useThemeContext(): ThemeContextType {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useThemeContext must be used within ThemeProvider');
  }
  return context;
}

export default ThemeContext;
