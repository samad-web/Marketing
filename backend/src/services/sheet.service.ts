import { google } from 'googleapis';
import type { Client } from '@prisma/client';
import { authForClient } from './google.service.js';
import { rowHash } from '../lib/crypto.js';
import { env } from '../config/env.js';
import { concurrentLimiter } from '../lib/concurrent-limiter.js';
import { withRetry, RETRY_PRESETS } from '../lib/api-retry.js';
import { getOrCreateCircuitBreaker } from '../lib/circuit-breaker.js';
import { logger } from '../lib/logger.js';

/** Effective sheet id/range: per-client value, else the global env default. */
export function effectiveSheet(client: Client): { sheetId: string; range: string } {
  return {
    sheetId: client.sheetId || env.google.sheetId,
    range: client.sheetRange || env.google.sheetRange,
  };
}

// Circuit breaker for Google Sheets API
const sheetsCircuitBreaker = getOrCreateCircuitBreaker({
  name: 'google-sheets',
  failureThreshold: 5,
  successThreshold: 2,
  timeout: 60000,
});

/** Canonical columns of the Google Sheet contract (case-insensitive). */
export const KNOWN_COLUMNS = [
  'date', 'time', 'frequency', 'template', 'caption', 'recipient_group', 'variables', 'formats',
] as const;

/** Recommended header seeded into a freshly-created per-client sheet. */
export const DEFAULT_SHEET_HEADER = [
  'name', 'date', 'time', 'frequency', 'headline', 'sub', 'caption', 'cta', 'badge', 'accent', 'bg',
];

/** Google tab titles can't contain : \ / ? * [ ] and max 100 chars. */
function safeTabName(name: string): string {
  return (name.replace(/[:\\/?*[\]]/g, ' ').trim() || 'Concepts').slice(0, 90);
}

/**
 * Give a client its own **tab** in the shared master spreadsheet and seed the
 * recommended header. A service account on personal Gmail can't *create* Drive
 * files (no storage quota — even native Sheets fail), but it CAN add a tab to an
 * existing user-owned spreadsheet (that edits the file, which the SA has Editor
 * on). Returns the master spreadsheet id + a tab-qualified range to store on the
 * client, so each client reads/writes its own tab independently.
 *
 * With retry wrapper and circuit breaker for resilience.
 */
export async function createClientSheetTab(client: Client, tabName: string): Promise<{ sheetId: string; range: string }> {
  const sheetId = client.sheetId || env.google.sheetId;
  if (!sheetId) throw new Error('No master sheet configured (set GOOGLE_SHEET_ID in the backend .env)');
  const auth = authForClient(client);
  const sheets = google.sheets({ version: 'v4', auth: auth as never });

  let title = safeTabName(tabName);
  try {
    // Rate limit & circuit breaker protected
    await sheetsCircuitBreaker.execute(() =>
      withRetry(
        () => concurrentLimiter.run('google-sheets', () =>
          sheets.spreadsheets.batchUpdate({
            spreadsheetId: sheetId,
            requestBody: { requests: [{ addSheet: { properties: { title } } }] },
          })
        ),
        { ...RETRY_PRESETS.google, name: 'CreateSheet' }
      )
    );
  } catch (error) {
    // a tab with that name already exists — disambiguate with a short id suffix
    title = safeTabName(`${tabName} ${client.id.slice(-4)}`);
    try {
      await sheetsCircuitBreaker.execute(() =>
        withRetry(
          () => concurrentLimiter.run('google-sheets', () =>
            sheets.spreadsheets.batchUpdate({
              spreadsheetId: sheetId,
              requestBody: { requests: [{ addSheet: { properties: { title } } }] },
            })
          ),
          { ...RETRY_PRESETS.google, name: 'CreateSheetWithSuffix' }
        )
      );
    } catch (err) {
      logger.error('Failed to create sheet tab even with suffix', { clientId: client.id, error: err });
      throw err;
    }
  }

  // Update header with retry and circuit breaker
  await sheetsCircuitBreaker.execute(() =>
    withRetry(
      () => concurrentLimiter.run('google-sheets', () =>
        sheets.spreadsheets.values.update({
          spreadsheetId: sheetId,
          range: `'${title}'!A1`,
          valueInputOption: 'RAW',
          requestBody: { values: [DEFAULT_SHEET_HEADER] },
        })
      ),
      { ...RETRY_PRESETS.google, name: 'UpdateSheetHeader' }
    )
  );
  return { sheetId, range: `'${title}'!A1:Z1000` };
}

