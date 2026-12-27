// The index of the words of the sacred texts (order R-11): one entry for each line of each version in texts/, with a link to the line on its page. Small files,
// by the first letters of a word; the search page reads only those that the question needs, and only when a visitor asks in the texts or the names give little.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { storedTexts } from '../../tools/lib/passages.ts';
import { lineFile, lineKeys, lineUrl, linesUrl, type FoundLine } from '../scripts/search-lines.js';
import { hasPage } from './floor.ts';
import { langName } from './labels.ts';
import type { Out } from './out.ts';
import { readySearch } from './search-rules.ts';
import type { Store } from './store.ts';

/** No file of the index is larger. A file of words is cut by one more letter before that. */
export const LINES_MAX = 100_000;
/** Lines in one file: an answer shows twelve. */
export const LINES_PER_FILE = 32;
/** From this many lines on the founder's engine looks again whether small files are still the right way (order R-11). */
export const LINES_LIMIT = 50_000;

const unescape = (s: string): string => s.replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
/**
 * The id of the element that holds each reference (`data-seg`), as the template of the museum wrote it: by version and reference where the element stands
 * inside one version (`data-version`), and by the reference alone.
 */
export function anchorsOf(html: string): (version: string, ref: string) => string | undefined {
  const own = new Map<string, string>();
  const first = new Map<string, string>();
  let version = '';
  for (const [tag] of html.matchAll(/<[a-z][^>]*\sdata-(?:seg|version)="[^>]*>/g)) {
    const at = /\sdata-version="([^"]*)"/.exec(tag);
    if (at) version = at[1]!;
    const seg = /\sdata-seg="([^"]*)"/.exec(tag);
    const id = /\sid="([^"]+)"/.exec(tag)?.[1];
    if (!seg || !id) continue;
    const ref = unescape(seg[1]!);
    if (version && !own.has(`${version} ${ref}`)) own.set(`${version} ${ref}`, id);
    if (!first.has(ref)) first.set(ref, id);
  }
  return (v, ref) => own.get(`${v} ${ref}`) ?? first.get(ref);
}

/** Writes the index. Returns counts for the build report. */
export function emitLines(store: Store, out: Out): { lines: number; words: number; files: number; bytes: number; largest: number } {
  readySearch();
  const lines: FoundLine[] = [];
  const words = new Map<string, number[]>();
  for (const { text, versions } of storedTexts()) {
    const r = store.byId.get(text.passage);
    if (!r || !hasPage(store, r)) continue;
    const anchors = anchorsOf(readFileSync(join(out.dir, r.url.slice(1), 'index.html'), 'utf8'));
    for (const id of text.versions) {
      const v = versions.find((x) => x.id === id);
      if (!v) continue;
      const about = [langName(v.lang), v.edition, v.translator].filter(Boolean).join(' · ');
      for (const [ref, said] of v.lines) {
        const n = lines.length;
        lines.push([`${r.url}#${anchors(id, ref) ?? 'h-reader'}`, r.label, ref, about, said, v.lang, v.dir]);
        for (const k of lineKeys(said)) { const have = words.get(k); if (have) have.push(n); else words.set(k, [n]); }
      }
    }
  }
  if (lines.length > LINES_LIMIT) console.log(`the texts have ${lines.length} lines, more than ${LINES_LIMIT}: order R-11 asks to decide again how they are searched`);
  let files = 0; let bytes = 0; let largest = 0;
  const write = (path: string, value: unknown) => {
    const body = JSON.stringify(value);
    const size = Buffer.byteLength(body);
    if (size > LINES_MAX) throw new Error(`${path} has ${size} bytes, more than the ${LINES_MAX} that a file of the search may have`);
    out.write(path, body);
    files++; bytes += size; largest = Math.max(largest, size);
  };
  const names: string[] = [];
  const split: string[] = [];
  const below: Record<string, string[]> = {};
  const body = (keys: string[]) => ({ v: 1, w: Object.fromEntries(keys.map((k) => [k, words.get(k)!])) });
  const file = (name: string, keys: string[]) => { names.push(name); write(lineUrl(name).slice(1), body(keys)); };
  for (const [two, keys] of Map.groupBy([...words.keys()].sort(), (k) => lineFile(k))) {
    if (Buffer.byteLength(JSON.stringify(body(keys))) <= LINES_MAX) { file(two, keys); continue; }
    split.push(two);
    const parts = Map.groupBy(keys, (k) => lineFile(k, [two]));
    below[two] = [...parts.keys()].filter((k) => k !== two);
    for (const [name, list] of parts) file(name, list);
  }
  for (let i = 0; i < lines.length; i += LINES_PER_FILE) write(linesUrl(i, LINES_PER_FILE).slice(1), { v: 1, l: lines.slice(i, i + LINES_PER_FILE) });
  write('search/lines/index.json', { v: 1, n: lines.length, per: LINES_PER_FILE, files: names, split, below });
  return { lines: lines.length, words: words.size, files, bytes, largest };
}
