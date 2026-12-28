// check:claims. Every figure that the site states about itself is read from the data of the build (Egypt's handover: a page
// said "1,200 places" for months after the museum had 40,000). Two sides:
//
// - in the sources, no text and no template of the museum holds a typed figure of its own holdings;
// - in the built site, every figure stands in an element with `data-claim="<name>"`, and its number is the one that the
//   data gives today. A page that is not the page of a record (the home page, a landing page, a list, a page about the museum)
//   holds no other figure of the museum's holdings.
//
// The words that make a number such a figure ("1,234 records") are the museum's own: the names of its classes, of its kinds of pictures
// and sources, and the strings that count.
//
// The privacy page names what the page really loads: the host adds one script to every page at the edge (pitfall B4).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { esc } from '../../site/lib/html.ts';
import { idOfAddress } from '../../site/lib/address.ts';
import type { R, Store } from '../../site/lib/store.ts';
import { loadStories } from '../../site/lib/story.ts';
import { ENGINE, ROOT } from '../lib/paths.ts';
import { schema } from '../lib/schema.ts';
import { unreadRecords } from '../media/lib/unread.ts';
import { DIST, isText, read, records, trackedFiles, type Check, type Problem } from './lib.ts';

type Named = { label: string; plural: string };
/** The words of a museum for what it holds. `strings` are its interface strings: a string whose key says `count` or `pages` names what it counts ("{0} records"). Pure. */
export function holdingWords(classes: Record<string, Partial<Named>>, kinds: Record<string, Record<string, readonly string[]>>, strings: Record<string, string>): Set<string> {
  const out = new Set<string>();
  // "museum or library" and "peoples, groups and institutions" are several names.
  const add = (words = '') => { for (const w of words.toLowerCase().split(/,\s*(?:and |or )?|\s+(?:and|or)\s+/)) if (/\p{L}/u.test(w)) out.add(w.trim()); };
  for (const [cls, c] of Object.entries(classes)) { add(c.label); add(c.plural); add(cls); add(`${cls}s`); }
  // Pictures and sources are named by their kinds: "3,000 photographs", "200 books".
  for (const cls of ['media', 'source']) for (const words of Object.values(kinds[cls] ?? {})) words.forEach(add);
  for (const [key, text] of Object.entries(strings)) if (/(?:^|\.)(?:count|pages)(?:\.|$)/.test(key)) {
    const w = /\{0\} (\p{L}+)/u.exec(text)?.[1];
    if (w) { add(w); add(w.replace(/s$/, '')); }
  }
  return out;
}
/** Finds a number before one of the words: a statement of the museum about itself. */
export function figureOf(words: Iterable<string>): RegExp {
  const any = [...words].sort((a, b) => b.length - a.length || (a < b ? -1 : 1)).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  return new RegExp(`(?<![\\w.,–-])(\\d{1,3}(?:[,\\u202f ]\\d{3})+|\\d+)\\+? (?:[a-z-]+ ){0,2}(?:${any})(?![\\p{L}\\p{N}_])`, 'giu');
}
let own: RegExp | undefined;
function ownFigure(): RegExp {
  if (own) return own;
  const strings = Object.assign({}, ...[ENGINE, ROOT].map((root) => join(root, 'site', 'strings', 'en.json')).filter((f) => existsSync(f)).map((f) => JSON.parse(readFileSync(f, 'utf8')))) as Record<string, string>;
  return own = figureOf(holdingWords(schema('classes').classes, schema('kinds').kinds, strings));
}

/** The figures of the museum's holdings that are typed by hand in a text. */
export function typedFigures(text: string, figure = ownFigure()): string[] {
  return [...text.matchAll(figure)].map((m) => m[0]);
}

/** The files whose words speak for the museum: its strings, its templates and the texts of its own pages. Accounts and stories speak of history. */
const speaks = (file: string): boolean => (file.startsWith('site/') && !file.startsWith('site/fonts/') && isText(file)) || file.startsWith('content/en/pages/');

