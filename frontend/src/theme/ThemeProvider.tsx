/**
 * Theme Provider Component
 *
 * Wraps the application and provides theme functionality.
 * Handles theme persistence, switching, and CSS variable injection.
 */

import { ReactNode, useState, useEffect, useMemo } from 'react';
import { ThemeContext } from './ThemeContext';
import { generateCSSRuleSet, injectCSSVariables } from './cssVariables';
import { lightThemeTokens } from './tokens';
import { darkThemeTokens } from './dark';
import type { ThemeContextType, ThemeConfig } from './types';

interface ThemeProviderProps {
  children: ReactNode;
  defaultTheme?: 'light' | 'dark';
  persistTheme?: boolean;
}

/**
 * ThemeProvider Component
 *
 * Manages theme state and provides it to all child components.
 * Injects CSS variables and handles theme persistence.
 *
 * @example
 *   <ThemeProvider defaultTheme="light" persistTheme>
 *     <App />
 *   </ThemeProvider>
 */
export function ThemeProvider({
  children,
  defaultTheme = 'light',
  persistTheme = true,
}: ThemeProviderProps) {
  // Get initial theme from localStorage or default
  const [currentTheme, setCurrentTheme] = useState<string>(() => {
    if (!persistTheme) return defaultTheme;

    const stored = typeof window !== 'undefined'
      ? localStorage.getItem('theme-preference')
      : null;

    return (stored as 'light' | 'dark') || defaultTheme;
  });

  // Theme configurations
  const themes: Record<string, ThemeConfig> = useMemo(
    () => ({
      light: {
        name: 'light',
        colors: lightThemeTokens.colors,
      },
      dark: {
        name: 'dark',
        colors: darkThemeTokens.colors,
      },
    }),
    []
  );

  // Get current tokens based on theme
  const tokens = useMemo(() => {
    return currentTheme === 'dark' ? darkThemeTokens : lightThemeTokens;
  }, [currentTheme]);

  // Theme setter with persistence and DOM updates
  const handleSetTheme = (themeName: string) => {
    if (!themes[themeName]) {
      console.warn(`Theme "${themeName}" not found`);
      return;
    }

    setCurrentTheme(themeName);

    // Persist to localStorage
    if (persistTheme) {
      localStorage.setItem('theme-preference', themeName);
    }

    // Update DOM with smooth transition
    if (typeof document !== 'undefined') {
      const html = document.documentElement;

      // Add transition class for smooth animation
      html.classList.add('theme-transitioning');

      // Update theme attribute
      if (themeName === 'light') {
        html.removeAttribute('data-theme');
      } else {
        html.setAttribute('data-theme', themeName);
      }

      // Inject CSS variables
      injectCSSVariables(themeName === 'dark' ? darkThemeTokens : lightThemeTokens, html);

      // Remove transition class after animation completes
      setTimeout(() => {
        html.classList.remove('theme-transitioning');
      }, 300);
    }
  };

  // Initialize theme on mount
  useEffect(() => {
    if (typeof document !== 'undefined') {
      const html = document.documentElement;

      // Set initial data-theme attribute
      if (currentTheme !== 'light') {
        html.setAttribute('data-theme', currentTheme);
      }

      // Inject initial CSS variables
      const initialTokens = currentTheme === 'dark' ? darkThemeTokens : lightThemeTokens;
      injectCSSVariables(initialTokens, html);
    }
  }, [currentTheme]);

  // Inject a <style> tag with all CSS variables (for better performance)
  useEffect(() => {
    if (typeof document === 'undefined') return;

    // Check if we already have a theme stylesheet
    let styleTag = document.getElementById('theme-variables');
    if (!styleTag) {
      styleTag = document.createElement('style');
      styleTag.id = 'theme-variables';
      document.head.appendChild(styleTag);
    }

    // Generate and inject CSS rules for both themes
    const lightCSS = generateCSSRuleSet(lightThemeTokens, ':root');
    const darkCSS = generateCSSRuleSet(darkThemeTokens, '[data-theme="dark"]');

    styleTag.textContent = `${lightCSS}\n\n${darkCSS}`;
  }, []);

  const value: ThemeContextType = {
    currentTheme,
    tokens,
    setTheme: handleSetTheme,
    themes,
  };

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export default ThemeProvider;
