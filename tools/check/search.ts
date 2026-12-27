// The names index of the built site: every record is found by every one of its names, with the same code that
// the search page runs. A name that only a very common word files ("Muhammad") is found among the best-known.
// A name that very many objects share ("Amulet") leads to the list of all of them, and the list must hold each
// of them; every object is also found by the number that its museum gave to it, and by the short ways to write it.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadMuseum } from '../../site/build.ts';
import { nameGroups, namesOf, type NameGroup } from '../../site/lib/search.ts';
import { addressOf, classAddress } from '../../site/lib/address.ts';
import { museumNumber } from '../../site/lib/labels.ts';
import { load as loadStore, type R } from '../../site/lib/store.ts';
import { loadStories, storyRecord } from '../../site/lib/story.ts';
import { answer, cut, ID_LISTS, idUrl, lookup, MIN, norm, type GuideFile, type Index, type IndexFile } from '../../site/scripts/search-keys.js';
import { passageUrl, textLookup, wordsOf, type Passage, type PassageFile, type TextIndex, type WordFile } from '../../site/scripts/search-text.js';
import { hashOf, storedTexts } from '../lib/passages.ts';
import { lineLookup, lineSnippet, lineWords, linesUrl, type FoundLine, type LineFile, type LineIndex, type LineWords } from '../../site/scripts/search-lines.js';
import { hasPage } from '../../site/lib/floor.ts';
import { DIST, ROOT, type Check, type Problem } from './lib.ts';
import { museumSchema } from '../lib/schema.ts';

/** A record must be among this many first results for its own name. */
const WITHIN = 200;
/** The entry of a shared name must be among this many first results for that name. */
const GROUP_WITHIN = 10;

