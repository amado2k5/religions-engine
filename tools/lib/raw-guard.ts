// No tool of the engine writes into a folder of the harvest: it is read, and nothing in it is deleted, replaced or added
// (docs/engineering/03-data-and-ingest.md, section 1). A link that leads there is the folder itself, so the true path is asked.
import { existsSync, lstatSync, readdirSync, readlinkSync, realpathSync } from 'node:fs';
import { basename, dirname, join, resolve, sep } from 'node:path';

/** The true path of a file that may not be there yet: links are followed, also one that leads to nothing. */
export function realOf(path: string): string {
  const at = resolve(path);
  if (existsSync(at)) return realpathSync(at);
  if (lstatSync(at, { throwIfNoEntry: false })?.isSymbolicLink()) return realOf(resolve(dirname(at), readlinkSync(at)));
  return dirname(at) === at ? at : join(realOf(dirname(at)), basename(at));
}

/** Whether a folder is the harvest of any museum: it has the manifests of one, or the name of one. */
const looksRaw = (dir: string): boolean => /-museum-raw$/.test(basename(dir))
  || (existsSync(join(dir, 'manifests')) && readdirSync(join(dir, 'manifests')).some((f) => /^harvest_manifest.*\.jsonl$/.test(f)));

/** The folder of a harvest in which a path lies, or undefined. `raw` is the one that is known; any other is known by what it holds. */
export function rawFolderOf(path: string, raw?: string): string | undefined {
  const at = realOf(path);
  if (raw !== undefined) { const r = realOf(raw); if (at === r || at.startsWith(r + sep)) return r; }
  for (let d = at; ; d = dirname(d)) {
    if (looksRaw(d)) return d;
    if (d === dirname(d)) return undefined;
  }
}

/** Stops when a tool would write into the harvest. */
export function outsideRaw(path: string, raw?: string): void {
  const found = rawFolderOf(path, raw);
  if (found !== undefined) throw new Error(`${path} lies in ${found}, a folder of the harvest: it is read only, and no tool writes into it or deletes from it`);
}
