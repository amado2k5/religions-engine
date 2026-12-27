// The address of a record's page. An id is `<class>/<slug>` and never changes. The first part of the address is the
// `path` of the class in schema/classes.json, or the id of the class. It is the same in every museum for every class of
// the engine (check `class-paths`); a class that a museum adds may have a word of its own. Every tool that turns an
// id into an address, or an address into an id, asks here.
import { hosting } from '../../tools/lib/config.mjs';
import { schema } from '../../tools/lib/schema.ts';

type Classes = Record<string, { path?: string; page: boolean }>;
let paths: Map<string, string> | undefined;
let classes: Map<string, string> | undefined;

/** Two tables, from class to path and back. A path that two classes share, or that is the id of another class, stops the build: an address must lead to one record. */
export function pathTables(all: Classes): { paths: Map<string, string>; classes: Map<string, string> } {
  const to = new Map<string, string>();
  const from = new Map<string, string>();
  for (const [cls, c] of Object.entries(all)) {
    const path = c.path ?? cls;
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(path)) throw new Error(`schema/classes.json: the path "${path}" of the class ${cls} must be lower-case words with hyphens`);
    if (from.has(path)) throw new Error(`schema/classes.json: the classes ${from.get(path)} and ${cls} have the same path "${path}"`);
    to.set(cls, path); from.set(path, cls);
  }
  for (const [path, cls] of from) if (path !== cls && path in all) throw new Error(`schema/classes.json: the path "${path}" of the class ${cls} is the id of another class`);
  return { paths: to, classes: from };
}
function tables(): void {
  if (paths) return;
  ({ paths, classes } = pathTables(schema('classes').classes as Classes));
}

/** The first part of the addresses of a class: "place", or the `path` of a class that has one. */
export function pathOf(cls: string): string { tables(); return paths!.get(cls) ?? cls; }

/** The address of a record under the word of its class, the same in every museum: `area/java` → `/area/java/`. */
export function classAddress(id: string): string {
  const cut = id.indexOf('/');
  return `/${pathOf(id.slice(0, cut))}/${id.slice(cut + 1)}/`;
}

// A museum can show a class through a structure of its own (decision E16): its areas as islands at `/island/java/`. The
// record then has its one page there, and the address under the class leads to it (`standsFor` in site/kit/museum.ts).
type Placed = { id: string; cls: string; low?: boolean; url: string };
type StandsFor = Readonly<Record<string, (r: never) => string | null | undefined>>;
let standsFor: StandsFor = {};
let own = new Map<string, string>();
let owner = new Map<string, string>();

/** Takes `standsFor` of the museum. loadMuseum() calls it, and each load() of the records after that uses it. */
export function useStandsFor(rules: StandsFor = {}): void {
  const { classes: all } = schema('classes') as { classes: Classes };
  for (const cls of Object.keys(rules)) if (!all[cls]?.page) throw new Error(`site/museum.ts: standsFor names the class "${cls}", which has no pages`);
  standsFor = rules;
}

/** Gives the records of the classes in `standsFor` their own address. A record below the floor has no page and keeps the address of its class, which leads to its row. */
export function placeOwn(recs: Iterable<Placed>): void {
  own = new Map(); owner = new Map();
  for (const r of recs) {
    const at = Object.hasOwn(standsFor, r.cls) ? standsFor[r.cls] : undefined;
    if (!at || r.low) continue;
    const url = at(r as never);
    // The museum shows this record under its class, like any other.
    if (url === null || url === undefined) continue;
    const stop = (why: string): never => { throw new Error(`site/museum.ts: standsFor gives ${r.id} the address "${url}", ${why}`); };
    if (typeof url !== 'string' || !/^\/(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)+$/.test(url)) stop('which is not lower-case words with hyphens between slashes');
    if (owner.has(url)) stop(`which is already the address of ${owner.get(url)}`);
    if (url !== classAddress(r.id) && classOfPath(url.split('/')[1]!)) stop('which begins with the word of a class: such an address belongs to a record of that class');
    if (url === classAddress(r.id)) continue;
    own.set(r.id, url); owner.set(url, r.id);
    r.url = url;
  }
}