/** The addresses of the records on the pages of one list of the built site. */
function listed(base: string): Set<string> {
  const out = new Set<string>();
  for (let p = 1; ; p++) {
    const f = join(DIST, base, p === 1 ? '' : String(p), 'index.html');
    if (!existsSync(f)) break;
    // The museum's own markup: every link of the page counts, whatever element holds it.
    for (const m of readFileSync(f, 'utf8').matchAll(/<a\b[^>]*\shref="([^"#?]+)"/g)) out.add(m[1]!);
  }
  return out;
}

/** A passage must be among this many first results for three of its own rarest words. */
const TEXT_WITHIN = 20;

/**
 * The index of the texts of the built site, asked with the code that the search page runs: every passage is found
 * by its own words, its address leads to a place that exists on a page, and that page shows the passage.
 */
export async function textProblems(): Promise<Problem[]> {
  const file = 'dist/search/text/index.json';
  const read = <T>(url: string): T | null => { const f = join(DIST, url); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) as T : null; };
  const index = read<TextIndex>('search/text/index.json');
  if (!index) return [{ file, message: 'the index of the texts is not built' }];
  const problems: Problem[] = [];
  const loaded = new Map<string, WordFile | null>();
  const load = (url: string) => { if (!loaded.has(url)) loaded.set(url, read<WordFile>(url)); return loaded.get(url)!; };
  const passages: Passage[] = [];
  for (let n = 0; n < index.n; n += index.per) passages.push(...(read<PassageFile>(passageUrl(n, index.per))?.p ?? []));
  if (passages.length !== index.n || index.len.length !== index.n) problems.push({ file, message: `the index names ${index.n} passages; the files hold ${passages.length}` });
  const times = new Map<string, number>();
  const words = passages.map((p) => [...new Set(wordsOf(p[4]))]);
  for (const list of words) for (const w of list) times.set(w, (times.get(w) ?? 0) + 1);
  problems.push(...await promisedWord(index, load));
  let page = '';
  let html = '';
  for (let n = 0; n < passages.length; n++) {
    const [address, , , , text] = passages[n];
    const [url, id] = address.split('#');
    if (url !== page) {
      page = url;
      const f = join(DIST, url, 'index.html');
      html = existsSync(f) ? readFileSync(f, 'utf8') : '';
      if (!html) problems.push({ file, message: `the passage ${address} is of a page that is not built` });
    }
    if (html && id && !html.includes(` id="${id}"`)) problems.push({ file, message: `the page ${url} has no place "${id}"` });
    const rare = words[n].filter((w) => /^[a-z]{4,}$/.test(w)).sort((a, b) => times.get(a)! - times.get(b)! || (a < b ? -1 : 1)).slice(0, 3);
    if (!rare.length || !text) continue;
    const { hits } = await textLookup(rare.join(' '), index, load);
    const at = hits.indexOf(n);
    if (at < 0 || at >= TEXT_WITHIN) problems.push({ file, message: `the passage ${address} is ${at < 0 ? 'not found' : `result ${at + 1}`} for its own words "${rare.join(' ')}"` });
  }
  return problems;
}

/** What visitors ask in the words of the texts, and must find (schema/search-guides.json, `typed_words`). */
export const TYPED_WORDS = (museumSchema<{ typed_words?: string[] }>('search-guides', {})).typed_words ?? [];

/**
 * The index of the lines of the sacred texts, asked with the code of the search page: every line of texts/ whose passage has a page is there letter by
 * letter, leads to a place on that page, and is found by its longest words; and the words that the museum names are found.
 */
export async function lineProblems(): Promise<Problem[]> {
  const file = 'dist/search/lines/index.json';
  const read = <T>(url: string): T | null => { const f = join(DIST, url); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) as T : null; };
  const index = read<LineIndex>('search/lines/index.json');
  if (!index) return [{ file, message: 'the index of the words of the texts is not built' }];
  const problems: Problem[] = [];
  const loaded = new Map<string, LineWords | null>();
  const load = (url: string) => { if (!loaded.has(url)) loaded.set(url, read<LineWords>(url)); return loaded.get(url)!; };
  const lines: FoundLine[] = [];
  for (let n = 0; n < index.n; n += index.per) lines.push(...(read<LineFile>(linesUrl(n, index.per))?.l ?? []));
  const store = loadStore();
  const has = (id: string): boolean => { const r = store.byId.get(id); return Boolean(r && hasPage(store, r)); };
  const stored = storedTexts().filter((s) => has(s.text.passage)).flatMap((s) => s.text.versions.flatMap((id) => s.versions.find((v) => v.id === id)?.lines ?? []));
  if (lines.length !== index.n || hashOf(lines.map((l) => [l[2], l[4]])) !== hashOf(stored)) problems.push({ file, message: `the index holds ${lines.length} lines, and they are not the ${stored.length} lines of texts/ letter by letter: build again` });
  let page = '';
  let html = '';
  for (let n = 0; n < lines.length; n++) {
    const [address, , ref, , said] = lines[n]!;
    const [url, id] = address.split('#');
    if (url !== page) { page = url!; const f = join(DIST, page, 'index.html'); html = existsSync(f) ? readFileSync(f, 'utf8') : ''; }
    if (!html.includes(` id="${id}"`)) problems.push({ file, message: `the line ${ref} leads to ${address}, and there is no such place` });
    const words = lineWords(said).filter((w) => w.apart || [...w.w].length > 1).sort((a, b) => b.w.length - a.w.length || a.from - b.from);
    if (!words.length) continue;
    const typed = said.slice(words[0]!.from, words[0]!.to);
    const { hits, asked } = await lineLookup(typed, index, load);
    if (!hits.includes(n)) problems.push({ file, message: `the line ${ref} of ${page} is not found by its word "${typed}"` });
    else if (!lineSnippet(said, asked).some(([, hit]) => hit)) problems.push({ file, message: `the answer for "${typed}" does not mark it in the line ${ref} of ${page}` });
  }
  for (const typed of TYPED_WORDS) if (!(await lineLookup(typed, index, load)).hits.length) problems.push({ file: 'schema/search-guides.json', message: `no line of the texts has "${typed}" ("typed_words")` });
  return problems;
}

/** The word that the museum promises for the smoke test of a deploy (`texts.word` of site/promises.json) stands in a text of the build. Else the deploy fails, after its upload. */
async function promisedWord(index: TextIndex, load: (url: string) => WordFile | null): Promise<Problem[]> {
  const file = 'site/promises.json';
  if (!existsSync(join(ROOT, file))) return [];
  let word: unknown;
  // The form of the file is the matter of the deploy tools (tools/deploy/smoke-parts.mjs).
  try { word = (JSON.parse(readFileSync(join(ROOT, file), 'utf8')) as { texts?: { word?: unknown } | false }).texts || undefined; } catch { return [{ file, message: 'the file is not JSON' }]; }
  const asked = (word as { word?: unknown } | undefined)?.word;
  if (typeof asked !== 'string') return [];
  return (await textLookup(asked, index, load)).hits.length ? [] : [{ file, message: `no text of the site holds the word "${asked}" ("texts"), and the smoke test of a deploy looks for it: write a word that a text holds` }];
}

