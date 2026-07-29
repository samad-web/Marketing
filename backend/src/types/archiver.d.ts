/**
 * Types for archiver v8, which ships none of its own.
 *
 * `@types/archiver` describes the v6/v7 CommonJS API (`archiver.create(...)`),
 * which no longer exists — keeping it around let broken calls typecheck and
 * then fail at runtime. This declares only what we actually use.
 */
declare module 'archiver' {
  import type { Transform } from 'node:stream';

  interface ArchiverOptions {
    zlib?: { level?: number };
    comment?: string;
    forceLocalTime?: boolean;
    forceZip64?: boolean;
    store?: boolean;
  }

  interface EntryData {
    name: string;
    date?: Date | string;
    mode?: number;
    prefix?: string;
  }

  class Archiver extends Transform {
    constructor(options?: ArchiverOptions);
    append(source: Buffer | NodeJS.ReadableStream | string, data: EntryData): this;
    directory(dirpath: string, destpath?: string | false, data?: Partial<EntryData>): this;
    file(filepath: string, data: EntryData): this;
    glob(pattern: string, options?: Record<string, unknown>, data?: Partial<EntryData>): this;
    finalize(): Promise<void>;
    abort(): this;
    pointer(): number;
  }

  class ZipArchive extends Archiver {}
  class TarArchive extends Archiver {}
  class JsonArchive extends Archiver {}

  export { Archiver, ZipArchive, TarArchive, JsonArchive };
  export type { ArchiverOptions, EntryData };
}
