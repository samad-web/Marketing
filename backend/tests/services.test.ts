import { describe, it, expect } from 'vitest';
import { PassThrough } from 'node:stream';
import { diffRows, sanitizeCell, type SheetRow } from '../src/services/sheet.service.js';
import { buildPayload, normalizeNumber } from '../src/services/evolution.service.js';
import { buildZip } from '../src/services/zip.service.js';

describe('sheet diffing', () => {
  const row = (hash: string): SheetRow => ({ hash, date: '2026-06-01', variables: {}, extra: {} });
  it('returns only rows whose hash is not already generated', () => {
    const rows = [row('a'), row('b'), row('c')];
    const { fresh, skipped } = diffRows(rows, new Set(['a', 'c']));
    expect(fresh.map((r) => r.hash)).toEqual(['b']);
    expect(skipped).toBe(2);
  });
});

describe('formula-injection sanitisation', () => {
  it('strips leading =,+,-,@', () => {
    expect(sanitizeCell('=SUM(A1)')).toBe('SUM(A1)');
    expect(sanitizeCell('+1234')).toBe('1234');
    expect(sanitizeCell('@handle')).toBe('handle');
    expect(sanitizeCell('  hello ')).toBe('hello');
  });
});

describe('evolution payload', () => {
  it('builds a sendMedia body', () => {
    const p = buildPayload({ number: '919000000000', mediaUrl: 'http://x/a.png', caption: 'hi', fileName: 'a.png' });
    expect(p).toEqual({ number: '919000000000', mediatype: 'image', media: 'http://x/a.png', caption: 'hi', fileName: 'a.png' });
  });
  it('normalises a valid Indian number to digits', () => {
    expect(normalizeNumber('+91 90000 00000', 'IN')).toBe('919000000000');
  });
  it('rejects an invalid number', () => {
    expect(normalizeNumber('123', 'IN')).toBeNull();
  });
});

describe('zip builder', () => {
  it('streams a non-empty archive', async () => {
    const out = new PassThrough();
    const chunks: Buffer[] = [];
    out.on('data', (c) => chunks.push(c as Buffer));
    const total = await buildZip(
      [{ name: 'a.png', buffer: Buffer.from('hello') }, { name: 'b.png', buffer: Buffer.from('world') }],
      out,
    );
    expect(total).toBeGreaterThan(0);
    expect(Buffer.concat(chunks).length).toBe(total);
  });
});
