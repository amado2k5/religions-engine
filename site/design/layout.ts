// A museum with a design of its own (order R-09). The engine reads the records, cuts them into parts and writes the pages; the templates of the museum say
// how a page looks: its shell, a record, a list, the first screen. The pages that are the same in every museum (search, about, support, sounds, a wrong
// address) stand in the museum's own shell. A list without a record is not written, and its word leaves the header until it has one.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { config, family } from '../../tools/lib/config.mjs';
import { ENGINE } from '../../tools/lib/paths.ts';
import { head } from '../kit/head.ts';
import type { Ctx, Museum } from '../kit/museum.ts';
import { azView, listView, recordView, repositoryUrl, rowOf, type ListPage, type RecordView, type Row } from '../kit/views.ts';
import { hasPage } from '../lib/floor.ts';
import { h, num, raw, type Raw } from '../lib/html.ts';
import { capital, kindLabel } from '../lib/labels.ts';
import { dataTermsLine, textLicence } from '../lib/licence.ts';
import { byName, type R, type Store } from '../lib/store.ts';
import { t } from '../lib/strings.ts';
import { CLASSES, rows, writeList } from '../reference/lists.ts';
import { aboutPages, notFound, searchPage, storyPages } from '../reference/pages.ts';
import { crumbs, useLook, type FrameOpts } from '../reference/shell.ts';
import { partsOf, type Parts } from './blocks.ts';

/** registry/support.json: the gift shop of islam.museum (the founder's wish, order R-12). */
const SHOP = (JSON.parse(readFileSync(join(ENGINE, 'registry', 'support.json'), 'utf8')) as { shop: { url: string } }).shop.url;

export type Link = readonly [href: string, words: string];
/** The list of a class at an address of the museum's own. */
export type OwnList = { base: string; title: string; lede: string; /** The words of the header and of the way back; the title stands in for them. */ word?: string };
export type Foot = {
  /** The sentence that no person has checked the pages. The check `unchecked` looks for it on every page. */
  unchecked: string; terms: Raw;
  about: Link[]; names: Link; sounds?: Link; support?: Link; /** The gift shop of the parent museum, an address outside. */ shop?: Link; email?: string; code: Link; parent: { name: string; url: string }; /** The other museums of the family by the alphabet. One without an address is not open yet: it is named and not linked. */ sisters: { name: string; url?: string }[];
  /** The lists that the header does not name. */
  lists: Link[];
};
export type ShellPage = {
  url: string; title: string; main: Raw;
  /** False for a page that the engine writes: its text comes in one piece, and the shell sets it into its own form. */
  own: boolean;
  nav: { href: string; words: string; current: boolean }[]; foot: Foot;
};
export type RecordPage = { ctx: Ctx; store: Store; r: R; v: RecordView; parts: Parts; crumbs: Raw; list?: OwnList };
export type ListSheet = {
  ctx: Ctx; store: Store; cls: string; list: OwnList; page: ListPage; crumbs: Raw; /** "12 records", with the number marked for the check `claims`. */ count: Raw; pager: Raw | '';
  /** The rows of this page by kind, when the list has more than one kind. */
  kinds: { label: string; rows: Row[] }[]; /** Every record of the list, for a map or a table on its first page. */ items: R[];
};
export type NamesSheet = { store: Store; url: string; title: string; lede: string; crumbs: Raw; letters: Raw | ''; count: Raw; /** The parts of the page: one letter, or all of them while they are few. */ parts: { letter: string; rows: Row[] }[]; pager: Raw | '' };