export const claimsCheck: Check = {
  name: 'claims',
  about: 'no text or template of the museum holds a typed figure of its own holdings',
  run() {
    const problems: Problem[] = [];
    for (const file of trackedFiles().filter(speaks)) {
      read(file).toString('utf8').split('\n').forEach((line, i) => {
        // A comment is for the reader of the code.
        if (/^\s*(?:\/\/|\/?\*)/.test(line)) return;
        for (const said of typedFigures(line)) problems.push({ file, line: i + 1, message: `"${said}" is typed by hand: print the number from the data, in an element with data-claim` });
      });
    }
    return problems;
  },
};

/** The number that the data gives for the name of a claim; undefined for a name that the engine cannot count. */
export type Count = (name: string) => number | undefined;
/**
 * The figures that a museum may state, from its data: `records`, `stories`, `data-sources`, `records:<class>`, and a part of a
 * class: `records:<class>:kind:<kind>`, `:letter:<letter>` (as the A–Z lists cut it), `:chapter:<slug>`, `:area:<slug>`,
 * `:crossing:<chapter>:<area>` (one age in one part of the country), `:holder:<slug>` (what one museum or library keeps). `all:` in the place of
 * `records:<class>:` counts every class together, without the pictures, as `records` does: `all:chapter:<slug>` is the total of an age or a level.
 */
export function claimValues(): Count {
  const counts = new Map<string, number>([['records', 0], ['data-sources', 0], ['stories', 0]]);
  const add = (k: string) => counts.set(k, (counts.get(k) ?? 0) + 1);
  const waiting = unreadRecords();
  for (const { rec } of records()) {
    if (waiting.has(rec.id)) continue;
    const cls = rec.id.slice(0, rec.id.indexOf('/'));
    add(`records:${cls}`);
    add(`records:${cls}:kind:${rec.kind}`);
    if (cls !== 'media') add('records');
    if (cls === 'source' && ['dataset', 'museum-collection'].includes(rec.kind)) add('data-sources');
  }
  for (const s of loadStories()) { if (waiting.has(`story/${s.slug}`)) continue; add('records'); add('records:story'); add(`records:story:kind:${s.kind}`); add('stories'); }
  const known = schema('classes').classes as Record<string, unknown>;
  return (name) => {
    const n = counts.get(name);
    if (n !== undefined) return n;
    // The records of an age, a part of the country, a crossing of the two or a holder; undefined for one that the museum does not have.
    const group = (part: string, value: string): R[] | undefined => {
      const { store } = theStore();
      const [first = '', second = '', ...more] = value.split(':');
      if (more.length) return undefined;
      if (part === 'crossing') return store.chapters.some((c) => c.id === `period/${first}`) && store.areas.some((a) => a.id === `area/${second}`) ? store.inCrossing.get(`area/${second}|period/${first}`) ?? [] : undefined;
      if (second) return undefined;
      if (part === 'holder') return store.byId.has(`holder/${first}`) ? [...store.byId.values()].filter((r) => r.rel?.some((e) => e[0] === 'held_by' && e[1] === `holder/${first}`)) : undefined;
      return part === 'chapter' ? store.inChapter.get(`period/${first}`) : store.inArea.get(`area/${first}`);
    };
    const all = /^all:(chapter|area|crossing|holder):([a-z0-9:-]+)$/.exec(name);
    if (all) return group(all[1]!, all[2]!)?.filter((r) => r.cls !== 'media').length;
    const [, cls = '', part, value = ''] = /^records:([a-z-]+)(?::(kind|letter|chapter|area|crossing|holder):([a-z0-9:-]+))?$/.exec(name) ?? [];
    if (!(cls in known)) return undefined;
    if (!part) return 0;
    if (part === 'kind') return value in ((schema('kinds').kinds as Record<string, object>)[cls] ?? {}) ? 0 : undefined;
    const { store, letterOf } = theStore();
    if (part === 'letter') return (store.byClass.get(cls) ?? []).filter((r) => letterOf(r) === value).length;
    return group(part, value)?.filter((r) => r.cls === cls).length;
  };
}
let held: { store: Store; letterOf: (r: Pick<R, 'sort'>) => string } | undefined;
/** The records as the build has them; `prepare` loads them once, for the claims that need more than a count of lines. */
function theStore(): NonNullable<typeof held> {
  if (!held) throw new Error('the records are not loaded');
  return held;
}
/** The records of the museum as the build has them, for the other checks of the built site too: they are read once. */
export async function builtStore(): Promise<Store> { await prepare(); return theStore().store; }
async function prepare(): Promise<void> {
  if (held) return;
  // The museum says first which records have an address of its own (`standsFor`): they are pages of records too.
  await (await import('../../site/build.ts')).loadMuseum();
  held = { store: (await import('../../site/lib/store.ts')).load(), letterOf: (await import('../../site/kit/views.ts')).letterOf };
}