/** Where the page of a record stands: the museum's own address, or the address under its class. */
export const addressOf = (id: string): string => own.get(id) ?? classAddress(id);

// The records whose pages are left out of the build until a second reader has read them (site/lib/frames.ts). load() names them.
type Closed = Pick<Placed, 'id' | 'cls'> & { aliases?: string[] };
let closed: ReadonlySet<string> = new Set();
/** Closes the addresses of these records: the one under the class, those of their former ids, and the one that the museum would give them (`standsFor`). */
export function closePages(recs: Iterable<Closed>): void {
  const out = new Set<string>();
  for (const r of recs) {
    for (const id of [r.id, ...(r.aliases ?? [])]) out.add(classAddress(id));
    // The rule may ask for something that only a page of the build has.
    try { const url = Object.hasOwn(standsFor, r.cls) ? standsFor[r.cls]!(r as never) : undefined; if (typeof url === 'string') out.add(url); } catch { /* no address of its own */ }
  }
  closed = out;
}
/** The hosts on which the pages of this museum stand. */
export const ownHosts = (): string[] => Object.values(hosting().environments as Record<string, { host: string }>).map((e) => e.host);
export const anyClosed = (): boolean => closed.size > 0;
/** True when an address in a text, in any form, is the page of a record that is left out: relative, absolute at a host of the museum, with a query, an anchor or a sign written as a code. */
export function leadsToClosed(href: string): boolean {
  if (!closed.size) return false;
  const hosts = ownHosts();
  let url: URL;
  // Every page of a record or a story is two folders deep, so a relative address is read from there.
  try { url = new URL(href.trim(), `https://${hosts[0]}/x/x/`); } catch { return false; }
  if (!/^https?:$/.test(url.protocol) || !hosts.includes(url.hostname)) return false;
  let path = url.pathname;
  try { path = decodeURIComponent(path); } catch { /* it stays as it is written */ }
  return closed.has(`${path.toLowerCase().replace(/\/index\.html$/, '').replace(/\/+/g, '/').replace(/\/$/, '')}/`);
}

/** The first parts of the own addresses with their class, for the search: "/island/" → "area". An address that shares its first part with another class, or has none, stands whole. */
export function ownPages(): Record<string, string> {
  const classOf = (id: string) => id.slice(0, id.indexOf('/'));
  const start = (url: string) => url.replace(/[^/]+\/$/, '');
  const held = new Map<string, Set<string>>();
  for (const [id, url] of own) held.set(start(url), (held.get(start(url)) ?? new Set()).add(classOf(id)));
  return Object.fromEntries([...own].map(([id, url]) => [start(url) !== '/' && held.get(start(url))!.size === 1 ? start(url) : url, classOf(id)]));
}

/** The class whose pages stand under this first part of an address; undefined for a page that is no record. */
export function classOfPath(path: string): string | undefined { tables(); return classes!.get(path); }

/** `/area/java/` → `area/java`, and the same for the museum's own address of the record; undefined for an address that is not the page of a record. A query or an anchor is left out. */
export function idOfAddress(url: string): string | undefined {
  const path = url.replace(/[?#].*$/, '').replace(/\/?$/, '/');
  if (owner.has(path)) return owner.get(path);
  const m = /^\/([a-z0-9-]+)\/([^/?#]+)\/?(?:[?#].*)?$/.exec(url);
  const cls = m && classOfPath(m[1]!);
  return cls ? `${cls}/${m![2]}` : undefined;
}

/** A link of a text to the page of a record, by the address where the page stands. Any other address comes back as it is. */
export function directLink(href: string): string {
  const id = own.size ? idOfAddress(href) : undefined;
  return id && own.has(id) ? own.get(id)! + (/[?#].*$/.exec(href)?.[0] ?? '') : href;
}
