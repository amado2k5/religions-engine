// What a record has to say, cut into named parts without a heading of their own. The template of a museum puts them in its order and its form: rows, bands, leaves.
import { agesOfPlace, cites, figure, name, sourceLine, textsOfStone } from '../kit/parts.ts';
import { rowOf, type RecordView } from '../kit/views.ts';
import { config, country } from '../../tools/lib/config.mjs';
import { dayWords } from '../lib/dates.ts';
import { hasPage } from '../lib/floor.ts';
import { h, join, num, raw, type Raw } from '../lib/html.ts';
import { origin } from '../lib/meta.ts';
import type { R, Store } from '../lib/store.ts';
import { langName } from '../lib/labels.ts';
import { t } from '../lib/strings.ts';
import { rows } from '../reference/lists.ts';

/** One part of a page: `id` for its anchor, `label` for its heading, `n` for how much it holds. */
export type Block = { id: string; label: string; body: Raw; n?: number };
/** The heading of a part has the id `h-<id>`: the text search leads to `#h-account`. */
export const at = (b: Pick<Block, 'id'>): string => `h-${b.id}`;
export const link = (store: Store, r: R): Raw => (hasPage(store, r) ? h`<a href="${r.url}">${r.label}</a>` : h`${r.label}`);
/** The words of a passage with their language and direction. */
export const words = (e: { lang: string; dir: string }, text: string): Raw => h`<span lang="${e.lang}" dir="${e.dir}">${text}</span>`;

export type Version = NonNullable<RecordView['reader']>['versions'][number];
/** The versions of a passage: those that count alike, in rows of one reference each, and the parallels, which stand alone. */
export function facing(x: NonNullable<RecordView['reader']>): { alike: Version[]; rows: { ref: string; cells: (string | undefined)[] }[]; apart: Version[] } {
  const groups = Map.groupBy(x.versions.filter((v) => v.lit !== undefined), (v) => v.lit);
  const alike = [...groups.values()].sort((a, b) => b.length - a.length)[0] ?? [];
  const set = new Set(alike);
  const refs: string[] = [];
  for (const v of alike) for (const [ref] of v.lines) if (!refs.includes(ref)) refs.push(ref);
  const by = alike.map((v) => new Map(v.lines.map(([ref, text]) => [ref, text] as const)));
  return { alike, rows: refs.map((ref) => ({ ref, cells: by.map((m) => m.get(ref)) })), apart: x.versions.filter((v) => !set.has(v)) };
}
/** The language of a version, and its letters where they are Latin ones for a language that has a script of its own. */
export const tongue = (e: Pick<Version, 'lang'>): string => `${langName(e.lang)}${e.lang.endsWith('-Latn') ? ', in Latin letters' : ''}`;
export const citeOf = (e: Version): string => [e.edition, e.translator, e.licence].filter(Boolean).join(' · ');
/** Who made a version and under which licence it stands: it stands with the words on every page. */
export const versionLine = (e: Version): Raw => h`${e.edition}${cites(e.note)}. ${e.translator ? t('reader.translator', e.translator) : t('reader.original')} ${t('reader.licence', e.licence)} ${e.terms}`;
/** The head of a column: the edition and its licence in few words. The whole line stands below the words (`editions`). */
export const versionHead = (e: Version): Raw => h`${e.edition} · ${e.licence}`;
export const editions = (list: readonly Version[]): Raw => h`<ul class="editions">${list.map((e) => h`<li>${versionLine(e)}</li>`)}</ul>`;
export const readerNotes = (x: NonNullable<RecordView['reader']>): Raw => h`<p class="m-derived">${t('reader.system', x.system)}</p>${x.aligned.map((a) => h`<p class="m-derived">${a.why}${cites(a.note)}</p>`)}${x.notes.map((n) => h`<p class="m-derived">${n}</p>`)}`;

const part = (p: { text: string; href?: string; note?: number; external?: true }): Raw => h`${p.href ? h`<a href="${p.href}"${p.external ? raw(' rel="external"') : ''}>${p.text}</a>` : p.text}${cites(p.note)}`;