/**
 * The short ways in which a visitor writes the number of an object: "9.182.7" for "09.182.7a–c", "6043" for
 * "E6043", "A466351" for "A466351-0". The number itself is not among them.
 */
export function typedForms(number: string): string[] {
  const end = number.replace(/(?<=\d)-0$/, '').replace(/(?<=\d)\s?[a-z](?:\s?[-–,]\s?[a-z])*$/i, '');
  const zeros = end.replace(/(?<![\p{L}\d])0+(?=\d)/gu, '');
  const letters = zeros.replace(/^[A-Za-z]{1,3}[.\s]?(?=\d)/, '');
  return [...new Set([zeros, letters])].filter((f) => f !== number);
}

/**
 * What visitors type, and the page that must come first (schema/search-guides.json, `typed`). Such a query once found
 * nothing, or a namesake: an Arabic title before a name, and a famous name that a village or another person has too.
 */
const TYPED = (museumSchema<{ typed?: [query: string, first: string][] }>('search-guides', {})).typed ?? [];

export async function searchProblems(): Promise<Problem[]> {
  const indexFile = join(DIST, 'search', 'index.json');
  if (!existsSync(indexFile)) return [{ file: 'dist/search/index.json', message: 'the site is not built: run `npm run build` first' }];
  const index = JSON.parse(readFileSync(indexFile, 'utf8')) as Index;
  const files = new Map<string, IndexFile | null>();
  const load = (url: string): IndexFile | null => {
    if (!files.has(url)) {
      const f = join(DIST, url);
      files.set(url, existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) as IndexFile : null);
    }
    return files.get(url)!;
  };
  const problems: Problem[] = [];
  let records = 0;
  let names = 0;
  const asked = new Map<string, { short: boolean; at: Map<string, number> }>();
  // The names that very many objects share, found with the code of the build.
  const objects: R[] = [];
  const objectDir = join(ROOT, 'data', 'object');
  if (existsSync(objectDir)) {
    for (const shard of readdirSync(objectDir).filter((f) => f.endsWith('.jsonl')).sort()) {
      for (const line of readFileSync(join(objectDir, shard), 'utf8').split('\n')) if (line) objects.push(JSON.parse(line) as R);
    }
  }
  const { sharedNames } = await loadMuseum();
  const groups = sharedNames ? nameGroups(objects, sharedNames) : new Map<string, NameGroup>();
  const lists = new Map<string, Set<string>>();
  const store = loadStore();
  /**
   * Looks one record up by each of its names: those of the source, and those that the build gives it (`shown`). The
   * build writes a longer name where the source has a number or a short name alone; a visitor may type either.
   */
  const ask = async (r: R, cls: string, file: string, line?: number, shown: R = r): Promise<void> => {
    records++;
    const url = shown.url ?? addressOf(r.id);
    const number = museumNumber(r);
    // The numbers of other lists: each must lead back to the record.
    for (const [list, id] of Object.entries(r.ext ?? {})) {
      const key = list === 'wikidata' ? String(id).toLowerCase() : ID_LISTS.includes(list) ? `${list}/${id}` : '';
      if (!key) continue;
      const held = (load(idUrl(key).slice(1)) as unknown as Record<string, string[][]> | null)?.[key];
      if (!held?.some((h) => h[0] === url)) problems.push({ file, ...(line ? { line } : {}), message: `${r.id} is not found by its number "${key}"` });
    }
    const built = namesOf(shown);
    names += built.length;
    for (const name of new Set([...namesOf(r), ...built])) {
      const group = cls === 'object' && name !== number ? groups.get(cut(name).sq) : undefined;
      if (group) {
        // The name leads to the list of the group, and the list holds this object.
        let found = asked.get(name);
        if (!found) {
          const res = await lookup(name, index, load, { loose: false, titles: false });
          found = { short: Boolean(res.short), at: new Map(res.hits.map((h, n) => [h.url, n])) };
          asked.set(name, found);
        }
        const at = found.at.get(group.url) ?? -1;
        if (at < 0 || at >= GROUP_WITHIN) problems.push({ file, ...(line ? { line } : {}), message: `the list of the objects named "${group.name}" is ${at < 0 ? 'not found' : `result ${at + 1}`} for the name "${name}" of ${r.id}` });
        let held = lists.get(group.url);
        if (!held) { held = listed(group.url); lists.set(group.url, held); }
        if (!held.has(url)) problems.push({ file, ...(line ? { line } : {}), message: `${r.id} is not on the list ${group.url} of its name "${name}"` });
        continue;
      }
      // Many villages share a name: one lookup answers for all of them.
      let found = asked.get(name);
      if (!found) {
        const res = await lookup(name, index, load, { loose: false, titles: false });
        found = { short: Boolean(res.short), at: new Map(res.hits.map((h, n) => [h.url, n])) };
        asked.set(name, found);
      }
      if (found.short) {
        // Only a name of one letter or digit is too short to look up.
        if ([...norm(name)].length >= MIN) problems.push({ file, ...(line ? { line } : {}), message: `${r.id} cannot be looked up by its name "${name}"` });
        continue;
      }
      const at = found.at.get(url) ?? -1;
      if (at < 0) problems.push({ file, ...(line ? { line } : {}), message: `${r.id} is not found by its name "${name}"` });
      else if (at >= WITHIN) problems.push({ file, ...(line ? { line } : {}), message: `${r.id} is result ${at + 1} for its own name "${name}"` });
      if (name !== number) continue;
      for (const form of typedForms(name)) {
        const res = await lookup(form, index, load, { loose: false, titles: false });
        if (res.short) continue;
        const n = res.hits.findIndex((h) => h.url === url);
        if (n < 0 || n >= WITHIN) problems.push({ file, ...(line ? { line } : {}), message: `${r.id} is ${n < 0 ? 'not found' : `result ${n + 1}`} for "${form}", a short way to write its number "${name}"` });
      }
    }
  };
  for (const cls of readdirSync(join(ROOT, 'data')).sort()) {
    if (cls.startsWith('.') || store.schema.classes[cls]?.page === false) continue;
    for (const shard of readdirSync(join(ROOT, 'data', cls)).filter((f) => f.endsWith('.jsonl')).sort()) {
      const file = `data/${cls}/${shard}`;
      const lines = readFileSync(join(ROOT, file), 'utf8').split('\n');
      for (let i = 0; i < lines.length; i++) {
        if (!lines[i]) continue;
        const r = JSON.parse(lines[i]) as R;
        if (store.unread.has(r.id)) continue;
        await ask(r, cls, file, i + 1, store.byId.get(r.id));
      }
    }
  }
  // A story is a file of content/ and not a line of data/: the index has a record for each.
  for (const s of loadStories()) if (!store.unread.has(`story/${s.slug}`)) await ask({ ...storyRecord(s, () => true), cls: 'story' } as unknown as R, 'story', s.file);
  // The whole answer of the page: the famous names and the titles before a name.
  const guideFile = load('search/guides.json') as unknown as GuideFile | null;
  if (!guideFile) problems.push({ file: 'dist/search/guides.json', message: 'the file of the guides is not built' });
  const waits = new Set([...store.unread.keys()].map(classAddress));
  for (const [query, first] of [...TYPED.filter(([, to]) => !waits.has(to)), ...Object.entries(guideFile?.f ?? {}).map(([q, rows]) => [q, rows[0][0]] as [string, string])]) {
    const res = await answer(query, index, load, guideFile);
    if (res.hits[0]?.url !== first) problems.push({ file: 'schema/search-guides.json', message: `"${query}" gives ${res.hits[0]?.url ?? 'nothing'} first, and not ${first}` });
  }
  if (records !== index.records || names !== index.names) {
    problems.push({ file: 'dist/search/index.json', message: `the index was built from ${index.records} records and ${index.names} names; the data has ${records} and ${names}: build again` });
  }
  return problems;
}

export const searchCheck: Check = { name: 'search', about: 'every record is found by each of its names, in every script and in the other spellings, and by its numbers in other lists', run: searchProblems };
export const textCheck: Check = { name: 'texts', about: 'every passage of prose is found by its own words, and its address leads to its place on a page; the word that site/promises.json names stands in a text', run: textProblems };
export const lineCheck: Check = { name: 'lines', about: 'every line of the sacred texts is in the search letter by letter, is found by its own words, and leads to its place on a page; the words that the museum names are found', run: lineProblems };
