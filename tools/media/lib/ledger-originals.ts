// The original of an imported picture. The import names it by its path in the manifest (`x.original`), and the ledger holds the
// hash of the file that was imported: a file is found by its path and trusted by its hash (tools/ingest/lib/manifest.ts).
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { Harvest, LEDGER, OWN_MANIFEST, OWN_RAW } from '../../ingest/lib/harvest.ts';
import { readJsonl } from '../../ingest/lib/jsonl.ts';
import { readLedger } from '../../ingest/lib/ledger.ts';
import { fileIn, pathKey, readChecked, WrongFile } from '../../ingest/lib/manifest.ts';
import type { Rec } from '../../ingest/lib/types.ts';
import { RAW, RAW_SHARED } from '../../lib/paths.ts';
import { MEDIA_WORK } from './probe.ts';
import { originalOf, publishedKeys } from './published.ts';

/** `raw`: the folder in which the path is looked up. */
export type LedgerOriginal = { path: string; sha256: string; raw: string };
/** The originals that the ledger knows, by their path. The files of the museum's own manifest lie in a folder of their own. */
export function ledgerOriginals(): Map<string, LedgerOriginal> {
  const own = new Set(existsSync(OWN_MANIFEST) ? [...readJsonl<{ local_path: string }>(OWN_MANIFEST)].map((l) => pathKey(l.local_path)) : []);
  // A file of the shared folder is looked up there. Its manifests are read only when the museum names the folder.
  const shared = RAW_SHARED !== undefined && existsSync(RAW_SHARED) ? new Harvest() : undefined;
  return new Map(readLedger(LEDGER).map(({ line: { path, sha256 } }) => [path, { path, sha256, raw: own.has(path) ? OWN_RAW : shared?.find(path)?.raw ?? RAW }]));
}
/** The bytes of an original: a link that leads out of the folder and a file with another hash are refused. */
export const readOriginal = (o: LedgerOriginal): Buffer => readChecked(o.raw, o.path, { sha256: o.sha256 });

/** From which original (its hash) the files of a picture were made. A work file: the last row of a base counts. */
export const MADE_FROM = join(MEDIA_WORK, 'made-from.jsonl');
export const madeFrom = (): Map<string, string> => new Map([...(existsSync(MADE_FROM) ? readJsonl<{ base: string; sha256: string }>(MADE_FROM) : [])].map((r) => [r.base, r.sha256]));

/**
 * What is wrong with the originals of the imported pictures, and what could not be compared. A picture without a derived file in the
 * index is a fault also where the harvest is not mounted. An original is read only where its folder is there; `seen` keeps the hash
 * of a file that was read, by its size and time.
 */
export function originalFaults(
  media: Iterable<Rec>, originals: ReadonlyMap<string, LedgerOriginal>, packed: ReadonlySet<string>, made: ReadonlyMap<string, string>, seen: Map<string, string> = new Map(),
  /** The verdict of the rule of the pictures on a record: a picture whose files may not be made has none to compare. */
  verdict: (id: string) => { make: boolean } = () => ({ make: true }),
): { faults: { id: string; message: string }[]; compared: number; away: number } {
  const faults: { id: string; message: string }[] = [];
  let compared = 0, away = 0;
  for (const rec of media) {
    const named = originalOf(rec);
    const original = named === undefined ? undefined : originals.get(named);
    if (!original || !rec.file || !verdict(rec.id).make) continue;
    const bad = (message: string) => { faults.push({ id: rec.id, message }); };
    const lacks = publishedKeys(rec, verdict(rec.id)).filter((k) => !packed.has(k));
    if (lacks.length) bad(`has no derived file ${lacks.join(', ')} in the pack index: run .engine/tools/media/derive.ts and .engine/tools/media/pack.ts`);
    const from = made.get(rec.file.base);
    if (from !== undefined && from !== original.sha256) bad(`its derived files were made from another original (SHA-256 ${from}) than the ledger names: run .engine/tools/media/derive.ts`);
    try {
      const file = existsSync(original.raw) ? fileIn(original.raw, original.path) : undefined;
      if (file === undefined) { away++; continue; }
      const { size, mtimeMs } = statSync(file);
      const key = `${file} ${size} ${mtimeMs}`;
      if (seen.get(key) !== original.sha256) { readOriginal(original); seen.set(key, original.sha256); }
      compared++;
    } catch (e) { bad(`${e instanceof WrongFile ? 'its original is not the file that was imported' : 'its original is refused'}: ${(e as Error).message}`); }
  }
  return { faults, compared, away };
}
