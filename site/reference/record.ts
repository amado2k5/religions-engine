// The page of one record, and the full list of a group of connections that is longer than the page shows.
import type { Ctx } from '../kit/museum.ts';
import { agesOfPlace, cites, figure, name, sourceLine, textsOfStone } from '../kit/parts.ts';
import { recordView, rowOf, type Part, type RecordView, type SourceRow } from '../kit/views.ts';
import { origin } from '../lib/meta.ts';
import { config, country } from '../../tools/lib/config.mjs';
import { h, join, num, raw, type Raw } from '../lib/html.ts';
import { dayWords } from '../lib/dates.ts';
import { hasPage } from '../lib/floor.ts';
import { capital } from '../lib/labels.ts';
import type { R, Store } from '../lib/store.ts';
import type { FrameView, QuietNotice } from '../kit/frames.ts';
import { t } from '../lib/strings.ts';
import { classIndex, rows, writeList } from './lists.ts';
import { crumbs, frame } from './shell.ts';

const link = (store: Store, r: R): Raw => (hasPage(store, r) ? h`<a href="${r.url}">${r.label}</a>` : h`${r.label}`);
const part = (p: Part): Raw => h`${p.href ? h`<a href="${p.href}"${p.external ? raw(' rel="external"') : ''}>${p.text}</a>` : p.text}${cites(p.note)}`;

export function sourcesSection(list: SourceRow[], citeName: string, url: string): Raw {
  return h`<section aria-labelledby="h-sources"><h2 id="h-sources">${t('rec.sources')}</h2><p>${t('rec.sources.intro')}</p><ol class="sources">${list.map(sourceLine)}</ol>
<h3>${t('rec.cite')}</h3><p>“${citeName}${/[.!?]$/.test(citeName) ? '' : '.'}” <cite>${config().title}</cite>. ${origin()}${url}</p></section>`;
}

/** The agreed core and the labelled accounts of a framed page, in the order in which the kit gives them. */
const accounts = (v: FrameView, order: string): Raw => h`<section aria-labelledby="h-views"><h2 id="h-views">${v.accounts.title}</h2><p class="m-derived">${order}</p>${v.accounts.list.map((a) => h`<section><h3>${a.label}</h3>${a.text}</section>`)}</section>${v.after ?? ''}`;
export const framed = (v: RecordView): Raw | '' => (v.frame && v.quiet ? h`<section class="m-account" aria-labelledby="h-account"><h2 id="h-account">${v.frame.core.title}</h2>${v.frame.core.text}</section>${accounts(v.frame, v.quiet.order)}${v.frame.written}` : '');
/** The last lines of a quiet page. */
export const wayOut = (q: QuietNotice | undefined): Raw | '' => (q ? h`<p class="m-derived">${q.verdict}</p><p>${q.wayOut.text} <a href="${q.wayOut.href}">${q.wayOut.label}</a></p>` : '');

/** Pictures: the lead picture, or the notice that stands in its place. */
const pictures = (store: Store, v: RecordView): Raw => h`${v.pictures.lead ? figure(store, v.pictures.lead, { lead: true, of: v.r }) : ''}${v.pictures.more.map((id) => figure(store, id, { of: v.r }))}`;

/** What the page of a chapter or of an area shares with the page of any other record. */
export function facts(store: Store, v: RecordView): Raw {
  const line = (label: string, value: Raw | string) => h`<div><dt>${label}</dt><dd>${value}</dd></div>`;
  const list = [
    ...v.dates.map((d) => line(d.label, h`${d.text}${d.hijri ? h` <span class="m-derived">${t('rec.hijri', d.hijri)}</span>` : ''}${d.calendar ? h` (${d.calendar})` : ''}${d.remark ? h` <span class="m-derived">${d.remark}</span>` : ''}${cites(d.note)}`)),
    ...v.facts.map((f) => line(f.label, join(f.parts.map(part), '; '))),
    ...(v.position ? [line(t('rec.coords'), h`${v.position.text}${v.position.doubt ? h` <span class="m-derived">${v.position.doubt}</span>` : ''}${cites(v.position.note)}`)] : []),
  ];
  return h`${list.length ? h`<section aria-labelledby="h-facts"><h2 id="h-facts">${t('rec.atAGlance')}</h2><dl class="facts">${list}</dl></section>` : ''}${
    v.names.length ? h`<section aria-labelledby="h-names"><h2 id="h-names">${t('rec.names')}</h2><div class="m-table" tabindex="0" role="region" aria-labelledby="h-names"><table><thead><tr><th scope="col">${t('rec.names.form')}</th><th scope="col">${t('rec.names.lang')}</th><th scope="col">${t('rec.names.by')}</th></tr></thead><tbody>${
      v.names.map((n) => h`<tr><td>${name(n.text, n.lang)}${n.latin ? h` ${name(n.latin, n.latinLang)}` : ''}${cites(n.note)}</td><td>${n.langName}${n.typeName ? `, ${n.typeName}` : ''}</td><td>${n.by ?? ''}</td></tr>`)}</tbody></table></div></section>` : ''}`;
}

