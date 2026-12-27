// Where an import reads and writes, and the harvest of the country together with the museum's own manifest. It needs no key and
// writes nothing: the media tools and the checks use it too.
import { existsSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { RAW, RAW_SHARED, ROOT, WORK } from '../../lib/paths.ts';
import { fileStates, manifestFiles, pathFold, pathKey, readManifest, type FileState, type Manifest, type ManifestLine } from './manifest.ts';

export const INGEST = join(ROOT, 'ingest');
export const LEDGER = join(INGEST, 'ledger');
export const REPORTS = join(INGEST, 'reports');
/** The manifest of the pages that the builder read by itself for the first records (section 9 of the contract), and the folder of their files. */
export const OWN_MANIFEST = join(INGEST, 'own-manifest.jsonl');
export const OWN_RAW = process.env.MUSEUM_OWN_RAW ?? join(WORK, 'own');

/** The manifests of the shared folder: its own, and those that stand beside the texts. Their paths count from the shared folder. */
export function sharedManifests(shared: string): string[] {
  const texts = join(shared, 'datasets', 'texts');
  return [...manifestFiles(shared), ...(existsSync(texts) ? readdirSync(texts).filter((f) => /^harvest_manifest.*\.jsonl$/.test(f)).sort().map((f) => join(texts, f)) : [])];
}

export type HarvestPart = { name: string; raw: string; read: Manifest; state: (line: ManifestLine) => FileState };

export class Harvest {
  readonly parts: readonly HarvestPart[];
  readonly #own?: HarvestPart;
  /** True when a manifest of the harvest itself is there, and one of the shared folder when the museum names it. */
  readonly started: boolean;
  constructor(raw: string = RAW, own: string = OWN_MANIFEST, ownRaw: string = OWN_RAW, shared: string | undefined = RAW_SHARED) {
    // The files are looked at one by one when they are asked for: a harvest has a hundred thousand of them, a step uses some.
    const part = (name: string, at: string, files?: string[]): HarvestPart => ({ name, raw: at, read: readManifest(at, { ...(files ? { files } : {}), disk: false }), state: fileStates(at) });
    const common = shared === undefined ? [] : sharedManifests(shared);
    this.started = manifestFiles(raw).length > 0 && (shared === undefined || common.length > 0);
    const all = part('harvest', raw);
    const mine = existsSync(own) ? part(basename(own), ownRaw, [own]) : undefined;
    // The museum's own folder is asked first: a path that both have is the museum's.
    this.parts = [all, ...(mine ? [mine] : []), ...(common.length ? [part('shared', shared!, common)] : [])];
    if (!mine) return;
    this.#own = mine;
    const theirs = new Set([...all.read.lines.keys()].map(pathFold));
    for (const p of mine.read.lines.keys()) {
      if (all.read.folds.has(pathFold(p)) && !theirs.has(pathFold(p))) throw new Error(`${basename(own)} names ${p}, which the harvest withdrew: the museum never brings back a file that was taken back. Take the line out.`);
      if (theirs.has(pathFold(p))) throw new Error(`${basename(own)} names ${p}, which the harvest has too: a file has one line`);
    }
  }
  find(path: string): { line: ManifestLine; raw: string; state: FileState } | undefined {
    const key = pathKey(path);
    if (this.isWithdrawn(key)) return undefined;
    for (const p of this.parts) { const line = p.read.lines.get(key); if (line) return { line, raw: p.raw, get state() { return p.state(line); } }; }
    return undefined;
  }
  isOwn(path: string): boolean { const own = this.#own?.read, key = pathKey(path); return Boolean(own && (own.lines.has(key) || own.withdrawn.has(key))); }
  /** Withdrawn, in the spelling of a line or in another one of the same file, and not live again since. */
  isWithdrawn(path: string): boolean {
    const key = pathKey(path);
    if (this.parts.some((p) => p.read.withdrawn.has(key))) return true;
    return !this.parts.some((p) => p.read.lines.has(key)) && this.parts.some((p) => p.read.folds.has(pathFold(key)));
  }
}
