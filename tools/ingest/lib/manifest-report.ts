// ingest/reports/manifest.md: what the manifests of the harvest say today, and what of it a person must decide. It is written by
// every `museum ingest`, a plan too: it is about the harvest, not about the museum.
import { lstat } from 'node:fs/promises';
import { join, posix } from 'node:path';
import type { Harvest, HarvestPart } from './harvest.ts';
import { classOfLine, type Doubt } from './licence-class.ts';
import { EXAMPLES, type ManifestLine } from './manifest.ts';

/** Asks a slow disk for many files at once; the reader then finds each answer in the memory of the system, or in that of MUSEUM_STATES, which is not asked for what it knows. */
async function warm(part: HarvestPart): Promise<void> {
  const paths = [...part.read.lines.keys()];
  let at = 0;
  const { memory, state, raw, read } = part;
  if (memory) {
    await Promise.all(Array.from({ length: 32 }, async () => {
      while (at < paths.length) {
        const path = paths[at++]!, dir = posix.dirname(path), size = read.lines.get(path)!.file_size_bytes;
        if ((dir !== '.' && !state.plain(dir)) || memory.finished(path, size)) continue;
        const asked = memory.now();
        const s = await lstat(join(raw, path)).catch(() => undefined);
        // Everything but a finished plain file is left to the reader, which asks again.
        if (s?.isFile() && s.size === size) memory.saw(path, asked, size);
        memory.saveNowAndThen();
      }
    }));
    return;
  }
  await Promise.all(Array.from({ length: 32 }, async () => { while (at < paths.length) await lstat(join(part.raw, paths[at++]!)).catch(() => undefined); }));
}

/** The sections of the report. `files`: compare every line with its file; on a slow disk that takes minutes. `shown`: whether a path may stand as an example; one that may not is counted, and the next one takes its place. */
export async function manifestRows(harvest: Harvest, files = true, shown: (path: string) => boolean = () => true): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  for (const part of harvest.parts) {
    const { counts, lines, examples } = part.read;
    if (files) await warm(part);
    const at = (s: string) => (part.name === 'harvest' ? s : `${s} (${part.name})`);
    const eg = (paths: readonly string[]) => {
      const some: string[] = [];
      for (const p of paths) { if (some.length === EXAMPLES) break; if (shown(p)) some.push(`\`${p}\``); }
      return some.length ? `, such as ${some.join(', ')}` : '';
    };
    const waiting = new Map<string, string[]>();
    const closed = new Map<string, string[]>();
    const doubt = new Map<Doubt, string[]>();
    const put = <K>(m: Map<K, string[]>, k: K, path: string) => { const of = m.get(k); if (of) of.push(path); else m.set(k, [path]); };
    const verdicts = new Map<string, ReturnType<typeof classOfLine>>();
    const verdict = (l: ManifestLine) => { const k = `${l.license_class}\n${l.license}`; let v = verdicts.get(k); if (!v) verdicts.set(k, v = classOfLine(l)); return v; };
    let left = 0;
    for (const [path, line] of lines) {
      const is = files ? part.state(line) : 'finished';
      if (is === 'finished') left++;
      else put(waiting, is === 'missing' ? 'the file is not there' : is === 'otherSize' ? 'the file has another size' : 'a symbolic link leads out of the raw folder: refused', path);
      const v = verdict(line);
      if (v.look || v.copied === 'no') put(closed, line.license_class, path);
      if (v.sort) put(doubt, v.sort, path);
      else if (v.metadata && v.copied !== 'no') put(doubt, 'a licence of the metadata', path);
    }
    const n = (m: Map<unknown, string[]>) => [...m.values()].reduce((s, x) => s + x.length, 0);
    out.set(at('The manifests'), [
      `${counts.files} files, ${counts.lines} lines, ${counts.paths} different paths`,
      `${counts.withdrawn} paths are withdrawn; ${counts.olderLive} of them have a live line that lost`,
      files ? `${n(waiting)} paths wait: their file is not finished` : 'the files were not looked at (--quick): how many wait is not known',
      `${left} paths are left to import`,
      `${counts.notJson + counts.invalid} lines cannot be read`,
    ]);
    const rows = (m: Map<string, string[]>) => [...m].sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1)).map(([k, p]) => `${k}: ${p.length}${eg(p)}`);
    out.set(at('Waiting'), rows(waiting));
    out.set(at('Lines that cannot be read, by the reason'), [...(counts.notJson ? [`is no JSON: ${counts.notJson}${eg(examples.get('is no JSON') ?? [])}`] : []),
      ...Object.entries(counts.lacks).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([why, k]) => `${why}: ${k}${eg(examples.get(why) ?? [])}`)]);
    out.set(at('Not copied, by the class of the ground work'), rows(closed));
    out.set(at('For a person to decide'), rows(doubt as Map<string, string[]>));
  }
  return out;
}
