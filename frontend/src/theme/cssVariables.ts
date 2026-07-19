/**
 * CSS Variables Generator
 *
 * Converts semantic tokens into CSS custom properties.
 * Flattens the nested token structure for use in CSS.
 */

import type { DesignTokens } from './types';

/**
 * Converts a nested token object into flat CSS variable declarations.
 *
 * Example:
 *   { colors: { text: { primary: '#000' } } }
 *   becomes:
 *   { '--text-primary': '#000' }
 */
export function generateCSSVariables(tokens: DesignTokens): Record<string, string> {
  const cssVars: Record<string, string> = {};

  // Helper to flatten nested objects with dot notation
  const flatten = (obj: Record<string, any>, prefix = ''): void => {
    Object.entries(obj).forEach(([key, value]) => {
      const varName = prefix ? `${prefix}-${key}` : key;

      if (value && typeof value === 'object' && !Array.isArray(value)) {
        // Recurse into nested objects
        flatten(value as Record<string, any>, varName);
      } else {
        // Add to CSS variables (with -- prefix)
        cssVars[`--${varName}`] = value as string;
      }
    });
  };

  flatten(tokens);
  return cssVars;
}

/**
 * Generates a CSS string with all variables defined.
 * Use this to inject into a <style> tag or write to a .css file.
 *
 * @example
 *   const css = generateCSSRuleSet(tokens);
 *   // :root {
 *   //   --text-primary: #000;
 *   //   --text-secondary: #666;
 *   //   ...
 *   // }
 */
export function generateCSSRuleSet(
  tokens: DesignTokens,
  selector = ':root'
): string {
  const cssVars = generateCSSVariables(tokens);
  const declarations = Object.entries(cssVars)
    .map(([key, value]) => `  ${key}: ${value};`)
    .join('\n');

  return `${selector} {\n${declarations}\n}`;
}

/**
 * Generates a scoped CSS rule set for theme switching via data attribute.
 *
 * @example
 *   const lightCSS = generateCSSRuleSet(lightThemeTokens);
 *   const darkCSS = generateCSSRuleSet(darkThemeTokens, '[data-theme="dark"]');
 */
export function generateThemedCSSRuleSet(
  tokens: DesignTokens,
  themeName: string
): string {
  const selector = themeName === 'light' ? ':root' : `[data-theme="${themeName}"]`;
  return generateCSSRuleSet(tokens, selector);
}

/**
 * Injects CSS variables into the DOM by setting style attributes on an element.
 * Useful for runtime theme switching without CSS injection.
 *
 * @example
 *   const root = document.documentElement;
 *   injectCSSVariables(lightThemeTokens, root);
 */
export function injectCSSVariables(
  tokens: DesignTokens,
  element: HTMLElement = document.documentElement
): void {
  const cssVars = generateCSSVariables(tokens);

  Object.entries(cssVars).forEach(([key, value]) => {
    element.style.setProperty(key, value);
  });
}

/**
 * Retrieves a CSS variable value from computed styles.
 *
 * @example
 *   const brandColor = getCSSVariable('--text-primary');
 *   // Returns: '#000000'
 */
export function getCSSVariable(varName: string): string {
  const cleanName = varName.startsWith('--') ? varName : `--${varName}`;
  return getComputedStyle(document.documentElement)
    .getPropertyValue(cleanName)
    .trim();
}

/**
 * Creates a reusable CSS variable reference for use in inline styles.
 *
 * @example
 *   const textColor = cssVar('text-primary');
 *   // Returns: 'var(--text-primary)'
 *
 *   // Usage in inline styles:
 *   <div style={{ color: cssVar('text-primary') }} />
 */
export function cssVar(varName: string): string {
  const cleanName = varName.startsWith('--') ? varName : `--${varName}`;
  return `var(${cleanName})`;
}

/**
 * Composes multiple CSS variables into a single value.
 * Useful for complex properties like shadows, gradients.
 *
 * @example
 *   const shadow = cssVarCompose('var(--shadow-sm)');
 *   // Returns: 'var(--shadow-sm)'
 */
export function cssVarCompose(...varNames: string[]): string {
  return varNames.map((name) => cssVar(name)).join(', ');
}
