/**
 * Dynamic text measurement service for accurate font sizing.
 * Replaces hardcoded 0.56em heuristic with adaptive measurement based on font metrics.
 *
 * Supports:
 * - Font-specific character width tables (Bricolage Grotesque, Hanken Grotesk, Space Mono)
 * - Dynamic width calculation based on character composition
 * - Letter-spacing adjustment
 * - Font weight adjustment
 */

/** Font metric profiles (average character widths as % of em) */
const FONT_METRICS = {
  'Bricolage Grotesque': {
    // Display face, slightly wider than average
    normal: {
      lowercase: 0.54,  // average lowercase width
      uppercase: 0.62,  // uppercase tends to be wider
      digits: 0.58,
      spaces: 0.28,
      punctuation: 0.35,
    },
    bold: {
      lowercase: 0.56,  // bold slightly reduces counter space
      uppercase: 0.65,
      digits: 0.60,
      spaces: 0.28,
      punctuation: 0.38,
    },
  },
  'Hanken Grotesk': {
    // UI font, slightly condensed
    normal: {
      lowercase: 0.50,
      uppercase: 0.58,
      digits: 0.54,
      spaces: 0.28,
      punctuation: 0.32,
    },
    bold: {
      lowercase: 0.52,
      uppercase: 0.60,
      digits: 0.56,
      spaces: 0.28,
      punctuation: 0.34,
    },
  },
  'Space Mono': {
    // Monospace, all characters same width
    normal: {
      lowercase: 0.60,
      uppercase: 0.60,
      digits: 0.60,
      spaces: 0.60,
      punctuation: 0.60,
    },
    bold: {
      lowercase: 0.60,
      uppercase: 0.60,
      digits: 0.60,
      spaces: 0.60,
      punctuation: 0.60,
    },
  },
};

export interface CharacterMetrics {
  lowercase: number;
  uppercase: number;
  digits: number;
  spaces: number;
  punctuation: number;
}

export interface TextMeasurement {
  width: number;
  characterCount: number;
  averageCharWidth: number;
}

/**
 * Get font metrics, with fallback to Hanken Grotesk defaults.
 */
function getFontMetrics(fontFamily: string, weight: number | string): CharacterMetrics {
  // Normalize font family name (extract first font from fallback list)
  const primaryFont = fontFamily.split(',')[0].trim();

  // Find matching font (case-insensitive, fuzzy match)
  let metrics = Object.entries(FONT_METRICS).find(([key]) =>
    primaryFont.toLowerCase().includes(key.toLowerCase()) ||
    key.toLowerCase().includes(primaryFont.toLowerCase())
  )?.[1];

  if (!metrics) {
    metrics = FONT_METRICS['Hanken Grotesk']; // Default fallback
  }

  // Select weight variant (400/450 = normal, 700/800 = bold)
  const weightNum = typeof weight === 'string' ? parseInt(weight) : weight;
  const variant = weightNum >= 700 ? 'bold' : 'normal';

  return metrics[variant] || metrics.normal;
}

/**
 * Classify a character into its type for width calculation.
 */
function classifyCharacter(char: string): keyof CharacterMetrics {
  if (char === ' ' || char === '\t' || char === ' ') return 'spaces';
  if (/[a-z]/.test(char)) return 'lowercase';
  if (/[A-Z]/.test(char)) return 'uppercase';
  if (/[0-9]/.test(char)) return 'digits';
  return 'punctuation'; // Everything else (-, ., !, ?, etc.)
}

/**
 * Calculate text width dynamically based on font and character composition.
 * Accounts for:
 * - Font family specific character widths
 * - Font weight variations
 * - Actual character composition (W vs i variance)
 * - Letter-spacing adjustments
 *
 * @param text - The text to measure
 * @param fontSize - Font size in pixels
 * @param fontFamily - Font family (CSS format, can include fallbacks)
 * @param fontWeight - Font weight (400, 700, 800, etc. or 'normal', 'bold')
 * @param letterSpacing - Letter spacing in pixels or em (optional)
 * @returns Width in pixels
 */