/** The sentences that belong to someone: the kind, the owner, the words, the source. */
export const said = (store: Store, v: RecordView): Raw | '' => (v.said.length ? h`<section aria-labelledby="h-said"><h2 id="h-said">${t('rec.said')}</h2>${v.said.map((x) => h`<p class="said"><strong>${x.kind}${x.by ? h`, ${link(store, x.by)}` : ''}:</strong> ${x.text}${cites(x.note)}</p>`)}</section>` : '');

/** The words of a passage, complete without a script. `data-*` is the contract of ui/reader.js, which lights the same reference in the versions that count alike. */
export function reader(v: RecordView): Raw | '' {
  const x = v.reader;
  if (!x) return '';
  return h`<section aria-labelledby="h-reader" data-ui="reader" data-title="${x.title}"><h2 id="h-reader">${t('reader.title')}</h2><p class="m-derived">${t('reader.system', x.system)}</p>${
    x.versions.map((e) => h`<article data-version="${e.id}" data-align="${e.lit === undefined ? 'none' : `ref${e.lit || ''}`}" data-cite="${[e.edition, e.translator, e.licence].filter(Boolean).join(' · ')}"><h3>${e.edition}${cites(e.note)}</h3><p class="m-derived">${e.translator ? t('reader.translator', e.translator) : t('reader.original')} ${t('reader.licence', e.licence)} ${e.terms}</p>${
      e.lit === undefined && x.versions.length > 1 ? h`<p class="m-derived">${t('reader.parallel')}</p>` : ''}${e.lines.map(([ref, words], i) => h`<p id="w-${e.id}-${i + 1}" data-seg="${ref}"><span class="ref" data-ref>${ref}</span> <span lang="${e.lang}" dir="${e.dir}">${words}</span></p>`)}</article>`)}${
    x.aligned.map((a) => h`<p class="m-derived">${a.why}${cites(a.note)}</p>`)}${x.notes.map((n) => h`<p class="m-derived">${n}</p>`)}</section>`;
}

/** The days of a feast, with the rule, the maker and the test beside them. */
export const feastDays = (store: Store, v: RecordView): Raw | '' => (v.feastDays.length ? h`<section aria-labelledby="h-days"><h2 id="h-days">${t('feast.days')}</h2>${v.feastDays.map((x) => h`<h3>${x.title}</h3><p>${x.rule}${cites(x.note)}</p><ul>${
  x.days.map((d) => h`<li>${d.until ? t('feast.span', dayWords(d.on), dayWords(d.until)) : dayWords(d.on)}${d.local ? h` <span class="m-derived">${d.local}, ${x.calendar}</span>` : ''}${d.by ? h` · ${link(store, d.by)}` : ''}${d.where ? h` · ${d.where}` : ''}</li>`)}</ul><p class="m-derived">${t('feast.maker')} <a href="${x.maker.url}" rel="external">${x.maker.name}</a> (${x.maker.terms}). ${t('feast.tested', x.tested.join('; '))}</p>${
  x.limits.map((l) => h`<p class="m-derived">${l}</p>`)}`)}</section>` : '');

