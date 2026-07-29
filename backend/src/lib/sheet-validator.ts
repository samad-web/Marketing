import { z } from 'zod';

/**
 * Column name aliases that are accepted by the generation pipeline.
 * These mirror the aliases used in scheduleFromCells() and rowToPosterData().
 */
export const COLUMN_ALIASES = {
  headline: ['headline', 'title', 'concept', 'idea'],
  date: ['date', 'send date', 'send_date', 'scheduled', 'scheduled_for'],
  time: ['time', 'send time', 'send_time'],
  frequency: ['frequency', 'repeat'],
  caption: ['caption', 'message', 'text'],
  recipient_group: ['recipient_group', 'recipient group', 'recipients', 'group'],
  slug: ['slug', 'template'],
  kicker: ['kicker', 'tag', 'label', 'eyebrow'],
  sub: ['sub', 'subtitle', 'description', 'details', 'body'],
  cta: ['cta', 'call to action', 'button'],
  badge: ['badge', 'discount', 'offer'],
  logo: ['logo', 'brand'],
  accent: ['accent', 'color', 'primary'],
  accent_light: ['accent_light', 'accentlight'],
  bg: ['bg', 'background'],
  on: ['on', 'text_color', 'ink'],
};

export const REQUIRED_COLUMNS = ['headline', 'date'];
export const OPTIONAL_COLUMNS = ['time', 'frequency', 'caption', 'recipient_group', 'slug', 'kicker', 'sub', 'cta', 'badge', 'logo', 'accent', 'accent_light', 'bg', 'on'];

export interface SheetValidationResult {
  valid: boolean;
  missingRequired: string[];
  missingRequiredAliases: Record<string, string[]>;
  foundColumns: string[];
  warnings: string[];
}

/**
 * Normalize header by checking against all known aliases.
 * Returns a set of canonical column names found.
 */
export function normalizeHeaders(headers: string[]): Set<string> {
  const normalized = new Set<string>();
  const headerLower = headers.map(h => h.toLowerCase().trim());

  for (const [canonical, aliases] of Object.entries(COLUMN_ALIASES)) {
    for (const alias of aliases) {
      if (headerLower.includes(alias.toLowerCase())) {
        normalized.add(canonical);
        break; // Found this canonical column, move to next
      }
    }
  }

  return normalized;
}

/**
 * Validate sheet structure with alias support.
 * Returns detailed information about missing required columns and their accepted aliases.
 */
export function validateSheetStructure(headers: string[]): SheetValidationResult {
  const normalized = normalizeHeaders(headers);
  const foundColumns = Array.from(normalized);

  const missingRequired: string[] = [];
  const missingRequiredAliases: Record<string, string[]> = {};

  for (const required of REQUIRED_COLUMNS) {
    if (!normalized.has(required)) {
      missingRequired.push(required);
      missingRequiredAliases[required] = COLUMN_ALIASES[required as keyof typeof COLUMN_ALIASES] || [required];
    }
  }

  const warnings: string[] = [];

  // Warn if no optional columns found
  const hasOptional = OPTIONAL_COLUMNS.some(col => normalized.has(col));
  if (!hasOptional) {
    warnings.push(
      'No optional columns found. Posters will use default values for time, cta, colors, etc. ' +
      'Consider adding columns like: time, cta (call to action), accent (color), or description.'
    );
  }

  return {
    valid: missingRequired.length === 0,
    missingRequired,
    missingRequiredAliases,
    foundColumns,
    warnings,
  };
}

/**
 * Format validation error into a user-friendly message for the API response.
 * Includes the missing columns, accepted aliases, and action steps.
 */
export function formatValidationError(validation: SheetValidationResult): string {
  const lines: string[] = [];

  lines.push('Sheet structure is invalid. Missing required columns:');
  lines.push('');

  for (const col of validation.missingRequired) {
    const aliases = validation.missingRequiredAliases[col] || [col];
    lines.push(`  • ${col}`);
    lines.push(`    Use any of these column names: ${aliases.join(', ')}`);
  }

  lines.push('');
  lines.push(`Current columns in sheet: ${validation.foundColumns.length > 0 ? validation.foundColumns.join(', ') : '(none recognized)'}`);
  lines.push('');
  lines.push('To fix: Edit your Google Sheet and add the missing columns. Use any of the accepted names listed above.');
  lines.push('Example: If headline is missing, rename a column to "headline", "title", "concept", or "idea".');

  return lines.join('\n');
}