export interface SheetRow {
  /** stable hash of the raw row — used for diffing/idempotency */
  hash: string;
  date: string;
  time?: string;
  frequency?: string;
  template?: string;
  caption?: string;
  recipientGroup?: string;
  variables: Record<string, unknown>;
  formats?: string[];
  /** any extra columns, sanitized */
  extra: Record<string, string>;
}

/** Strip leading =, +, -, @ to prevent formula injection in captions/cells. */
export function sanitizeCell(value: string): string {
  return value.replace(/^[=+\-@]+/, '').trim();
}

/** Generic, contract-free read for the reference view ("the idea") AND for
 *  per-row generation. Returns the header plus each row keyed by header, with a
 *  stable `hash` (used to target a specific row + dedupe regenerations).
 *  Uses retry wrapper and circuit breaker for resilience.
 */
export interface SheetEntry { hash: string; cells: Record<string, string>; }
export interface RawSheet { header: string[]; rows: SheetEntry[]; }
export async function fetchRawRows(client: Client): Promise<RawSheet> {
  const { sheetId, range } = effectiveSheet(client);
  if (!sheetId) {
    throw new Error('Client has no sheet configured. Set sheetId first.');
  }

  const auth = authForClient(client);
  const sheets = google.sheets({ version: 'v4', auth: auth as never });

  try {
    // Wrapped with circuit breaker and retry for resilience
    const res = await sheetsCircuitBreaker.execute(() =>
      withRetry(
        () => concurrentLimiter.run('google-sheets', () =>
          sheets.spreadsheets.values.get({
            spreadsheetId: sheetId,
            range,
          })
        ),
        { ...RETRY_PRESETS.google, name: 'FetchSheetRows' }
      )
    );
    const values = res.data.values ?? [];

    if (!values || values.length === 0) {
      throw new Error('Sheet is empty or no data found in range');
    }

    const header = values[0].map((h, i) => String(h ?? '').trim() || `Column ${i + 1}`);
    const rows = values.slice(1)
      .filter((r) => r.some((c) => String(c ?? '').trim()))
      .map((raw) => {
        const cells: Record<string, string> = {};
        header.forEach((key, i) => { cells[key] = sanitizeCell(String(raw[i] ?? '')); });
        return { hash: rowHash(cells), cells };
      });
    return { header, rows };
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    logger.error('Failed to fetch sheet rows', { sheetId, error: errorMessage });
    throw new Error(
      `Could not fetch sheet "${sheetId}": ${errorMessage}. ` +
      'Check that sheet ID is correct and you have access to it.'
    );
  }
}

/** Overwrite the sheet with a new grid (header + rows). Handles add/edit/delete:
 *  writes the grid at A1 and clears any rows that used to extend below it.
 *  Requires Editor access to the sheet + the read/write Sheets scope.
 *  With retry wrapper and circuit breaker for resilience.
 */
export async function writeSheet(client: Client, header: string[], rows: Record<string, string>[]): Promise<number> {
  const { sheetId, range } = effectiveSheet(client);
  if (!sheetId) throw new Error('No sheet configured (set GOOGLE_SHEET_ID in the backend .env)');
  const auth = authForClient(client);
  const sheets = google.sheets({ version: 'v4', auth: auth as never });

  // Respect the client's tab: if the effective range is tab-qualified
  // (e.g. 'Aakash'!A1:Z1000) write/clear within that tab, not the first one.
  const tabPrefix = range.includes('!') ? `${range.split('!')[0]}!` : '';

  const values: string[][] = [header, ...rows.map((r) => header.map((h) => sanitizeCell(String(r[h] ?? ''))))];

  // Write with circuit breaker and retry
  await sheetsCircuitBreaker.execute(() =>
    withRetry(
      () => concurrentLimiter.run('google-sheets', () =>
        sheets.spreadsheets.values.update({
          spreadsheetId: sheetId,
          range: `${tabPrefix}A1`,
          valueInputOption: 'RAW',
          requestBody: { values },
        })
      ),
      { ...RETRY_PRESETS.google, name: 'WriteSheet' }
    )
  );

  // Clear old rows with retry (best-effort)
  await sheetsCircuitBreaker.execute(() =>
    withRetry(
      () => concurrentLimiter.run('google-sheets', () =>
        sheets.spreadsheets.values.clear({
          spreadsheetId: sheetId,
          range: `${tabPrefix}A${values.length + 1}:Z1000`,
        })
      ),
      { ...RETRY_PRESETS.google, name: 'ClearSheet' }
    )
  ).catch((err) => {
    logger.warn('Failed to clear old sheet rows', { sheetId, error: String(err) });
  });

  return rows.length;
}