/** The elements with `data-claim`, each whole, with whatever markup stands inside it. `inner` is null when the element is never closed. */
export function claimElements(html: string): { name: string; inner: string | null; start: number; end: number }[] {
  const out: { name: string; inner: string | null; start: number; end: number }[] = [];
  for (const m of html.matchAll(/<([a-z][a-z0-9-]*)\b(?:[^>"]|"[^"]*")*?\sdata-claim="([^"]*)"(?:[^>"]|"[^"]*")*>/g)) {
    const from = m.index + m[0].length;
    const tag = new RegExp(`<(/?)${m[1]}(?![\\w-])[^>]*>`, 'g');
    tag.lastIndex = from;
    let depth = 1;
    let close: RegExpExecArray | null = null;
    for (let t = tag.exec(html); t; t = tag.exec(html)) { depth += t[1] ? -1 : 1; if (!depth) { close = t; break; } }
    out.push({ name: m[2]!, inner: close && html.slice(from, close.index), start: m.index, end: close ? close.index + close[0].length : from });
  }
  return out;
}

const INLINE = /<\/?(?:a|abbr|b|bdi|bdo|cite|code|data|em|i|mark|q|s|small|span|strong|sub|sup|time|u|var|wbr)(?![\w-])[^>]*>/g;
/** A year with its era ("275 CE") counts nothing. */
const WITH_ERA = /(?<![\p{L}\p{N}])(\d{1,5} (?:BCE|CE|BC|AD|AH))(?![\p{L}\p{N}])/gu;
/**
 * A year at the end of one piece of a row, and the word that begins the next piece: `<a>Treaty of 24 July 1923</a> <span>Document</span>`. Style sets such pieces apart, and the
 * markup alone looks like one line. Only a year is read so: four digits without a comma, behind other words of its own piece. `<b>1923</b> <span>documents</span>` is still a figure,
 * and so is a number behind a colon ("Records: 1874") or behind nothing but the name of what is counted ("Holdings 1950").
 */
