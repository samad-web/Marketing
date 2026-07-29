// archiver v8 is pure ESM and exports format classes; the old CJS
// `archiver.create('zip', …)` factory no longer exists.
import { ZipArchive } from 'archiver';
import type { Writable } from 'node:stream';

export interface ZipEntry {
  name: string;
  buffer: Buffer;
}

/**
 * Stream a ZIP of poster PNGs to a writable (the HTTP response). Resolves when
 * the archive has been fully flushed. Used for per-set and bulk downloads.
 */
export function buildZip(entries: ZipEntry[], out: Writable): Promise<number> {
  return new Promise((resolve, reject) => {
    const archive = new ZipArchive({ zlib: { level: 9 } });
    let total = 0;
    archive.on('error', reject);
    archive.on('data', (chunk: Buffer) => {
      total += chunk.length;
    });
    out.on('close', () => resolve(total));
    archive.pipe(out);
    for (const e of entries) archive.append(e.buffer, { name: e.name });
    archive.finalize();
  });
}
