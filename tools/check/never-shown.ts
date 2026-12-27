// The pages of the records that are never shown in a picture: a prophet, a Companion, a figure of the stories of the prophets
// (`no-depiction`), and a record whose pictures islam.museum withholds until somebody has looked (`image-withheld`). A part of the
// check `images` of the built site.
//
// A museum lays out its figures itself, so no class name and no element proves that a page has no such picture. The addresses do.
// The records say which file belongs to whom: a record names its pictures (`img`, the picture links, the parts of a story), and
// a media record names what it depicts. So each picture of the page is asked whose it is:
//   - a file of this very record is a fault, wherever its address stands in the page;
//   - the preview card and the JSON-LD speak of the record itself: they name the card of the museum, or no image;
//   - a file of other records alone may stand in a list of the page;
//   - a file of which nobody can say whose it is, is a fault. The museum's own marks are SVG files of the site and inline SVG.
import { ruleOf } from '../../site/lib/rule.ts';
import { addressOf } from '../../site/lib/address.ts';
import type { R, Store } from '../../site/lib/store.ts';
import { readLinks } from '../ingest/lib/pictures.ts';
import { baseOf, baseOfKey, waitsForReview } from '../media/lib/published.ts';

/** `pages`: the address of each page that shows no picture of its record → the id of the record. `owners`: the name of a media file → the records that it belongs to. */
export type NeverShown = { pages: Map<string, string>; owners: Map<string, Set<string>> };

/** True for a record of which no page shows a picture today. */
export const isNeverShown = (r: Pick<R, 'flags' | 'x'>): boolean => Boolean(r.flags?.includes('no-depiction') || (r.flags?.includes('image-withheld') && waitsForReview(r)));

/** Reads from the records which pages these are, at the address that the kit gives them (`standsFor` of the museum included), and whose each file is. */
export function neverShownOf(store: Pick<Store, 'byId' | 'stories'>, links: readonly { id: string; img: string[] }[] = readLinks()): NeverShown {
  const pages = new Map<string, string>();
  const owners = new Map<string, Set<string>>();
  const names = new Map<string, string[]>();
  const own = (media: string, id: string) => {
    for (const name of names.get(media) ?? []) owners.set(name, (owners.get(name) ?? new Set()).add(id));
  };
  for (const m of store.byId.values()) if (m.cls === 'media') names.set(m.id, [baseOf(m), m.play?.key].filter((x) => x !== undefined));
  for (const r of store.byId.values()) {
    if (r.cls === 'media') { for (const [verb, id] of r.rel ?? []) if (verb === 'depicts') own(r.id, id); continue; }
    // The rule of the pictures says which records are shut: a flag of any class, a list of the engine, the group of the Companions.
    if (isNeverShown(r) || ruleOf(store).shut(r.id)) pages.set(addressOf(r.id), r.id);
    for (const media of r.img ?? []) own(media, r.id);
  }
  for (const l of links) for (const media of l.img) own(media, l.id);
  for (const [slug, s] of store.stories) for (const p of s.parts) if (p.picture) own(p.picture, `story/${slug}`);
  return { pages, owners };
}

