// The head of a page. Its fields and their order are final before the first deploy of a museum: a change of the head
// rewrites every page (Egypt's handover, mistake 8: one such deploy wrote 146,803 files). It holds no version, no date,
// no commit and no count. tests/head.test.ts fixes the order.
import { config } from '../../tools/lib/config.mjs';
import { API_PAGE, apiFileOf, hasApi, CATALOG, MCP, OPENAPI, OPENAPI_TYPE } from '../lib/api-address.ts';
import { firstFontFiles, preloads } from '../lib/assets.ts';
import { CARD_SIZE, MUSEUM_CARD } from '../lib/cards.ts';
import { h, isolate, raw, type Raw } from '../lib/html.ts';
import { origin } from '../lib/meta.ts';
import { t } from '../lib/strings.ts';
import type { Museum } from './museum.ts';

export type HeadOpts = {
  /** The address of the page, beginning and ending with a slash. */
  url: string;
  title: string;
  /** One line about the page. The tagline of the museum stands in for it. */
  desc?: string;
  /** The preview card of a record (`card` of `recordView`), as an address on this site. Without it, the card of the museum. */
  card?: string;
  jsonLd?: Record<string, unknown>;
  /** False for a page that search engines must not list (404.html): it has no canonical address. */
  index?: boolean;
  /** False for a page that keeps its address and asks search engines to wait: it has no source from inside its tradition yet. */
  listed?: boolean;
  /** Further styles of one page family, from `styles.own`: "/assets/story.css". */
  styles?: readonly string[];
  /** The file of the open API for the record of this page. Left out, the kit finds it by the address of the page. */
  data?: string;
  /** Scripts that must run before the first paint ("/assets/theme.js"). */
  early?: readonly string[];
};

const API_LINKS = `<link rel="api-catalog" href="${CATALOG}">\n<link rel="service-desc" type="${OPENAPI_TYPE}" href="${OPENAPI}">\n<link rel="service-doc" href="${API_PAGE}">`;

const fonts = new WeakMap<object, string>();

/** The content of `<head>`. The caller writes `<!doctype html><html lang><head>` and closes it. */
export function head(museum: Pick<Museum, 'firstFonts' | 'themeColour'>, o: HeadOpts): Raw {
  if (!o.url.startsWith('/') || (o.index !== false && !o.url.endsWith('/'))) throw new Error(`head(): the address of a page begins and ends with "/": ${o.url}`);
  if (o.card && !/^\/[^\s]+\.jpg$/.test(o.card)) throw new Error(`head(): a preview card is a JPEG of this site, not ${o.card}`);
  const c = config();
  const at = origin();
  // A title takes no markup: a parenthesis that touches letters from right to left is isolated by signs.
  const name = isolate(o.title);
  const title = o.url === '/' ? c.title : `${name} · ${c.title}`;
  const desc = isolate((o.desc ?? c.tagline).replace(/\s+/g, ' ').trim().slice(0, 300));
  const card = o.card ?? MUSEUM_CARD;
  const alt = o.card ? name : t('share.alt', c.title);
  const data = o.index === false ? undefined : o.data ?? apiFileOf(o.url);
  let first = fonts.get(museum);
  if (first === undefined) { first = preloads(firstFontFiles(museum.firstFonts)); fonts.set(museum, first); }
  const lines: (Raw | '')[] = [
    raw('<meta charset="utf-8">'),
    raw('<meta name="viewport" content="width=device-width, initial-scale=1">'),
    h`<title>${title}</title>`,
    h`<meta name="description" content="${desc}">`,
    o.index === false ? raw('<meta name="robots" content="noindex">') : h`<link rel="canonical" href="${at}${o.url}">`,
    o.index !== false && o.listed === false ? raw('<meta name="robots" content="noindex">') : '',
    h`<meta property="og:site_name" content="${c.title}">`,
    raw('<meta property="og:type" content="website">'),
    h`<meta property="og:title" content="${name}">`,
    h`<meta property="og:description" content="${desc}">`,
    o.index === false ? '' : h`<meta property="og:url" content="${at}${o.url}">`,
    h`<meta property="og:image" content="${at}${card}">`,
    h`<meta property="og:image:type" content="image/jpeg">`,
    h`<meta property="og:image:width" content="${CARD_SIZE.width}">`,
    h`<meta property="og:image:height" content="${CARD_SIZE.height}">`,
    h`<meta property="og:image:alt" content="${alt}">`,
    raw('<meta name="twitter:card" content="summary_large_image">'),
    h`<meta name="twitter:image" content="${at}${card}">`,
    h`<meta name="twitter:image:alt" content="${alt}">`,
    // The closing tag of a script can not appear in JSON text once "<" is escaped.
    o.jsonLd ? raw(`<script type="application/ld+json">${JSON.stringify(o.jsonLd).replace(/</g, '\\u003c')}</script>`) : '',
    raw(first),
    raw('<link rel="stylesheet" href="/assets/site.css">'),
    ...(o.styles ?? []).map((s) => h`<link rel="stylesheet" href="${s}">`),
    raw('<meta name="color-scheme" content="dark light">'),
    h`<meta name="theme-color" media="(prefers-color-scheme: dark)" content="${museum.themeColour.dark}">`,
    h`<meta name="theme-color" media="(prefers-color-scheme: light)" content="${museum.themeColour.light}">`,
    raw('<link rel="icon" href="/favicon.svg" type="image/svg+xml">'),
    raw('<link rel="apple-touch-icon" href="/apple-touch-icon.png">'),
    // Where a program finds the open API of the museum (docs/decisions.md, S71). The site Worker sends the first three as a header too.
    ...(hasApi() ? [raw(API_LINKS), h`<meta name="mcp-server" content="${origin()}${MCP}">`] : []),
    data ? h`<link rel="alternate" type="application/json" href="${data}">` : '',
    ...(o.early ?? []).map((s) => h`<script src="${s}"></script>`),
  ];
  return raw(lines.filter((l) => l !== '' && l.s !== '').map(String).join('\n'));
}