/** Case-insensitive cell lookup — returns the first non-empty match. */
export function pickCell(cells: Record<string, string>, ...names: string[]): string | undefined {
  const lower: Record<string, string> = {};
  for (const [k, v] of Object.entries(cells)) lower[k.toLowerCase().trim()] = v;
  for (const n of names) {
    const v = lower[n.toLowerCase()];
    if (v && v.trim()) return v.trim();
  }
  return undefined;
}

function parseVariables(raw: string): Record<string, unknown> {
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

/** Pull and normalise rows from the client's configured sheet + range.
 *  Uses retry wrapper and circuit breaker for resilience.
 *  Throws error on fetch failure to allow proper error handling in callers.
 */
export async function fetchRows(client: Client): Promise<SheetRow[]> {
  if (!client.sheetId) {
    throw new Error('Client has no sheet configured. Set sheetId first.');
  }

  const auth = authForClient(client);
  const sheets = google.sheets({ version: 'v4', auth: auth as never });

  try {
    const res = await sheetsCircuitBreaker.execute(() =>
      withRetry(
        () => sheets.spreadsheets.values.get({
          spreadsheetId: client.sheetId!,
          range: client.sheetRange ?? 'A1:H',
        }),
        { ...RETRY_PRESETS.google, name: 'FetchRows' }
      )
    );

    const values = res.data.values ?? [];
    if (values.length < 2) {
      // Sheet exists but has no data rows
      return [];
    }

    const header = values[0].map((h) => String(h).trim().toLowerCase());
    const rows: SheetRow[] = [];

    for (const raw of values.slice(1)) {
      const cells: Record<string, string> = {};
      header.forEach((key, i) => {
        cells[key] = sanitizeCell(String(raw[i] ?? ''));
      });
      if (!cells.date) continue; // date is required

      const known = new Set<string>(KNOWN_COLUMNS);
      const extra: Record<string, string> = {};
      for (const [k, v] of Object.entries(cells)) {
        if (!known.has(k)) extra[k] = v;
      }

      rows.push({
        hash: rowHash(cells),
        date: cells.date,
        time: cells.time || undefined,
        frequency: cells.frequency || undefined,
        template: cells.template || undefined,
        caption: cells.caption || undefined,
        recipientGroup: cells.recipient_group || undefined,
        variables: parseVariables(cells.variables),
        formats: cells.formats ? cells.formats.split(',').map((s) => s.trim()).filter(Boolean) : undefined,
        extra,
      });
    }
    return rows;
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    logger.error('Failed to fetch rows from sheet', {
      clientId: client.id,
      sheetId: client.sheetId,
      error: errorMessage,
      code: (err as any)?.code,
      status: (err as any)?.status,
    });

    // Propagate the error instead of silently returning empty array
    throw new Error(
      `Could not fetch sheet "${client.sheetId}": ${errorMessage}. ` +
      'Check that sheet ID is correct and you have access to it.'
    );
  }
}

/**
 * Diff fetched rows against already-generated hashes. Returns only rows that
 * are new (or changed), so unchanged rows are never regenerated.
 */
export function diffRows(rows: SheetRow[], existingHashes: Set<string>): {
  fresh: SheetRow[];
  skipped: number;
} {
  const fresh = rows.filter((r) => !existingHashes.has(r.hash));
  return { fresh, skipped: rows.length - fresh.length };
}