export function recordPage(ctx: Ctx, r: R): void {
  const { store } = ctx;
  const v = recordView(store, r, { classIndex: classIndex(), near: { km: 50, most: 8 } });
  const index = classIndex()[r.cls];
  const trail: [string, string][] = v.within.length ? v.within.map((x) => [x.url, x.label]) : index ? [[index, capital(store.schema.classes[r.cls]!.plural)]] : [];
  const step = (word: string, x: { url: string; label: string } | undefined) => (x ? h`<li>${word}: <a href="${x.url}">${x.label}</a></li>` : '');
  const seen = (x: R | undefined) => (x && hasPage(store, x) ? x : undefined);
  const ways = [step(t('compass.earlier'), seen(v.earlier)), step(t('compass.later'), seen(v.later)), ...(v.way ? [step(t('way.prev'), seen(v.way.prev)), step(t('way.next'), seen(v.way.next)), step(t('way.list'), v.way.up)] : [])].filter(Boolean);
  const body = h`<article${v.quiet ? raw(` data-tone="${v.quiet.tone}"`) : ''}>${crumbs(trail)}
<p class="kicker">${join([v.kind, v.area ? h`<a href="${store.byId.get(v.area.id)?.url ?? '/areas/'}">${v.area.label}</a>` : '', v.chapter ? h`<a href="${store.byId.get(v.chapter.id)?.url ?? '/chapters/'}">${v.chapter.label}</a>` : ''], ' · ')}</p>
<h1>${v.title}</h1>${v.kept ? h`<p>${v.kept}</p>` : ''}
${v.forms.length ? h`<p class="forms">${join(v.forms.map((n) => h`${name(n.text, n.lang)}${n.latin ? h` ${name(n.latin, n.latinLang)}` : ''}${cites(n.note)}`), ' · ')}</p>` : ''}
${v.when ? h`<p>${v.when}</p>` : ''}${v.desc ? h`<p class="lede">${v.desc}</p>` : ''}${v.tie ? h`<p>${t('rec.tie', country().name)} ${v.tie}</p>` : ''}${v.listed ? '' : h`<p class="m-derived" data-outside>${t('rec.outside')}</p>`}
${v.home ? h`<aside class="m-notice"><h2>${t('rec.home', v.home.name)}</h2><p>${t('rec.home.text', v.home.name, country().name)}${v.home.url ? h` <a href="${v.home.url}" rel="external">${t('rec.home.link', v.home.name)}</a>.` : ''}</p></aside>` : ''}
${pictures(store, v)}
${v.account ?? ''}${framed(v)}
${v.texts.length ? h`<section aria-labelledby="h-text"><h2 id="h-text">${t('rec.text')}</h2>${textsOfStone(v.texts)}</section>` : ''}
${said(store, v)}${reader(v)}${feastDays(store, v)}
${facts(store, v)}${v.remarks.map((x) => h`<p class="m-derived">${x}</p>`)}
${v.stops.length ? h`<section aria-labelledby="h-stops"><h2 id="h-stops">${t('rec.stops')}</h2><ol>${v.stops.map((s) => h`<li>${s.rec ? link(store, s.rec) : s.text}${cites(s.note)}</li>`)}</ol></section>` : ''}
${v.groups.length ? h`<section aria-labelledby="h-conn"><h2 id="h-conn">${t('rec.connections')}</h2>${v.groups.map((g) => h`<h3>${g.title} <span class="count">${num(g.list.length)}</span></h3>${rows(store, g.shown.map((x) => rowOf(store, x, { from: r.id, cert: g.cert, basis: g.basis })))}${g.rest ? h`<p><a href="${g.url}">${t('rec.seeAll', num(g.list.length))}</a></p>` : ''}`)}</section>` : ''}
${v.lines.length ? h`<section aria-labelledby="h-lines"><h2 id="h-lines">${t('rec.lines')}</h2>${agesOfPlace(store, v.lines)}</section>` : ''}
${v.near.length ? h`<section aria-labelledby="h-near"><h2 id="h-near">${t('rec.near')}</h2><ul>${v.near.map((x) => h`<li>${link(store, x.rec)} <span class="meta">${t('rec.near.km', x.km < 10 ? x.km.toFixed(1) : String(Math.round(x.km)))}</span></li>`)}</ul></section>` : ''}
${v.through.length ? h`<section aria-labelledby="h-through"><h2 id="h-through">${t('rec.through')}</h2><p>${t('rec.through.note', v.area!.label)}</p><ul>${v.through.map((x) => h`<li>${x.count ? h`<a href="/at/${v.area!.id.slice(5)}/${x.chapter.id.slice(7)}/">${x.chapter.label}</a>` : x.chapter.label} ${x.years} <span class="count">${num(x.count)}</span></li>`)}</ul></section>` : ''}
${v.books.length ? h`<section aria-labelledby="h-library"><h2 id="h-library">${t('rec.library')}</h2><p>${t('rec.library.note')}</p><ul>${v.books.map((b) => h`<li><a href="${b.book.url}">${b.book.label}</a> ${b.by} <a href="${b.href}" rel="external">${b.where}</a></li>`)}</ul></section>` : ''}
${v.ids.length ? h`<section aria-labelledby="h-ids"><h2 id="h-ids">${t('rec.ids')}</h2><ul>${v.ids.map((x) => h`<li>${x.label}: <a href="${x.href}" rel="external">${x.lang ? name(x.text, x.lang) : x.text}</a></li>`)}</ul></section>` : ''}
${v.credits.map((c) => h`<p class="credit">${c.text}${c.source ? h` <a href="${c.source.url}">${c.source.label}</a>` : ''}${c.licence?.url ? h` · <a href="${c.licence.url}" rel="external license">${c.licence.label}</a>` : ''}</p>`)}
${ways.length ? h`<nav aria-label="${t('compass.label')}"><ul>${ways}</ul></nav>` : ''}
${sourcesSection(v.sources, v.citeName, r.url)}${wayOut(v.quiet)}</article>`;
  ctx.page(r.url, frame(store, { url: r.url, title: v.fullTitle, desc: v.description, jsonLd: v.jsonLd, ...(v.card ? { card: v.card } : {}) }, body), { family: 'record' });
  for (const g of v.groups) if (g.rest) writeList(ctx, { family: 'connections', base: g.url, title: `${v.title}: ${g.title}`, items: g.list, from: r.id, cert: g.cert, basis: g.basis, crumbs: [[r.url, r.label]] });
}
