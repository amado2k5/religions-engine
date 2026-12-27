// The head of a built page against the head that the kit writes (site/kit/head.ts). The order of the head is final before the
// first deploy, because a change of it writes every page of a museum again; so a museum that writes a head of its own must
// give the same elements in the same order. The values are the museum's own. The kit itself is asked for the order: a list here would be a second one.
import { head } from '../../site/kit/head.ts';
import type { Museum } from '../../site/kit/museum.ts';
import { CARD_SIZE } from '../../site/lib/cards.ts';

/** What stands in a head, element by element, by its kind: "meta viewport", "link canonical", "script ld+json". */
export function headKinds(html: string): string[] {
  const out: string[] = [];
  const plain = html.replace(/<!--[\s\S]*?-->/g, '').replace(/(<(script|style|title|noscript|template)\b[^>]*>)[\s\S]*?<\/\2>/g, '$1');
  for (const [tag, name] of plain.matchAll(/<([a-z][a-z0-9-]*)\b[^>]*>/g)) {
    const at = (key: string) => new RegExp(`\\s${key}="([^"]*)"`).exec(tag)?.[1];
    if (name === 'meta') out.push(/\scharset=/.test(tag) ? 'meta charset' : `meta ${at('name') ?? at('property') ?? at('http-equiv') ?? '?'}${at('media') ? ` ${at('media')}` : ''}`);
    else if (name === 'link') out.push(`link ${at('rel') ?? '?'}`);
    else if (name === 'script') out.push(at('type') === 'application/ld+json' ? 'script ld+json' : at('src') === undefined ? 'script inline' : 'script src');
    else out.push(name!);
  }
  return out;
}

/** The parts of a head that a page may have or not: they are read from the page, and the kit is asked for a head with the same parts. */
export type Shape = { index: boolean; listed: boolean; jsonLd: boolean; styles: number; early: number; data: boolean };
export const shapeOf = (kinds: readonly string[]): Shape => {
  const n = (kind: string) => kinds.filter((k) => k === kind).length;
  return { index: kinds.includes('link canonical'), listed: !kinds.includes('meta robots'), jsonLd: kinds.includes('script ld+json'), styles: Math.max(0, n('link stylesheet') - 1), early: n('script src'), data: kinds.includes('link alternate') };
};

/** The order of the kit for a head of a given shape. */
export function kitOrder(museum: Pick<Museum, 'firstFonts' | 'themeColour'>): (shape: Shape) => string[] {
  const known = new Map<string, string[]>();
  return (s) => {
    const key = JSON.stringify(s);
    let order = known.get(key);
    if (!order) {
      order = headKinds(head(museum, { url: '/x/', title: 'x', index: s.index, listed: s.listed, ...(s.jsonLd ? { jsonLd: {} } : {}), ...(s.data ? { data: '/api/v1/x/x.json' } : {}), styles: Array<string>(s.styles).fill('/assets/x.css'), early: Array<string>(s.early).fill('/assets/x.js') }).s);
      known.set(key, order);
    }
    return order;
  };
}

/** What is wrong with the head of one page and with its `<html>`. */
export function headProblems(html: string, orderOf: (shape: Shape) => string[]): string[] {
  const out: string[] = [];
  const root = /<html\b[^>]*>/.exec(html)?.[0] ?? '';
  if (!/\slang="[a-zA-Z-]+"/.test(root)) out.push('<html> has no lang');
  if (!/\sdir="(?:ltr|rtl)"/.test(root)) out.push('<html> has no dir ("ltr" or "rtl")');
  const own = /<head>([\s\S]*?)<\/head>/.exec(html)?.[1];
  if (own === undefined) return [...out, 'the page has no <head>'];
  const got = headKinds(own);
  for (const scheme of ['dark', 'light']) if (!got.includes(`meta theme-color (prefers-color-scheme: ${scheme})`)) out.push(`no theme-color for the ${scheme} colour scheme`);
  const want = orderOf(shapeOf(got));
  const at = Array.from({ length: Math.max(got.length, want.length) }, (_x, i) => i).find((i) => got[i] !== want[i]);
  if (at !== undefined) out.push(`the head differs from the head of the kit (site/kit/head.ts) at element ${at + 1}: ${got[at] ?? 'nothing'}, where the kit has ${want[at] ?? 'nothing'}`);
  return out;
}

/** The preview cards that a page names, as addresses on this site. */
export function cardsOf(html: string, origin: string): string[] {
  const urls = [...html.matchAll(/<meta (?:property="og:image"|name="twitter:image") content="([^"]*)"/g)].map((m) => m[1]!);
  return [...new Set(urls.map((u) => (u.startsWith(`${origin}/`) ? u.slice(origin.length) : u)))];
}

/** The size of a JPEG, read from its frame header; undefined for a file that is none. */
export function jpegSize(b: Uint8Array): { width: number; height: number } | undefined {
  if (b[0] !== 0xff || b[1] !== 0xd8) return undefined;
  for (let i = 2; i + 8 < b.length;) {
    if (b[i] !== 0xff) return undefined;
    const marker = b[i + 1]!;
    // Fill bytes, and the markers without a length.
    if (marker === 0xff) { i++; continue; }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { height: b[i + 5]! * 256 + b[i + 6]!, width: b[i + 7]! * 256 + b[i + 8]! };
    if (marker === 0xda || marker === 0xd9) return undefined;
    i += 2 + b[i + 2]! * 256 + b[i + 3]!;
  }
  return undefined;
}
/** What is wrong with the bytes of a preview card, or nothing. */
export function cardFault(b: Uint8Array): string | undefined {
  const size = jpegSize(b);
  if (!size) return 'is no JPEG';
  return size.width === CARD_SIZE.width && size.height === CARD_SIZE.height ? undefined : `is ${size.width} × ${size.height} pixels; a preview card is ${CARD_SIZE.width} × ${CARD_SIZE.height}`;
}