const COUNTED = '\\s*(?:(?:all|our|the|total)\\s+)?(?:records?|holdings?|collections?|items?|entries|objects?|sources?|documents?|photographs?|pictures?|books?|places?|people|persons?|events?|monuments?|stories|pages?|files?|total|number|count)\\s+';
const YEAR_AT_THE_END = new RegExp(`(>(?!${COUNTED}\\d)[^<>]*\\p{L}[^<>]*(?<![\\d,.]|[:=]\\s*)(?:1\\d|20)\\d\\d\\s*</(?:a|abbr|b|bdi|cite|em|i|q|span|strong|time)>)(?=\\s*<(?:a|abbr|b|bdi|cite|em|i|q|small|span|strong|time)[\\s>])`, 'giu');
/** The words of a piece of a page as a visitor reads them: a mark inside a line leaves nothing, any other element ends the line, and so does a year (above). */
const textOf = (html: string): string => html.replace(/<(script|style|template)\b[\s\S]*?<\/\1>/g, '\n').replace(YEAR_AT_THE_END, '$1\n').replace(INLINE, '').replace(WITH_ERA, '$1\n').replace(/<[^>]+>/g, '\n').replace(/&(?:nbsp|#160|#8239);/g, ' ');

/**
 * What is wrong with the figures of one built page. `untagged` asks for figures without the mark too: it holds the figures, in
 * small letters, that the data and the texts give themselves ("a hoard of 300 objects"), which speak of history and not of the museum.
 */
export function claimProblems(html: string, count: Count, untagged?: ReadonlySet<string>): string[] {
  const out: string[] = [];
  const marked = claimElements(html);
  for (const { name, inner } of marked) {
    if (inner === null) { out.push(`the element of the claim "${name}" is never closed`); continue; }
    const want = count(name);
    const text = textOf(inner).replace(/\s+/g, ' ').trim();
    if (want === undefined) out.push(`the claim "${name}" is none that the engine can count`);
    else if (!/\d/.test(text) || Number(text.replace(/[^\d]/g, '')) !== want) out.push(`the page says ${text || 'nothing'} for "${name}"; the data has ${want}`);
  }
  if (untagged) {
    let rest = '';
    let at = 0;
    for (const { start, end } of marked) if (start >= at) { rest += html.slice(at, start); at = end; }
    rest += html.slice(at);
    const main = /<main\b[\s\S]*<\/main>/.exec(rest)?.[0] ?? rest.slice(Math.max(0, rest.indexOf('<body'))).replace(/<footer[\s\S]*$/, '');
    for (const said of typedFigures(textOf(main))) if (!untagged.has(said.toLowerCase())) out.push(`"${said}" is a figure of the museum about itself without data-claim`);
  }
  return out;
}

/** The figures in the records and in the accounts, chapters and stories: a list shows them in the words of a record. */
function figuresOfHistory(): Set<string> {
  const out = new Set<string>();
  const add = (text: string) => { for (const said of typedFigures(text)) out.add(said.toLowerCase()); };
  for (const { rec } of records()) add(JSON.stringify(rec));
  for (const file of trackedFiles()) if (file.startsWith('content/') && !file.startsWith('content/en/pages/') && file.endsWith('.md')) add(read(file).toString('utf8'));
  return out;
}

/** Only the exact title linked to its own source record is a catalogue entry. Other numbers on the page remain subject to the claim check. */
export function sourceTitles(html: string, labels: ReadonlyMap<string, string>): string {
  return html.replace(/<a href="(\/[^"?#]+)">([^<]+)<\/a>/g, (link, href: string, title: string) => {
    const id = idOfAddress(href);
    const label = id && labels.get(id);
    return label && esc(label) === title ? ' ' : link;
  });
}

/** The script that the host adds to every page at the edge. The privacy page must name it. */
export const EDGE_SCRIPT = '/.webmcp/bridge.js';

export const CLAIMS_CHECK: Check = {
  name: 'claims',
  about: 'every figure of the site about itself is marked and is the number that the data gives, on every page that is not of a record, and the privacy page names the script that the host adds',
  async run() {
    if (!existsSync(join(DIST, 'index.html'))) return [{ file: 'dist/', message: 'the site is not built; run `museum build` first' }];
    const problems: Problem[] = [];
    await prepare();
    const values = claimValues();
    const history = figuresOfHistory();
    const none = new Set<string>();
    const labels = new Map([...records(['source'])].map(({ rec }) => [rec.id, rec.label]));
    let privacy = false;
    const walk = (dir: string, base: string) => {
      for (const e of readdirSync(join(DIST, dir), { withFileTypes: true })) {
        const at = dir ? `${dir}/${e.name}` : e.name;
        if (e.isDirectory()) { if (at !== 'data') walk(at, base); continue; }
        if (!e.name.endsWith('.html')) continue;
        const html = readFileSync(join(DIST, at), 'utf8');
        if (at.includes('privacy') && html.includes(EDGE_SCRIPT)) privacy = true;
        // The page of a record tells history. A page about the museum speaks of the museum alone, so nothing excuses a figure there.
        const ofRecord = idOfAddress(`/${at.replace(/index\.html$/, '')}`) !== undefined;
        const text = at === 'about/sources/index.html' ? sourceTitles(html, labels) : html;
        for (const message of claimProblems(text, values, ofRecord ? undefined : at.startsWith('about/') ? none : history)) problems.push({ file: `dist/${at}`, message });
      }
    };
    walk('', '');
    if (!privacy) problems.push({ file: 'dist/', message: `no privacy page names ${EDGE_SCRIPT}, the script that the host adds to every page` });
    return problems;
  },
};