export function measureText(
  text: string,
  fontSize: number,
  fontFamily: string = 'Hanken Grotesk, sans-serif',
  fontWeight: number | string = 400,
  letterSpacing: number = 0,
): number {
  if (!text || text.length === 0) return 0;

  const metrics = getFontMetrics(fontFamily, fontWeight);

  // Calculate width based on character composition
  let totalWidth = 0;
  for (const char of text) {
    const charType = classifyCharacter(char);
    const charWidth = metrics[charType];
    totalWidth += charWidth;
  }

  // Convert from em units to pixels
  const baseWidth = totalWidth * fontSize;

  // Add letter spacing (if it's a number, it's in pixels; if em, need to convert)
  const charCount = text.length;
  const letterSpacingPx = typeof letterSpacing === 'number'
    ? letterSpacing * (charCount - 1)  // Applied between characters
    : 0;

  return baseWidth + letterSpacingPx;
}

/**
 * Measure text dimensions including analysis metrics.
 */
export function measureTextDetailed(
  text: string,
  fontSize: number,
  fontFamily: string = 'Hanken Grotesk, sans-serif',
  fontWeight: number | string = 400,
  letterSpacing: number = 0,
): TextMeasurement {
  const width = measureText(text, fontSize, fontFamily, fontWeight, letterSpacing);
  return {
    width,
    characterCount: text.length,
    averageCharWidth: width / (text.length || 1),
  };
}

/**
 * Find optimal font size to fit text in a box width.
 * Returns the largest size where text fits within the box.
 *
 * @param text - Text to fit
 * @param boxWidth - Available width in pixels
 * @param startSize - Initial font size guess
 * @param fontFamily - Font family
 * @param fontWeight - Font weight
 * @param letterSpacing - Letter spacing
 * @param minSize - Minimum acceptable font size
 * @param step - Step size for binary search (default 0.5)
 * @returns Optimal font size in pixels
 */
export function findOptimalFontSize(
  text: string,
  boxWidth: number,
  startSize: number,
  fontFamily: string = 'Hanken Grotesk, sans-serif',
  fontWeight: number | string = 400,
  letterSpacing: number = 0,
  minSize: number = 8,
  step: number = 0.5,
): number {
  // Binary search for optimal size
  let low = minSize;
  let high = startSize;
  let optimal = minSize;

  while (high - low > step) {
    const mid = (low + high) / 2;
    const width = measureText(text, mid, fontFamily, fontWeight, letterSpacing);

    if (width <= boxWidth) {
      optimal = mid;
      low = mid;
    } else {
      high = mid;
    }
  }

  return Math.max(minSize, optimal);
}

/**
 * Create a measure function compatible with layout.service.autoFitFontSize.
 * Returns a function that takes (text, size) and returns width in pixels.
 * Useful for gradual refactoring from the old heuristic.
 */
export function createMeasureFunction(
  fontFamily: string = 'Hanken Grotesk, sans-serif',
  fontWeight: number | string = 400,
  letterSpacing: number = 0,
): (text: string, size: number) => number {
  return (text: string, size: number) =>
    measureText(text, size, fontFamily, fontWeight, letterSpacing);
}

/**
 * Calculate the average width multiplier for compatibility with legacy code.
 * This is useful for understanding the old heuristic's accuracy.
 *
 * @param fontFamily - Font family to analyze
 * @param fontWeight - Font weight to analyze
 * @returns Average character width as percentage of em
 */
export function getAverageCharWidthMultiplier(
  fontFamily: string = 'Hanken Grotesk, sans-serif',
  fontWeight: number | string = 400,
): number {
  const metrics = getFontMetrics(fontFamily, fontWeight);
  // Weighted average: assume normal English text composition
  return (
    metrics.lowercase * 0.60 +
    metrics.uppercase * 0.10 +
    metrics.digits * 0.15 +
    metrics.spaces * 0.10 +
    metrics.punctuation * 0.05
  );
}
