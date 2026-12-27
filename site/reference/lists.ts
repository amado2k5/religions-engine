// Lists: a row, the pages of a list, the A–Z index of a class and the list of each kind.
import type { Ctx } from '../kit/museum.ts';
import { name, thumb } from '../kit/parts.ts';
import { azView, listView, type AzView, type ListPage, type Row, type RowOpts } from '../kit/views.ts';
import { h, join, num, raw, type Raw } from '../lib/html.ts';
import { capital, kindLabel } from '../lib/labels.ts';
import { pathOf } from '../lib/address.ts';
import { byImportance, type R, type Store } from '../lib/store.ts';
import { t } from '../lib/strings.ts';
import { crumbs, frame, theLook } from './shell.ts';

/** The address of the list of each class: also `classIndex` of the museum. */
export const CLASSES = ['person', 'group', 'place', 'monument', 'route', 'object', 'holder', 'state', 'event', 'work', 'tradition', 'passage', 'feast', 'practice', 'source', 'topic'] as const;
export const classIndex = (): Record<string, string> => ({ ...(theLook().index ?? {
  ...Object.fromEntries(CLASSES.map((c) => [c, `/all/${pathOf(c)}/`])), period: '/chapters/', area: '/areas/', story: '/stories/' }) });

export function rowItem(store: Store, row: Row): Raw {
  const meta = join([row.kind, row.where, row.when, row.doubt], ' · ');
  return h`<li>${row.thumb ? thumb(store, row.r) : ''}${row.url ? h`<a href="${row.url}">${row.label}</a>` : h`<span class="plain">${row.label}</span>`}${row.names.map((n) => h` ${name(n.text, n.lang)}`)}${meta.s ? h` <span class="meta">${meta}</span>` : ''}${row.desc ? h` <span class="desc">${row.desc}</span>` : ''}</li>`;
}
export const rows = (store: Store, list: readonly Row[]): Raw => (list.length ? h`<ul class="rows">${list.map((r) => rowItem(store, r))}</ul>` : h`<p>${t('list.empty')}</p>`);

function pager(p: ListPage): Raw | '' {
  if (p.pages < 2) return '';
  return h`<nav class="pager" aria-label="${t('list.pages')}"><p>${t('list.page', p.n, p.pages)}</p><ul>${p.prev ? h`<li><a rel="prev" href="${p.prev}">${t('list.prev')}</a></li>` : ''}${
    p.numbers.map((x) => (x ? h`<li><a href="${x.url}"${x.n === p.n ? raw(' aria-current="page"') : ''}>${x.n}</a></li>` : h`<li aria-hidden="true">…</li>`))}${p.next ? h`<li><a rel="next" href="${p.next}">${t('list.next')}</a></li>` : ''}</ul></nav>`;
}

export type ListInfo = { family: string; title: string; full?: string; intro?: string; crumbs: [string, string][]; top?: Raw; /** The name of the number of records for the check `claims` (tools/check/claims.ts). A list without one prints no number. */ claim?: string };
/** "12 records", with the number marked as a claim. */
const counted = (total: number, claim: string): Raw => { const [before = '', after = ''] = t('list.count', '|').split('|'); return h`<p class="count">${before}<span data-claim="${claim}">${num(total)}</span>${after}</p>`; };
function writePages(ctx: Ctx, list: ListPage[], o: ListInfo): void {
  for (const p of list) {
    const title = `${o.full ?? o.title}${p.pages > 1 ? `, page ${p.n}` : ''}`;
    ctx.page(p.url, frame(ctx.store, { url: p.url, title, ...(o.intro ? { desc: o.intro } : {}) }, h`${crumbs(o.crumbs)}
<h1>${o.title}</h1>${p.total && o.claim ? counted(p.total, o.claim) : ''}${o.intro ? h`<p class="lede">${o.intro}</p>` : ''}
${o.top ?? ''}${rows(ctx.store, p.rows)}${pager(p)}`), { family: o.family });
  }
}
export const writeList = (ctx: Ctx, o: ListInfo & RowOpts & { base: string; items: readonly R[] }): void => writePages(ctx, listView(ctx.store, o), o);

const letterNav = (az: AzView): Raw | '' => (az.letters.length ? h`<nav class="letters" aria-label="${t('list.letters')}"><ul>${az.letters.map((l) => h`<li><a href="${l.url}">${l.letter.toUpperCase()} <span class="count">${num(l.count)}</span></a></li>`)}</ul></nav>` : '');

/** The A–Z index of every class, and one list for each kind of a class that has more than one. */
export function writeIndexes(ctx: Ctx): void {
  const { store } = ctx;
  const all: [string, string] = ['/all/', t('nav.records')];
  for (const cls of CLASSES) {
    const base = `/all/${pathOf(cls)}/`;
    const items = store.byClass.get(cls) ?? [];
    const title = capital(store.schema.classes[cls]!.plural);
    const az = azView(store, { base, items });
    const kinds = Map.groupBy(items, (r) => r.kind);
    const kindTitle = (k: string) => capital(kindLabel(store, { cls, kind: k }, true));
    const kindNav = kinds.size > 1 ? h`<h2>By kind</h2><ul>${[...kinds.keys()].sort().map((k) => h`<li><a href="${base}kind/${k}/">${kindTitle(k)}</a> <span class="count">${num(kinds.get(k)!.length)}</span></li>`)}</ul>` : '';
    ctx.page(base, frame(store, { url: base, title: t('list.az', title) }, h`${crumbs([all])}
<h1>${title}</h1>${letterNav(az) || h`<p>${t('list.empty')}</p>`}${az.featured.length ? h`<h2>${t('list.start')}</h2>${rows(store, az.featured)}` : ''}${kindNav}`), { family: 'index' });
    for (const l of az.letters) {
      const nav = letterNav(az);
      writePages(ctx, l.pages, { family: 'letter', claim: `records:${cls}:letter:${l.letter}`, title: `${title}: ${l.letter.toUpperCase()}`, crumbs: [all, [base, title]], ...(nav ? { top: nav } : {}) });
    }
    if (kinds.size > 1) for (const [kind, list] of [...kinds].sort(([a], [b]) => (a < b ? -1 : 1))) {
      writeList(ctx, { family: 'kind', claim: `records:${cls}:kind:${kind}`, base: `${base}kind/${kind}/`, title: kindTitle(kind), full: `${title}: ${kindTitle(kind)}`, items: list.slice().sort(byImportance), crumbs: [all, [base, title]] });
    }
  }
  ctx.page('/all/', frame(store, { url: '/all/', title: t('nav.records') }, h`${crumbs([])}<h1>${t('nav.records')}</h1>${classLinks(store)}`), { family: 'index' });
}
export const classLinks = (store: Store): Raw => theLook().links?.(store) ?? h`<ul>${CLASSES.filter((c) => store.byClass.get(c)?.length).map((c) => h`<li><a href="/all/${pathOf(c)}/">${capital(store.schema.classes[c]!.plural)}</a></li>`)}</ul>`;
