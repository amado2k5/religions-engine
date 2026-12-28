// The surface between the engine and the design of a museum. `site/museum.ts` of a museum exports one `Museum`; the
// engine calls it with one `Ctx`. The engine decides nothing about which pages exist, what they are called, how they
// are ordered or what they look like. Two pages are asked of every museum: `/` and `404.html`.
import type { LongViewRule } from '../lib/story.ts';
import type { Out } from '../lib/out.ts';
import type { R, Store } from '../lib/store.ts';
import type { TextPage } from '../lib/texts.ts';
import type { MuseumConfig } from '../../tools/lib/config.mjs';

/** What `site/museum.ts` exports as its default. */
export type Museum = {
  /** `sheet` is joined, in this order, into /assets/site.css; each file of `own` is served alone for one page family. */
  styles: { sheet: readonly string[]; own?: readonly string[] };
  /** Families of site/fonts/fonts.json that every page asks for in its head. Empty for the typefaces of the device. */
  firstFonts: readonly string[];
  /** Client scripts of the engine that the museum serves under /assets/ ("theme.js", "search-keys.js"). */
  engineScripts: readonly string[];
  /** The colour of the frame of the browser in each theme. */
  themeColour: { dark: string; light: string };
  /** Files of a package of the engine that the museum serves: [address without the first slash, file below node_modules]. */
  vendor?: readonly (readonly [to: string, from: string])[];
  /** A folder of the engine whose page scripts the museum serves too: the first pieces of our four museums (site/faith/). */
  sharedScripts?: string;
  /** The folder with styles/, scripts/, fonts/ and static/, when it is not the museum's own site/ (the test museum). */
  site?: string;
  /** Public address of a former id when the layout uses a fixed prefix for its class. */
  formerAddress?: (id: string) => string | undefined;
  /** The address of the A–Z list of each class. The redirects, the way on from a record and llms.txt use it. */
  classIndex?: Readonly<Record<string, string>>;
  /** The page on which a record without a page of its own (the floor) has its row, when that is not a letter of the A–Z list of its class. */
  rowOf?: (store: Store, r: R) => string;
  /**
   * The classes that the museum shows through a structure of its own: the id of the class, and a function that gives the
   * own address of a record ("/island/java/"). The record has its one page there, every link leads there, and
   * the address under the class (`/area/java/`) answers with a permanent redirect. The museum writes the page at
   * `r.url`. The function reads only what the record itself holds, because an address must not change. When it gives `null` or nothing,
   * the record keeps its page under the class: only the areas of the kind `island` may be islands.
   */
  standsFor?: Readonly<Record<string, (r: R) => string | null | undefined>>;
  /** The address below which the museum writes one list for each name that very many objects share ("/objects/named/"). Without it no such list exists. */
  sharedNames?: string;
  /** The rule of the stories that follow one subject through all ages. Without it a story of that kind stops the build. */
  longView?: LongViewRule;
  /** What the museum says of its own holdings in llms.txt, in Markdown. */
  llms?(store: Store): string;
  /** Values that the museum adds to its records, after the engine's own. */
  derive?(store: Store): void;
  /** Writes every page. */
  pages(ctx: Ctx): void | Promise<void>;
};

export type PageInfo = {
  /** The page family ("record", "list", "chapter"). The browser check asks for one address of every family (site/check-pages.json). */
  family: string;
  /** The prose of the page, for the text search. */
  text?: Omit<TextPage, 'url'>;
};

/** What the engine hands to `pages`. */
export type Ctx = {
  store: Store;
  museum: Museum;
  config: MuseumConfig;
  out: Out;
  /** Writes one page at an address that begins and ends with a slash, and counts it under its family. */
  page(url: string, html: string, info: PageInfo): void;
  /** Writes 404.html. */
  notFound(html: string): void;
  /** Counts something for the build report. */
  count(name: string, n?: number): void;
  /** The records of a class that this build gives a page: those above the floor, cut by --only, --limit and --sample. */
  records(cls: string): R[];
  /** True when the build makes a part of the museum only: links to pages that were left out lead nowhere. */
  partial: boolean;
};