export type Design = {
  /** The folder site/ of the museum: `import.meta.dirname`. */
  site: string; sheet: readonly string[]; firstFonts: readonly string[]; themeColour: { dark: string; light: string };
  /** The classes with a list and addresses of the museum's own, in the order in which the lists are named. */
  lists: Readonly<Record<string, OwnList>>;
  /** Every page by name, from A to Z. */
  names: OwnList;
  /** The words of the header in their order: the class of a list, or an address of the museum's own with its words. */
  nav: readonly (string | Link)[];
  /** The address and the name of the list of the stories, when the museum tells any. */
  stories?: Link;
  shell(p: ShellPage): Raw;
  record(p: RecordPage): Raw;
  list(p: ListSheet): Raw;
  namesPage(p: NamesSheet): Raw;
  home(ctx: Ctx): { title?: string; desc?: string; main: Raw };
  /** Further pages of the museum's own structure. Each is written with `page`, and `has` says beforehand whether it will exist. */
  more?: { href: string; words: string; has(store: Store): boolean; write(ctx: Ctx, page: WritePage): void }[];
  /** How near counts as near, in kilometres. */
  near?: { km: number; most: number };
};
export type WritePage = (url: string, title: string, main: Raw, o?: { desc?: string; family?: string }) => void;

/** While the museum is small, the page of all names shows them all; the pages of the letters exist from the first day, so that no address changes later. */
const ALL_NAMES = 300;
type Sound = { id: string; title: string; seconds: number; about: string; care?: string; by: string; licence: string; at: string; url: string; opened: string };

export const themeButton = (): Raw => h`<button class="theme" type="button" data-ui="theme" hidden>Theme: as the device</button>`;
/** The search field of a header. It works without a script: it leads to the lists on the search page. */
export const findForm = (o: { label: string; placeholder?: string; button: string; seen?: boolean }): Raw => h`<form class="find" role="search" action="/search/" data-ui="find"><label${o.seen ? '' : raw(' class="vh"')} for="find-q">${o.label}</label> <input id="find-q" type="search"${o.placeholder ? h` placeholder="${o.placeholder}"` : ''} autocomplete="off"><button type="submit">${o.button}</button></form>`;
export const navItems = (nav: ShellPage['nav']): Raw => h`${nav.map((n) => h`<li><a href="${n.href}"${n.current ? raw(' aria-current="true"') : ''}>${n.words}</a></li>`)}`;
export { crumbs, rows };

const counted = (n: number, claim: string): Raw => { const [before = '', after = ''] = t('list.count', '|').split('|'); return h`<span class="count">${before}<span data-claim="${claim}">${num(n)}</span>${after}</span>`; };
function pager(p: ListPage): Raw | '' {
  if (p.pages < 2) return '';
  return h`<nav class="pager" aria-label="${t('list.pages')}"><p>${t('list.page', p.n, p.pages)}</p><ul>${p.prev ? h`<li><a rel="prev" href="${p.prev}">${t('list.prev')}</a></li>` : ''}${
    p.numbers.map((x) => (x ? h`<li><a href="${x.url}"${x.n === p.n ? raw(' aria-current="page"') : ''}>${x.n}</a></li>` : h`<li aria-hidden="true">…</li>`))}${p.next ? h`<li><a rel="next" href="${p.next}">${t('list.next')}</a></li>` : ''}</ul></nav>`;
}

