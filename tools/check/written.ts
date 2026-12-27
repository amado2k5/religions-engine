// check:written. A text that a person wrote for a record is printed, and what the museum says of its units stands on their pages.
//
// `museum check`: a text of content/en/<class>/ whose record gets no page would pass every other check in silence: the record is there, the citations are right, and no
// visitor ever reads it. This check names the text and what its record lacks. A text that waits for its second reader is no fault.
// `museum check:built`: the page of a unit prints a line for every age that its record has (`agesOfPlace` in site/kit/parts.ts).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FLOOR_CLASSES, hasPage, standingOf, type Standing } from '../../site/lib/floor.ts';
import { load, type R, type Store } from '../../site/lib/store.ts';
import { NO_ACCOUNTS } from './accounts.ts';
import { DIST, ROOT, type Check, type Problem } from './lib.ts';

/** What a record with a text lacks for a page, or nothing. A text is something to read, so a class with a floor lacks one thing alone: what binds the record to the country. Pure. */
export function noPageWhy(r: Pick<R, 'id' | 'cls' | 'flags'>, page: boolean, floor: boolean, s: Pick<Standing, 'tie'>): string | undefined {
  if (page) return undefined;
  if (!floor) return `records of the class "${r.cls}" have no page of their own (schema/classes.json)`;
  if (r.flags?.includes('below-floor')) return `${r.id} has the flag below-floor, which its import tool gave it, or its frame (ingest/frames.json) until the import that follows the lines of its two readers`;
  if (s.tie) return `${r.id} stands below the floor`;
  return `${r.id} says nothing that binds it to the country: it needs a line "tie", or an edge to a place, or an area, or a date or a chapter`;
}

/** The texts whose record is there and gets no page. */
export function silentTexts(store: Store, files: readonly string[]): Problem[] {
  return files.flatMap((file) => {
    const m = /^content\/en\/([^/]+)\/(.+)\.md$/.exec(file);
    const r = m && !NO_ACCOUNTS.has(m[1]!) ? store.byId.get(`${m[1]}/${m[2]}`) : undefined;
    // No record: the check `accounts` says it. A page that waits for its second reader is not in the store at all.
    if (!r) return [];
    const floor = FLOOR_CLASSES.includes(r.cls);
    const why = noPageWhy(r, hasPage(store, r), floor, floor ? standingOf(store, r) : { tie: true });
    return why ? [{ file, message: `no page prints this text: ${why}` }] : [];
  });
}

export const writtenCheck: Check = {
  name: 'written',
  about: 'every text of content/en/ about a record has a page that prints it, or waits for its second reader',
  run() {
    const base = join(ROOT, 'content', 'en');
    if (!existsSync(base)) return [];
    const files = readdirSync(base, { withFileTypes: true }).filter((d) => d.isDirectory()).flatMap((d) => readdirSync(join(base, d.name)).sort().map((f) => `content/en/${d.name}/${f}`));
    return silentTexts(load(), files);
  },
};

/** The ages that the record of a unit has a line for and that its page does not print. Pure. */
export function agesNotPrinted(r: Pick<R, 'x'>, html: string, chapters: readonly string[]): string[] {
  const lines = (r.x?.chapter_lines ?? {}) as Record<string, string>;
  const none = (r.x?.chapter_none ?? []) as string[];
  return chapters.filter((c) => (lines[c]?.trim() || none.includes(c)) && !html.includes(` data-age="${c}"`));
}

export const writtenBuiltCheck: Check = {
  name: 'written',
  about: 'the page of an administrative unit prints the line of every age that its record has',
  run() {
    writtenBuiltCheck.note = undefined;
    if (!existsSync(join(DIST, 'index.html'))) return [{ file: 'dist/', message: 'the site is not built; run `npm run build` first' }];
    const store = load();
    const chapters = store.chapters.map((c) => c.id);
    let pages = 0;
    const out = (store.byClass.get('place') ?? []).flatMap((r): Problem[] => {
      if (!r.x?.chapter_lines && !r.x?.chapter_none) return [];
      const file = join(DIST, r.url.slice(1), 'index.html');
      // A page that a part of a build left out is no fault of the page.
      if (!existsSync(file)) return [];
      pages++;
      const lost = agesNotPrinted(r, readFileSync(file, 'utf8'), chapters);
      return lost.length ? [{ file: `dist${r.url}index.html`, message: `the page does not print the line of ${lost.length} of ${chapters.length} ages (${lost.slice(0, 3).join(', ')}): the template of a record prints agesOfPlace(store, view.lines)` }] : [];
    });
    writtenBuiltCheck.note = pages ? `${pages} pages with lines` : undefined;
    return out;
  },
};