export type Parts = {
  /** What stands before anything else: the line that a page has no source from inside, the museum that owns the record, the notice of a quiet page. */
  notices: Raw;
  /** Every part that this record has, by its id. */
  by: Readonly<Record<string, Block | undefined>>;
  /** The connections, one part for each group. */
  groups: Block[];
  /** The last lines of a quiet page. */
  end: Raw | '';
};

/** The parts of one record. `reader` and `said` are given as data in `v`: their form is the heart of a design. */
export function partsOf(store: Store, v: RecordView): Parts {
  const by: Record<string, Block> = {};
  const put = (id: string, label: string, body: Raw | '', n?: number) => { if (body !== '' && body.s.trim()) by[id] = { id, label, body, ...(n === undefined ? {} : { n }) }; };
  const pics = [v.pictures.lead ? figure(store, v.pictures.lead, { lead: true, of: v.r }) : '', ...v.pictures.more.map((id) => figure(store, id, { of: v.r }))].filter((x): x is Raw => x !== '');
  put('pictures', 'To look at', h`${pics}`, pics.length);
  // The account comes with a section and a heading of its own; the template gives both.
  if (v.account) put('account', t('rec.account'), raw(v.account.s.replace(/^<section class="m-account"[^>]*><h2 id="h-account">.*?<\/h2>([\s\S]*)<\/section>$/, '$1')));
  if (v.frame && v.quiet) {
    put('core', v.frame.core.title, v.frame.core.text);
    put('views', v.frame.accounts.title, h`<p class="m-derived">${v.quiet.order}</p>${v.frame.accounts.list.map((a) => h`<section><h3>${a.label}</h3>${a.text}</section>`)}${v.frame.after ?? ''}${v.frame.written}`);
  }
  put('stone', t('rec.text'), textsOfStone(v.texts));
  put('days', t('feast.days'), h`${v.feastDays.map((x) => h`<h3>${x.title}</h3><p>${x.rule}${cites(x.note)}</p><ul class="days">${
    x.days.map((d) => h`<li>${d.until ? t('feast.span', dayWords(d.on), dayWords(d.until)) : dayWords(d.on)}${d.local ? h` <span class="m-derived">${d.local}, ${x.calendar}</span>` : ''}${d.by ? h` · ${link(store, d.by)}` : ''}${d.where ? h` · ${d.where}` : ''}</li>`)}</ul><p class="m-derived">${t('feast.maker')} <a href="${x.maker.url}" rel="external">${x.maker.name}</a> (${x.maker.terms}). ${t('feast.tested', x.tested.join('; '))}</p>${
    x.limits.map((l) => h`<p class="m-derived">${l}</p>`)}`)}`);
  const line = (label: string, value: Raw | string) => h`<div><dt>${label}</dt><dd>${value}</dd></div>`;
  const facts = [
    ...v.dates.map((d) => line(d.label, h`${d.text}${d.hijri ? h` <span class="m-derived">${t('rec.hijri', d.hijri)}</span>` : ''}${d.calendar ? h` (${d.calendar})` : ''}${d.remark ? h` <span class="m-derived">${d.remark}</span>` : ''}${cites(d.note)}`)),
    ...v.facts.map((f) => line(f.label, join(f.parts.map(part), '; '))),
    ...(v.position ? [line(t('rec.coords'), h`${v.position.text}${v.position.doubt ? h` <span class="m-derived">${v.position.doubt}</span>` : ''}${cites(v.position.note)}`)] : []),
  ];
  if (facts.length) put('facts', t('rec.atAGlance'), h`<dl class="facts">${facts}</dl>`, facts.length);
  // The forms of today stand under the title; the part appears when a source gives more than those.
  if (v.names.length > v.forms.length) put('names', t('rec.names'), h`<ul class="names">${v.names.map((n) => h`<li>${name(n.text, n.lang)}${n.latin ? h` ${name(n.latin, n.latinLang)}` : ''}${cites(n.note)} <span class="meta">${join([h`${n.langName}${n.typeName ? `, ${n.typeName}` : ''}`, n.by ?? ''], ' · ')}</span></li>`)}</ul>`, v.names.length);
  if (v.remarks.length) put('remarks', 'Of this page', h`${v.remarks.map((x) => h`<p class="m-derived">${x}</p>`)}`);
  if (v.stops.length) put('stops', t('rec.stops'), h`<ol>${v.stops.map((s) => h`<li>${s.rec ? link(store, s.rec) : s.text}${cites(s.note)}</li>`)}</ol>`, v.stops.length);
  if (v.lines.length) put('lines', t('rec.lines'), h`${agesOfPlace(store, v.lines)}`);
  if (v.near.length) put('near', t('rec.near'), h`<ul>${v.near.map((x) => h`<li>${link(store, x.rec)} <span class="meta">${t('rec.near.km', x.km < 10 ? x.km.toFixed(1) : String(Math.round(x.km)))}</span></li>`)}</ul>`, v.near.length);
  if (v.books.length) put('library', t('rec.library'), h`<p>${t('rec.library.note')}</p><ul>${v.books.map((b) => h`<li><a href="${b.book.url}">${b.book.label}</a> ${b.by} <a href="${b.href}" rel="external">${b.where}</a></li>`)}</ul>`, v.books.length);
  if (v.ids.length) put('ids', t('rec.ids'), h`<ul>${v.ids.map((x) => h`<li>${x.label}: <a href="${x.href}" rel="external">${x.lang ? name(x.text, x.lang) : x.text}</a></li>`)}</ul>`, v.ids.length);
  const cite = h`<p>“${v.citeName}${/[.!?]$/.test(v.citeName) ? '' : '.'}” <cite>${config().title}</cite>. ${origin()}${v.r.url}</p>`;
  put('sources', t('rec.sources'), h`<p class="m-derived">${t('rec.sources.intro')}</p><ol class="sources">${v.sources.map(sourceLine)}</ol>${v.credits.map((c) => h`<p class="credit">${c.text}${c.source ? h` <a href="${c.source.url}">${c.source.label}</a>` : ''}${c.licence?.url ? h` · <a href="${c.licence.url}" rel="external license">${c.licence.label}</a>` : ''}</p>`)}<h3>${t('rec.cite')}</h3>${cite}`, v.sources.length);
  const seen = (x: R | undefined) => (x && hasPage(store, x) ? x : undefined);
  const step = (word: string, x: { url: string; label: string } | undefined) => (x ? h`<li><span class="by">${word}</span> <a href="${x.url}">${x.label}</a></li>` : '');
  const ways = [step(t('compass.earlier'), seen(v.earlier)), step(t('compass.later'), seen(v.later)), ...(v.way ? [step(t('way.prev'), seen(v.way.prev)), step(t('way.next'), seen(v.way.next))] : [])].filter((x) => x !== '');
  if (ways.length) put('ways', t('compass.label'), h`<ul class="steps">${ways}</ul>`, ways.length);
  return {
    by, groups: v.groups.map((g) => ({ id: `g-${g.key.replace(/_/g, '-')}`, label: g.title, n: g.list.length, body: h`${rows(store, g.shown.map((x) => rowOf(store, x, { from: v.r.id, cert: g.cert, basis: g.basis })))}${g.rest ? h`<p><a href="${g.url}">${t('rec.seeAll', num(g.list.length))}</a></p>` : ''}` })),
    notices: h`${v.listed ? '' : h`<p class="m-derived" data-outside>${t('rec.outside')}</p>`}${v.home ? h`<aside class="m-notice"><h2>${t('rec.home', v.home.name)}</h2><p>${t('rec.home.text', v.home.name, country().name)}${v.home.url ? h` <a href="${v.home.url}" rel="external">${t('rec.home.link', v.home.name)}</a>.` : ''}</p></aside>` : ''}`,
    end: v.quiet ? h`<p class="m-derived">${v.quiet.verdict}</p><p>${v.quiet.wayOut.text} <a href="${v.quiet.wayOut.href}">${v.quiet.wayOut.label}</a></p>` : '',
  };
}