/** Makes the museum from its design. */
export function museumOf(d: Design): Museum {
  const soundsFile = join(d.site, 'sounds.json');
  const sounds = existsSync(soundsFile) ? JSON.parse(readFileSync(soundsFile, 'utf8')) as Sound[] : [];
  /** What the lists show: a record without a page (the floor) has its row there, without a link. */
  const listed = (store: Store, cls: string) => (store.byClass.get(cls) ?? []).filter((r) => r.low || hasPage(store, r));
  const filled = (store: Store, cls: string) => listed(store, cls).length > 0;
  const word = (l: OwnList) => l.word ?? l.title;
  /** Where the list of each class stands. A class without a record has no list, so its address leads to the page of all names (`settle`). */
  const index: Record<string, string> = { ...Object.fromEntries([...CLASSES, 'period', 'area', 'story'].map((c) => [c, d.names.base])), ...(d.stories ? { story: d.stories[0] } : {}), ...Object.fromEntries(Object.entries(d.lists).map(([c, l]) => [c, l.base])) };
  const settle = (store: Store): void => { for (const [c, l] of Object.entries(d.lists)) index[c] = filled(store, c) ? l.base : d.names.base; if (d.stories) index.story = filled(store, 'story') ? d.stories[0] : d.names.base; };
  const more = (store: Store): Link[] => (d.more ?? []).filter((m) => m.has(store)).map((m) => [m.href, m.words]);
  const tells = (store: Store): boolean => d.stories !== undefined && filled(store, 'story');
  /** Every list and page of the museum's own that exists, in the order of the design. */
  const all = (store: Store): Link[] => [...Object.entries(d.lists).filter(([c]) => filled(store, c)).map(([, l]): Link => [l.base, word(l)]), ...more(store), ...(tells(store) ? [d.stories!] : [])];
  const navOf = (store: Store): Link[] => {
    const there = new Map(all(store));
    return d.nav.flatMap((n): Link[] => { const [href, words] = typeof n === 'string' ? [d.lists[n]!.base, word(d.lists[n]!)] : n; return there.has(href) ? [[href, words]] : []; });
  };
  const footOf = (store: Store, nav: Link[]): Foot => {
    const { email, support } = config();
    const { parent, sisters, closed } = family();
    const named = new Set(nav.map(([href]) => href));
    return {
      unchecked: t('site.unchecked'), terms: h`${t('foot.line', textLicence(), dataTermsLine(store))}`,
      about: [['/about/', t('about.title')], ...['method', 'sources', 'licences', 'privacy', ...(support ? ['volunteer'] : [])].map((k): Link => [`/about/${k}/`, t(`about.${k}.title`)])],
      names: [d.names.base, d.names.title], ...(sounds.length ? { sounds: ['/sounds/', 'Sounds library'] as Link } : {}), ...(support ? { support: ['/about/support/', t('about.support.title')] as Link, shop: [SHOP, t('about.shop')] as Link } : {}),
      ...(email ? { email: String(email) } : {}), code: [repositoryUrl(), t('foot.code')], parent, sisters: [...sisters.map(({ name, url }) => ({ name, url })), ...closed.map(({ name }) => ({ name }))].sort((a, b) => (a.name < b.name ? -1 : 1)), lists: all(store).filter(([href]) => !named.has(href)),
    };
  };
  const wrap = (store: Store, o: FrameOpts & { own?: boolean }, main: Raw): string => {
    const nav = navOf(store);
    const body = d.shell({
      url: o.url, title: o.title, main, own: o.own === true, foot: footOf(store, nav),
      nav: nav.map(([href, words]) => ({ href, words, current: o.url.startsWith(href) })),
    });
    return h`<!doctype html>
<html lang="${config().lang}" dir="ltr">
<head>
${head(d, { early: ['/assets/theme.js'], ...o })}
</head>
<body${o.url === '/' ? raw(' class="first"') : ''}>
<a class="skip" href="#main">${t('site.skip')}</a>
${body}
${['/ui/boot.js', '/assets/site.js', ...(o.scripts ?? [])].map((s) => h`<script type="module" src="${s}"></script>`)}
</body>
</html>
`.s;
  };
  useLook({
    firstFonts: d.firstFonts, themeColour: d.themeColour, index, frame: wrap, ...(d.stories ? { stories: d.stories } : {}),
    links: (store) => h`<ul>${[...all(store), [d.names.base, d.names.title] as const].map(([href, words]) => h`<li><a href="${href}">${words}</a></li>`)}</ul>`,
  });

  function writeRecord(ctx: Ctx, r: R): void {
    const { store } = ctx;
    const v = recordView(store, r, { classIndex: index, near: d.near ?? { km: 50, most: 8 } });
    const list = d.lists[r.cls];
    const back: Link = list ? [list.base, word(list)] : [d.names.base, d.names.title];
    const main = h`<article${v.quiet ? raw(` data-tone="${v.quiet.tone}"`) : ''}>${d.record({ ctx, store, r, v, parts: partsOf(store, v), crumbs: crumbs([[...back]]), ...(list ? { list } : {}) })}</article>`;
    ctx.page(r.url, wrap(store, { url: r.url, title: v.fullTitle, desc: v.description, jsonLd: v.jsonLd, own: true, ...(v.card ? { card: v.card } : {}) }, main), { family: list ? r.cls : 'record' });
    for (const g of v.groups) if (g.rest) writeList(ctx, { family: 'connections', base: g.url, title: `${v.title}: ${g.title}`, items: g.list, from: r.id, cert: g.cert, basis: g.basis, crumbs: [[r.url, r.label]] });
  }
  function writeLists(ctx: Ctx): void {
    const { store } = ctx;
    for (const [cls, list] of Object.entries(d.lists)) {
      const items = listed(store, cls).sort(byName);
      if (!items.length) continue;
      const kinds = new Set(items.map((r) => r.kind));
      for (const page of listView(store, { base: list.base, items })) {
        const here = [...Map.groupBy(page.rows, (x) => x.r.kind)].map(([kind, rs]) => ({ label: capital(kindLabel(store, { cls, kind }, true)), rows: rs })).sort((a, b) => (a.label < b.label ? -1 : 1));
        const main = d.list({ ctx, store, cls, list, page, crumbs: crumbs([]), count: counted(items.length, `records:${cls}`), pager: pager(page), kinds: kinds.size > 1 ? here : [], items });
        ctx.page(page.url, wrap(store, { url: page.url, title: `${list.title}${page.n > 1 ? `, page ${page.n}` : ''}`, desc: list.lede, own: true }, main), { family: `list-${cls}` });
      }
    }
  }
  /**
   * All names. The sources and the museums that hold an object are found by name here too: they have no list of their own.
   * The address of a record without a page leads to its row here.
   */
  const nameItems = (store: Store): R[] => CLASSES.flatMap((c) => listed(store, c)).concat(tells(store) ? listed(store, 'story') : []);
  const rowPages = new WeakMap<Store, Map<string, string>>();
  const rowOf = (store: Store, r: R): string => {
    let at = rowPages.get(store);
    if (!at) {
      at = new Map(azView(store, { base: d.names.base, items: nameItems(store), featured: [] }).letters.flatMap((l) => l.pages.flatMap((p) => p.rows.map((x): [string, string] => [x.r.id, p.url]))));
      rowPages.set(store, at);
    }
    return at.get(r.id) ?? d.names.base;
  };
  function writeNames(ctx: Ctx): void {
    const { store } = ctx;
    const items = nameItems(store);
    const az = azView(store, { base: d.names.base, items, featured: [] });
    const letters = h`<nav class="letters" aria-label="${t('list.letters')}"><ul>${az.letters.map((l) => h`<li><a href="${l.url}">${l.letter.toUpperCase()} <span class="count">${num(l.count)}</span></a></li>`)}</ul></nav>`;
    // The kind says what a row is, because the list holds every class.
    const named = (row: Row): Row => (row.kind ? row : { ...row, kind: capital(kindLabel(store, row.r)) });
    const parts = items.length <= ALL_NAMES ? az.letters.map((l) => ({ letter: l.letter.toUpperCase(), rows: l.pages.flatMap((p) => p.rows).map(named) })) : [];
    const common = { store, title: d.names.title, lede: d.names.lede, letters };
    ctx.page(d.names.base, wrap(store, { url: d.names.base, title: d.names.title, desc: d.names.lede, own: true }, d.namesPage({ ...common, url: d.names.base, crumbs: crumbs([]), count: counted(items.length, 'records'), parts, pager: '' })), { family: 'names' });
    for (const l of az.letters) for (const p of l.pages) {
      const title = `${d.names.title}: ${l.letter.toUpperCase()}`;
      ctx.page(p.url, wrap(store, { url: p.url, title: `${title}${p.n > 1 ? `, page ${p.n}` : ''}`, own: true }, d.namesPage({ ...common, title, url: p.url, crumbs: crumbs([[d.names.base, d.names.title]]), count: h`<span class="count">${num(l.count)}</span>`, parts: [{ letter: l.letter.toUpperCase(), rows: p.rows.map(named) }], pager: pager(p) })), { family: 'letter' });
    }
  }
  function soundsPage(ctx: Ctx): void {
    if (!sounds.length) return;
    const lede = 'Places where you can listen. The museum keeps no sound files of its own: each link leads to the site that holds the recording.';
    ctx.page('/sounds/', wrap(ctx.store, { url: '/sounds/', title: 'Sounds library', desc: lede }, h`${crumbs([])}<h1>Sounds library</h1><p class="lede">${lede}</p><ul>${sounds.map((s) => h`<li><p><a href="${s.url}" rel="external">${s.title}</a>, at ${s.at}</p><p>Our file describes it as ${s.about}. ${s.seconds} seconds. Recording: ${s.by}, ${s.licence}.${s.care ? ` ${s.care}` : ''} Nobody of the museum has listened to it.</p></li>`)}</ul>`), { family: 'sounds' });
  }

  return {
    styles: { sheet: d.sheet }, firstFonts: d.firstFonts, themeColour: d.themeColour,
    engineScripts: ['search-keys.js', 'search-text.js', 'search-lines.js', 'theme.js', 'fold.js'],
    sharedScripts: join(ENGINE, 'site', 'reference', 'scripts'), site: d.site, classIndex: index, rowOf,
    formerAddress(id: string) {
      const [cls, slug] = id.split('/');
      const list = d.lists[cls!];
      return list && slug ? list.base + slug + '/' : undefined;
    },
    standsFor: Object.fromEntries(Object.entries(d.lists).map(([cls, l]) => [cls, (r: R) => `${l.base}${r.id.slice(cls.length + 1)}/`])),
    pages(ctx: Ctx) {
      const { store } = ctx;
      settle(store);
      for (const f of readdirSync(join(ENGINE, 'ui')).filter((f) => f.endsWith('.js') && !f.startsWith('.') && f !== 'search.js').sort()) ctx.out.write(`ui/${f}`, readFileSync(join(ENGINE, 'ui', f)));
      // A museum may have small parts of its own (site/ui/<name>.js): a page asks for one with data-ui="<name>", like for a part of the engine.
      const own = join(d.site, 'ui');
      if (existsSync(own)) for (const f of readdirSync(own).filter((f) => f.endsWith('.js') && !f.startsWith('.')).sort()) {
        if (existsSync(join(ENGINE, 'ui', f))) throw new Error(`site/ui/${f}: the engine has a part of this name (ui/${f}); give yours another`);
        ctx.out.write(`ui/${f}`, readFileSync(join(own, f)));
      }
      const home = d.home(ctx);
      ctx.page('/', wrap(store, { url: '/', title: home.title ?? config().title, ...(home.desc ? { desc: home.desc } : {}), own: true }, home.main), { family: 'home' });
      for (const cls of CLASSES) for (const r of ctx.records(cls)) writeRecord(ctx, r);
      writeLists(ctx);
      writeNames(ctx);
      for (const m of d.more ?? []) if (m.has(store)) m.write(ctx, (url, title, main, o = {}) => ctx.page(url, wrap(store, { url, title, own: true, ...(o.desc ? { desc: o.desc } : {}) }, main), { family: o.family ?? 'more' }));
      if (tells(store)) storyPages(ctx);
      soundsPage(ctx);
      aboutPages(ctx);
      searchPage(ctx);
      notFound(ctx);
    },
  };
}
/** The rows of some records, for a first screen. */
export const rowsOf = (store: Store, list: readonly R[]): Row[] => list.map((r) => rowOf(store, r));