const ATTRIBUTE = /\s([a-z][\w:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi;
const PICTURE = /\.(?:avif|webp|jpe?g|jfif|png|apng|gif|tiff?|bmp|heic|svg)(?=$|[?#])/i;
const SOUND = /\.(?:m4a|mp3|ogg|oga|wav|vtt)(?=$|[?#])/i;
const plain = (s: string): string => s.replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n))).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const inStyle = (css: string): string[] => [...css.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)"']*))\s*\)/gi)].map((m) => (m[1] ?? m[2] ?? m[3] ?? '').trim());
const inSet = (set: string): string[] => set.split(/,\s+|,(?=\/)/).map((x) => x.trim().split(/\s+/)[0]!).filter(Boolean);

/** The addresses of the pictures that a piece of markup shows, or that a script can show from it (`data-…`). A link that leads to a picture shows none. */
export function shownIn(html: string): string[] {
  const out: string[] = [];
  for (const [, tag, rest] of html.replace(/<script\b[\s\S]*?<\/script>|<!--[\s\S]*?-->/gi, '').matchAll(/<([a-z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/gi)) {
    const name = tag!.toLowerCase();
    for (const m of rest!.matchAll(ATTRIBUTE)) {
      const key = m[1]!.toLowerCase();
      const value = plain(m[2] ?? m[3] ?? m[4] ?? '').trim();
      if (!value) continue;
      if (key === 'style') out.push(...inStyle(value));
      else if (key === 'srcset' || key === 'imagesrcset') out.push(...inSet(value));
      else if (key === 'poster' || (key === 'src' && ['img', 'source', 'video', 'embed', 'input'].includes(name)) || (key === 'data' && name === 'object')) out.push(value);
      else if ((key === 'href' || key === 'xlink:href') && ['image', 'feimage'].includes(name)) out.push(value);
      else if (key.startsWith('data-') && name !== 'a') out.push(...inSet(value).filter((x) => PICTURE.test(x) && !/["{}[\]]/.test(x)));
    }
  }
  return out;
}

/** The images that the JSON-LD of a page names, at any depth; undefined when a block cannot be read. */
export function jsonLdImages(html: string): string[] | undefined {
  const out: string[] = [];
  const take = (v: unknown): void => {
    if (typeof v === 'string') out.push(v);
    else if (Array.isArray(v)) v.forEach(take);
    else if (v && typeof v === 'object') for (const k of ['url', 'contentUrl', 'thumbnailUrl', '@id']) take((v as Record<string, unknown>)[k]);
  };
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (['image', 'thumbnailUrl', 'thumbnail', 'contentUrl', 'primaryImageOfPage'].includes(k)) take(x); walk(x); }
  };
  for (const m of html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { walk(JSON.parse(m[1]!)); } catch { return undefined; }
  }
  return out;
}

/** What is wrong with the pictures of one page. A page that is not of such a record has no problem here. Pure. */
export function neverShownProblems(html: string, url: string, { pages, owners }: NeverShown, origin: string): string[] {
  const id = pages.get(url);
  if (id === undefined) return [];
  const p = new Set<string>();
  const pathOf = (address: string): string => {
    let path = address.startsWith(`${origin}/`) ? address.slice(origin.length) : address;
    path = path.replace(/[?#].*$/, '');
    try { path = decodeURIComponent(path); } catch { /* The address stays as it is written, and belongs to nobody. */ }
    return path;
  };
  const ownersOf = (path: string): Set<string> | undefined => {
    const key = path.slice('/media/'.length);
    const card = /^cards\/(.+)\.jpg$/.exec(key)?.[1];
    return card ? new Set([card]) : owners.get(key) ?? owners.get(baseOfKey(key));
  };
  const judge = (address: string, where: string, ofPage = false): void => {
    const path = pathOf(address);
    if (path === '/share.jpg' || SOUND.test(path)) return;
    const of = path.startsWith('/media/') ? ownersOf(path) : undefined;
    if (of?.has(id)) p.add(`${where} is a picture of ${id}, and this record is never shown: ${path}`);
    else if (ofPage) p.add(`${where} of the page of ${id}, a record that is never shown, names a picture: ${address.slice(0, 120)}; it takes the card of the museum, or none`);
    else if (!of && !/^\/(?!\/|media\/).*\.svg$/i.test(path)) p.add(`${where} is a picture of which no record says whose it is, on the page of ${id}, a record that is never shown: ${address.slice(0, 120)}`);
  };
  // Any address of a file of this record, in a link, a script or an attribute that nobody thought of.
  for (const m of plain(html).matchAll(/\/media\/[\w./%-]+/g)) { const path = pathOf(m[0]); if (ownersOf(path)?.has(id)) judge(path, 'an address on the page'); }
  for (const m of html.matchAll(/<meta\b[^>]*(?:property|name)="(?:og:image(?::url|:secure_url)?|twitter:image(?::src)?)"[^>]*>/gi)) { const at = /\scontent="([^"]*)"/i.exec(m[0])?.[1]; if (at) judge(plain(at), 'the preview card', true); }
  const named = jsonLdImages(html);
  if (!named) p.add(`the JSON-LD of the page of ${id}, a record that is never shown, cannot be read`);
  for (const at of named ?? []) judge(at, 'the JSON-LD', true);
  // The header and the footer are the same on every page of the museum: what stands there is no picture of this record.
  const main = /<main\b[\s\S]*<\/main>/i.exec(html)?.[0] ?? html.slice(Math.max(0, html.indexOf('<body')));
  for (const at of shownIn(main)) judge(at, 'an image in <main>');
  return [...p];
}
