// The view models: what a page has to say, as plain data. A template of a museum turns it into markup of its own. The
// text of an account and of a note arrives as finished HTML, because its citations are numbered while it is read; no
// other field holds markup.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { liveSubjects } from '../lib/shared.ts';
import { config, country, family, hosting, MUSEUMS } from '../../tools/lib/config.mjs';
import { ROOT } from '../../tools/lib/paths.ts';
import { chapterPrecision, type Chapter } from '../../tools/ingest/lib/chronology.ts';
import { IM_VERSIONS } from '../../tools/ingest/lib/im-version.ts';
import type { DateV, Src } from '../../tools/ingest/lib/types.ts';
import { feastTables, type FeastTable } from '../../tools/lib/feast-days.ts';
import { storedTexts, type Line } from '../../tools/lib/passages.ts';
import { officeWords } from '../lib/calendar.ts';
import { cardOf } from '../lib/cards.ts';
import { bounded, date, dayWords, hijriYears, isBound, span, year } from '../lib/dates.ts';
import { hasPage } from '../lib/floor.ts';
import { frameOf, hasViews, splitViews } from '../lib/frames.ts';
import { num, type Raw } from '../lib/html.ts';
import { capital, hasThumb, keptBy, kindLabel, latinTag, markOf, museumNumber, picturesOf, saysNothing, years, langName } from '../lib/labels.ts';
import { creditedText, licenceOf, mustCredit } from '../lib/licence.ts';
import { accountSection, leavesOf, locWords, Notes, opensWith, plain, splitFront, stripCites, writtenLine } from '../lib/prose.ts';
import { partAt } from '../lib/source-parts.ts';
import { volumeAndPage } from '../lib/scan.ts';
import { byImportance, byName, byTime, classOrder, STORY_CLASSES, type Area, type LibraryHit, type R, type Store } from '../lib/store.ts';
import { hasString, t } from '../lib/strings.ts';
import { partsOf } from '../lib/texts.ts';
import { citedName, fullName } from '../lib/titles.ts';
import { listWay, type ListWay } from '../lib/ways.ts';
import { origin } from '../lib/meta.ts';
import { frameView, quietNotice, type FrameView, type QuietNotice } from './frames.ts';

/** How many records a group of connections shows on the page of a record before it leads to a list of its own. */
export const GROUP_CAP = 12;
/** How many pictures the page of a record shows after the lead picture. */
export const GALLERY_CAP = 11;
/** How many rows a page of a list has. */
export const PER_PAGE = 100;

/** Words that may lead somewhere, and the number of the note that proves them. */
export type Part = { text: string; href?: string; note?: number; external?: true };
export type FactRow = { key: string; label: string; parts: Part[] };
export type DateRow = {
  key: 'born' | 'died' | 'from' | 'until' | 'dated'; label: string; text: string;
  /** The Hijri year or years beside a date from 622 CE on, by the tabular calendar: a computed value. */
  hijri?: string;
  /** The name of the calendar in which the source gives the day, when it is not the common one ("Julian calendar"). */
  calendar?: string;
  /** What the source says of the date in its own words: a regnal year, "traditional". */
  remark?: string;
  note?: number;
};
export type NameRow = { text: string; lang: string; langName: string; type?: string; typeName?: string; latin?: string; latinLang?: string; by?: string; note?: number };
export type SourceRow = { n: number; id: string; label: string; url?: string; loc?: string; note?: string; href?: string; read?: string };
export type Group = {
  key: string; title: string; list: R[];
  /** The records that the page itself shows; the rest stand in the list at `url`. */
  shown: R[]; rest: number; url: string;
  /** The doubt of the source about a connection, by the id of the other record: "possibly", "said to be". */
  cert: Map<string, string>;
  /** What a connection rests on, where the record says it: "as the tradition tells it", "by evidence", or both. By the id of the other record. */
  basis: Map<string, string>;
};
export type RecordView = {
  r: R;
  title: string;
  /** The title that tells this record apart from others of the same name, for the head and for a citation. */
  fullTitle: string; citeName: string;
  /** One line for a search engine. */
  description: string;
  kind: string; when: string;
  /** For an object: its museum and the number that the museum gave to it. */
  kept: string;
  chapter?: Chapter; area?: Area;
  /** The opening line; empty when the account opens with the same words. */
  desc: string;
  /** What ties a person or a thing from elsewhere to the country. */
  tie: string;
  /** The names of today, one for each script and language that a source gives. */
  forms: NameRow[];
  /** Every form of the name. */
  names: NameRow[];
  account?: Raw;
  /** Under an editorial frame, in the place of `account`: the agreed core and the labelled accounts, and the line that says who wrote them. A page shows all of it in this order. */
  frame?: FrameView & { written: Raw };
  /** The notice of a framed page. `wayOut` is the last line of the page. */
  quiet?: QuietNotice;
  dates: DateRow[]; facts: FactRow[];
  position?: { lat: number; lon: number; text: string; doubt?: string; note?: number };
  pictures: { lead?: string; more: string[] };
  /** The preview card of the record, when it has one. */
  card?: string;
  groups: Group[];
  /** For a road: its stops in order. */
  stops: { text: string; rec?: R; note?: number }[];
  near: { rec: R; km: number }[];
  /** For a place: how much the museum holds for its area in every chapter. */
  through: { chapter: Chapter; years: string; count: number }[];
  /** For the place of an administrative unit: what the museum says of it in every age, each line with the number of its source. Without words (`none`) the museum holds nothing for that age yet, and the page says so. */
  lines: { chapter: Chapter; years: string; text: string; none: boolean; note?: number }[];
  /** The places of the administrative tree that hold this record, the widest first. */
  within: R[];
  earlier?: R; later?: R;
  /** Before and after it in the list where it stands, when it has no neighbour in time. */
  way?: ListWay;
  /** The pages of open books that print the name. */
  books: { book: R; by: string; where: string; href: string; pages: number }[];
  ids: { label: string; text: string; href: string; lang?: string }[];
  /** The museum of the family that owns the record, when it is not this one. */
  home?: { name: string; url?: string; parent: boolean };
  /** The texts of an inscription (`x.text`), in the order of the stone, each with its credit and the licence of its edition. The credit stands beside the text. */
  texts: { role: string; title: string; lang: string; text: string; credit: string; licence?: { label: string; url?: string }; note?: number }[];
  /** Credit lines that a source asks for: the text of a description, the data of OpenStreetMap. */
  credits: { text: string; source?: { label: string; url: string }; licence?: { label: string; url?: string } }[];
  /** What the page says of itself in plain words: a romanised name, a moved point. */
  remarks: string[];
  /** The sentences that belong to someone: what a tradition tells or teaches, a finding, one side's view. */
  said: { /** The kind as a word that never changes (`told`, `taught`, `found`, `record`, `view`, `witness`), for the form of the sentence. */ key: string; kind: string; by?: R; text: string; note?: number }[];
  /** For a passage: its words from the text store, with the versions in the order of the museum. `lit` numbers the group of versions that count alike; without it a version is a parallel and is never lit with another. */
  reader?: { title: string; system: string; notes: readonly string[]; versions: { id: string; lang: string; dir: string; edition: string; translator?: string; licence: string; terms: string; url: string; lit?: number; note?: number; lines: readonly Line[] }[]; aligned: { why: string; note?: number }[] };
  /** For a feast: its days from the tables that were made beforehand, one block for each table. */
  feastDays: { title: string; calendar: string; rule: string; maker: FeastTable['maker']; tested: readonly string[]; limits: readonly string[]; note?: number; days: { on: string; until?: string; local?: string; by?: R; where?: string }[] }[];
  /** False: the page has no source from inside the tradition, so search engines are asked to leave it out until it has one. */
  listed: boolean;
  sources: SourceRow[];
  jsonLd: Record<string, unknown>;
};

/** The years of a chapter in words, with "c." where the chronology is a convention: "c. 1000–c. 350 BCE". */
export function chapterYears(c: Pick<Chapter, 'start' | 'end' | 'shown_start' | 'deep'>): string {
  const at = (y: number): DateV => ({ y, p: chapterPrecision(y) });
  // Deep time is counted in years before today, and a first chapter may have no first year that means anything.
  const ago = (y: number) => t('date.about', t('date.ago', num(Math.round((2000 - y) / 1000) * 1000)));
  if (c.deep && c.end !== null) return c.shown_start ? t('chapter.upTo', ago(c.end)) : t('date.to', ago(c.start), ago(c.end));
  if (c.end === null) return t('chapter.toPresent', year(c.start));
  return span(at(c.start), at(c.end));
}

/** The Hijri year or years of a date, or nothing: only from 622 CE on, and never for a century, a decade or a millennium, which have none of their own. */
export function hijriOf(d: DateV): string | undefined {
  // A museum asks for the Hijri year in its museum.json ("hijri": true). Ours do not: beside a feast of another faith it would say nothing.
  if (config().hijri !== true) return undefined;
  if (d.y < 622 || ['century', 'millennium', 'decade', 'ka'].includes(d.p ?? '')) return undefined;
  return hijriYears(d.y, d.p === 'day' || d.p === 'month' ? d.m : undefined, d.p === 'day' ? d.d : undefined) ?? undefined;
}

/** The sources that a page has numbered so far, as rows of its list of sources. */
export function sourceRows(store: Store, notes: Notes): SourceRow[] {
  return notes.list.map((s: Src, i) => {
    const rec = store.byId.get(s.id);
    const version = s.at ? IM_VERSIONS[s.at] : undefined;
    return {
      n: i + 1, id: s.id, label: rec?.label ?? s.id.replace(/^source\//, ''),
      ...(rec && hasPage(store, rec) ? { url: rec.url } : {}),
      ...(s.loc ? { loc: volumeAndPage(s.loc) ? locWords(s.loc) : s.loc } : {}),
      ...(s.note ? { note: s.note } : {}), ...(s.url ? { href: s.url } : {}),
      ...(s.at ? { read: version ? t('src.version', dayWords(version)) : t('src.read', dayWords(s.at)) } : {}),
    };
  });
}

/** Links whose name says already what stands at the other end. */
const ALONE = new Set(['born_in', 'died_in', 'buried_in', 'lived_in', 'worked_in', 'travelled_to', 'educated_at', 'occurred_at', 'near', 'found_at', 'made_in', 'minted_at', 'signed_at', 'ruler_of', 'member_of']);
/**
 * The place of each group in an order. An entry of the order is the key of one group ("o-born_in", "i-places"), the word
 * "units" for the units of government inside a unit, or the id of a class for every group that holds its records. The
 * key of a group counts before its class. A group that no entry names stands at the end, and groups of one entry
 * keep the order in which the record states them.
 */
function placeIn(order: readonly string[], key: string, cls: string): number {
  const at = [key, ...(key.startsWith('i-unit-') ? ['units'] : []), cls].map((x) => order.indexOf(x)).find((i) => i >= 0);
  return at ?? order.length;
}
/** The order of a museum that states none: the units of government, the places in them, then the classes in the order of schema/classes.json. */
const defaultOrder = (): string[] => ['units', 'i-places', ...classOrder()];
/** Classes that gather many kinds of record: their groups are named by what the records are. */
const GATHERS = new Set(['place', 'holder', 'state', 'topic', 'area']);

const FAITH = new Set(['tradition', 'passage', 'feast', 'practice']);
/** True when a page of a tradition, a passage, a feast or a practice rests on at least one source from inside a tradition (`x.inside` of the source record). Every other page: true. */
export const fromInside = (store: Pick<Store, 'byId'>, r: Pick<R, 'cls' | 'src'>): boolean =>
  !FAITH.has(r.cls) || r.src.some((s) => { const inside = store.byId.get(s.id)?.x?.inside; return Array.isArray(inside) && inside.length > 0; });

/** The number of a source that the record itself may not name: the edition of a version, the rule of a table. */
const noteFor = (store: Store, r: R, notes: Notes, id: string): number | undefined => { const own = r.src.find((s) => s.id === id); return own ? notes.add(own) : store.byId.has(id) ? notes.add({ id }) : undefined; };

function readerOf(store: Store, r: R, notes: Notes): RecordView['reader'] {
  if (r.cls !== 'passage') return undefined;
  const s = storedTexts().find((x) => x.text.passage === r.id);
  if (!s) return undefined;
  const versions = s.text.versions.map((id) => {
    const v = s.versions.find((x) => x.id === id)!;
    const lit = s.text.aligned.findIndex((a) => a.versions.includes(id));
    const note = noteFor(store, r, notes, v.source);
    return { id, lang: v.lang, dir: v.dir, edition: v.edition, ...(v.translator ? { translator: v.translator } : {}), licence: store.schema.licences[v.lic]?.label ?? v.lic, terms: v.terms, url: v.url, ...(lit >= 0 ? { lit } : {}), ...(note ? { note } : {}), lines: v.lines };
  });
  return { title: s.text.title, system: s.text.system, notes: s.text.notes ?? [], versions, aligned: s.text.aligned.map((a) => { const note = noteFor(store, r, notes, a.source); return { why: a.why, ...(note ? { note } : {}) }; }) };
}

function feastDaysOf(store: Store, r: R, notes: Notes): RecordView['feastDays'] {
  if (r.cls !== 'feast') return [];
  return feastTables().flatMap((table) => {
    const days = table.days.filter((d) => d.feast === r.id).sort((a, b) => (a.on < b.on ? -1 : a.on > b.on ? 1 : 0));
    if (!days.length) return [];
    const note = noteFor(store, r, notes, table.source);
    return [{ title: table.title, calendar: store.schema.calendars[table.calendar] ?? table.calendar, rule: table.rule, maker: table.maker, tested: table.tested, limits: table.limits, ...(note ? { note } : {}),
      days: days.map((d) => { const by = d.for ? store.byId.get(d.for) : undefined; return { on: d.on, ...(d.until ? { until: d.until } : {}), ...(d.local ? { local: d.local } : {}), ...(by ? { by } : {}), ...(d.where ? { where: d.where } : {}) }; }) }];
  });
}

export type GroupOpts = {
  /** How many records a group shows on the page itself. */
  cap?: number;
  /** The order of the groups: keys of groups, "units", and ids of classes. Without it, the order of the classes in schema/classes.json. */
  order?: readonly string[];
};
/** The related records of a record, in groups: its own edges and the edges that point to it, in the order that the museum gives. */
export function connections(store: Store, r: R, o: GroupOpts = {}): Group[] {
  const cap = o.cap ?? GROUP_CAP;
  const groups = new Map<string, Omit<Group, 'shown' | 'rest' | 'url'> & { all?: true }>();
  const add = (key: string, title: string, id: string, cert?: unknown, basis?: unknown, all?: true) => {
    const x = store.byId.get(id);
    if (!x || x.cls === 'media' || x.cls === 'period' || x.cls === 'area') return;
    // "Spouse" reads the same in both directions, and "Written by" is the other side of "author of": one list.
    let g = groups.get(key) ?? [...groups.values()].find((o) => o.title === title);
    if (!g) { g = { key, title, list: [], cert: new Map(), basis: new Map(), ...(all ? { all } : {}) }; groups.set(key, g); }
    // Two statements of one connection: the one without a doubt counts.
    if (!g.list.includes(x)) { g.list.push(x); if (typeof cert === 'string') g.cert.set(id, cert); }
    else if (typeof cert !== 'string') g.cert.delete(id);
    // What is told and what is evidence are two statements with two sources: both are said.
    if (basis === 'told' || basis === 'evidence') g.basis.set(id, [...new Set([...(g.basis.get(id)?.split('; ') ?? []), t(`rec.basis.${basis}`)])].join('; '));
  };
  const levels = new Map(store.admin.levels.map((l) => [l.kind, l.rank]));
  const own = levels.get(r.kind);
  for (const e of r.rel ?? []) {
    const p = store.schema.predicates[e[0]];
    if (p) add(`o-${e[0]}`, p.out, e[1], e[2]?.cert, e[2]?.basis);
  }
  for (const e of r.inb) {
    const p = store.schema.predicates[e[0]];
    const x = store.byId.get(e[1]);
    if (!p || !x) continue;
    // An edge that reads the same in both directions is one list.
    if (p.sym) { add(`o-${e[0]}`, p.out, e[1]); continue; }
    // A unit of government lists the units and the places in it, each kind of unit in full under its own name.
    if (r.cls === 'place' && x.cls === 'place' && own !== undefined && (e[0] === 'located_in' || e[0] === 'part_of')) {
      const unit = levels.has(x.kind);
      add(unit ? `i-unit-${x.kind}` : 'i-places', t('rec.group.inside', capital(unit ? kindLabel(store, x, true) : store.schema.classes.place!.plural)), e[1], undefined, undefined, unit || undefined);
      continue;
    }
    const plural = store.schema.classes[x.cls]?.plural ?? x.cls;
    const many = GATHERS.has(r.cls);
    const title = !many ? p.in : r.cls === 'place' && e[0] === 'located_in' ? t('rec.group.here', capital(plural)) : ALONE.has(e[0]) ? p.in : `${p.in}: ${plural}`;
    add(`i-${e[0]}${many ? `-${x.cls}` : ''}`, title, e[1], e[2]?.cert, e[2]?.basis);
  }
  const order = o.order ?? defaultOrder();
  const at = new Map([...groups.values()].map((g) => [g.key, placeIn(order, g.key, g.list[0]!.cls)]));
  // Among the units the widest level stands first.
  const level = (g: { key: string }) => (g.key.startsWith('i-unit-') ? levels.get(g.key.slice(7)) ?? 0 : 0);
  return [...groups.values()].sort((a, b) => at.get(a.key)! - at.get(b.key)! || level(b) - level(a)).map(({ all, ...g }) => {
    g.list.sort(all ? byName : byImportance);
    // The units of a unit are what a visitor of its page looks for: the page shows them up to the length of a list page.
    const shown = g.list.slice(0, all ? PER_PAGE : cap);
    return { ...g, shown, rest: g.list.length - shown.length, url: `${r.url}${g.key.replace(/_/g, '-')}/` };
  });
}

function dateRows(store: Store, r: R, noteOf: (s?: number) => number | undefined): DateRow[] {
  if (r.cls === 'period') return [];
  const row = (key: DateRow['key'], d: DateV): DateRow => {
    const hijri = hijriOf(d);
    const note = noteOf(d.s ?? 0);
    return {
      key, label: t(`rec.${key}`), text: bounded(date(d), d.note), ...(hijri ? { hijri } : {}),
      ...(d.cal && d.cal !== 'gregorian' && d.p === 'day' ? { calendar: hasString(`date.calendar.${d.cal}`) ? t(`date.calendar.${d.cal}`) : d.cal } : {}), ...(d.note && !isBound(d) ? { remark: d.note } : {}), ...(note ? { note } : {}),
    };
  };
  const { start, end } = r;
  // What the sources write in their own calendars stands behind the years of the common era, word for word.
  const calendars = store.schema.calendars;
  const kept = (r.dated ?? []).map((d): DateRow => {
    const key = d.k === 'on' ? 'dated' : r.cls === 'person' ? (d.k === 'start' ? 'born' : 'died') : d.k === 'start' ? 'from' : 'until';
    const note = noteOf(d.s ?? 0);
    return { key, label: t(`rec.${key}`), text: d.t, calendar: calendars[d.cal] ?? d.cal, ...(note ? { note } : {}) };
  });
  const years = (): DateRow[] => {
    if (r.cls === 'person') return [...(start ? [row('born', start)] : []), ...(end ? [row('died', end)] : [])];
    if (start && end) return start.y === end.y && date(start) === date(end) ? [row('dated', start)] : [row('from', start), row('until', end)];
    if (start) return [row('dated', start)];
    return end ? [row(isBound(end) ? 'dated' : 'until', end)] : [];
  };
  return [...years(), ...kept];
}

/** The years of a fact: "1849/1854" is a range, "1400/" has no end and "/1517" no beginning. Another form comes back as it is. */
function atWords(at: string): string {
  const [, from, to] = /^(-?\d+)?\/(-?\d+)?$/.exec(at) ?? [];
  if (from && to) return t('date.range', from, to);
  return from ? t('date.from', from) : to ? t('date.until', to) : at;
}

/** The name of a fact: the string `rec.fact.<key>` of the museum, else the word of the record itself. */
const factLabel = (key: string): string => (hasString(`rec.fact.${key}`) ? t(`rec.fact.${key}`) : capital(key));

function factRows(store: Store, r: R, noteOf: (s?: number) => number | undefined): FactRow[] {
  const rows: FactRow[] = [];
  const noted = (p: Part, s?: number): Part => { const note = noteOf(s); return note ? { ...p, note } : p; };
  const byKey = new Map<string, Part[]>();
  for (const f of r.facts ?? []) {
    if (f.k === 'website' || f.k === 'note') continue;
    const at = f.at ? ` (${atWords(f.at)})` : '';
    const p = noted({ text: `${typeof f.v === 'number' ? num(f.v) : f.v}${f.u ? ` ${f.u}` : ''}${at}` }, f.s ?? 0);
    const l = byKey.get(f.k);
    if (l) l.push(p); else byKey.set(f.k, [p]);
  }
  for (const [key, parts] of byKey) rows.push({ key, label: factLabel(key), parts });
  // A place whose page waits for a second reader: its name, and no link.
  const away = new Map<string, Part[]>();
  for (const [verb, id] of r.away ?? []) { const x = store.unread.get(id); if (x) away.set(verb, [...(away.get(verb) ?? []), { text: x.label }]); }
  for (const [verb, parts] of away) rows.push({ key: verb, label: store.schema.predicates[verb]?.out ?? verb, parts });
  // The offices that the record gives with a date, each with the source of the statement.
  const offices = (r.rel ?? []).filter((e) => e[0] === 'held_office' && store.byId.has(e[1]) && officeWords(e[2]));
  if (offices.length) {
    rows.push({ key: 'offices', label: t('rec.offices'), parts: offices.map((e) => {
      const x = store.byId.get(e[1])!;
      return noted({ text: `${x.label}, ${officeWords(e[2])}`, ...(hasPage(store, x) ? { href: x.url } : {}) }, typeof e[2]?.s === 'number' ? e[2].s : undefined);
    }) });
  }
  for (const f of r.facts ?? []) {
    if (f.k === 'note') rows.push({ key: 'note', label: t('rec.note'), parts: [noted({ text: String(f.v) }, f.s)] });
    if (f.k === 'website' && /^https?:\/\//.test(String(f.v))) {
      rows.push({ key: 'website', label: t('rec.website'), parts: [noted({ text: String(f.v).replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''), href: String(f.v), external: true }, f.s)] });
    }
  }
  if (r.cls === 'source' && (r.kind === 'dataset' || r.kind === 'museum-collection')) {
    const lic = licenceOf(store, r);
    if (lic) rows.push({ key: 'licence', label: t('rec.licence'), parts: [{ text: lic.label, ...(lic.url ? { href: lic.url, external: true as const } : {}) }] });
  }
  return rows;
}

function nameRows(r: R, noteOf: (s?: number) => number | undefined): NameRow[] {
  return (r.names ?? []).map((n) => {
    const { lang } = markOf(n.t, n.lang);
    const key = `rec.name.${n.type}`;
    const note = noteOf(n.s);
    return {
      text: n.t, lang, langName: langName(n.lang), ...(n.type ? { type: n.type } : {}),
      ...(n.type && n.type !== 'native' && hasString(key) ? { typeName: t(key) } : {}),
      ...(n.tr ? { latin: n.tr, latinLang: latinTag(n.lang) } : {}), ...(n.by ? { by: n.by } : {}), ...(note ? { note } : {}),
    };
  });
}

/** One name of today for each language that is not written in Latin letters: the forms under the title of a page. */
function plateOf(rows: NameRow[]): NameRow[] {
  const out = new Map<string, NameRow>();
  for (const n of rows) {
    if (['variant', 'old', 'romanised'].includes(n.type ?? '') || !markOf(n.text).script || out.has(n.lang)) continue;
    out.set(n.lang, n);
  }
  return [...out.values()];
}

/** The degrees of a position without their sign: "31.2000". */
const degrees = (x: number): string => Math.abs(x).toFixed(4).replace('.', t('number.decimal'));

const RAD = Math.PI / 180;
/** The distance between two points in kilometres, along the surface. */
export function distance(a: readonly [number, number], b: readonly [number, number]): number {
  const s = Math.sin((b[0] - a[0]) * RAD / 2) ** 2 + Math.cos(a[0] * RAD) * Math.cos(b[0] * RAD) * Math.sin((b[1] - a[1]) * RAD / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(s)));
}
/** True for a point that says where a thing is, and not where the middle of a unit lies or where a source was in doubt. */
const exactPoint = (r: R): boolean => Boolean(r.geo) && r.geop !== 'centroid' && !r.flags?.includes('doubtful-position') && !r.flags?.includes('rough-position');

const grids = new WeakMap<Store, Map<string, R[]>>();
const cell = (la: number, lo: number) => `${Math.floor(la * 2)}|${Math.floor(lo * 2)}`;
/** The places and monuments nearest to a record, within `km` kilometres, the nearest first. */
export function nearOf(store: Store, r: R, o: { km: number; most: number }): { rec: R; km: number }[] {
  if (!r.geo || !exactPoint(r)) return [];
  let grid = grids.get(store);
  if (!grid) {
    grid = new Map();
    for (const cls of ['place', 'monument']) for (const x of store.byClass.get(cls) ?? []) {
      if (!exactPoint(x) || !hasPage(store, x)) continue;
      const k = cell(...x.geo!);
      const l = grid.get(k);
      if (l) l.push(x); else grid.set(k, [x]);
    }
    grids.set(store, grid);
  }
  const [la, lo] = r.geo;
  const dLa = Math.ceil(o.km / 111 * 2);
  const dLo = Math.ceil(o.km / (111 * Math.max(0.1, Math.cos(la * RAD))) * 2);
  const out: { rec: R; km: number }[] = [];
  for (let i = -dLa; i <= dLa; i++) for (let j = -dLo; j <= dLo; j++) {
    for (const x of grid.get(cell(la + i / 2, lo + j / 2)) ?? []) {
      if (x === r || r.within?.includes(x.id)) continue;
      const km = distance(r.geo, x.geo!);
      if (km <= o.km) out.push({ rec: x, km });
    }
  }
  return out.sort((a, b) => a.km - b.km || (a.rec.id < b.rec.id ? -1 : 1)).slice(0, o.most);
}

/** Where a page of a book opens: page N of a scan of the Internet Archive is the leaf n<N-1> of its reader; any other book opens at its own page. */
function placeOfHit(book: R, hit: LibraryHit): string | undefined {
  const vols = (Array.isArray(book.x?.vols) ? book.x.vols : []) as { v?: string; ia?: string }[];
  const vol = hit.v === undefined ? vols[0] : vols.find((x) => String(x.v) === String(hit.v));
  return vol?.ia && hit.p ? `https://archive.org/details/${vol.ia}/page/n${hit.p - 1}` : book.page;
}
function booksOf(store: Store, r: R): RecordView['books'] {
  return (store.library.get(r.id) ?? []).flatMap((hit) => {
    // A part of a scan can be a work of its own: a modern translation bound with an old text.
    const part = hit.p ? partAt(hit.s, hit.v, hit.p) : undefined;
    const book = store.byId.get(part?.id ?? hit.s);
    const href = part?.url ?? (book && placeOfHit(store.byId.get(hit.s) ?? book, hit));
    if (!book || !href) return [];
    const fact = (k: string) => book.facts?.find((f) => f.k === k)?.v;
    const author = fact('author');
    // The years of the author's life and the word "author" are for a catalogue: a reader wants the name and the year of the book.
    const name = typeof author === 'string' ? author.split(';')[0]!.replace(/,?\s*(?:b\.|d\.|ca\.)?\s*\d{0,4}\??\s*-\s*(?:ca\.)?\s*\d{0,4}\??(?=,|$)/g, '').replace(/,\s*(?:author|editor|ed|translator|tr)\.?$/i, '').replace(/[\s,]+$/, '').trim() : '';
    const where = part ? capital(part.loc) : hit.p
      ? (Number(fact('volumes') ?? 1) > 1 && hit.v !== undefined ? t('rec.library.volPage', String(hit.v), String(hit.p)) : t('rec.library.page', String(hit.p)))
      : t('rec.library.open');
    return [{ book, by: [name, String(fact('year') ?? '')].filter(Boolean).join(' · '), where, href, pages: hit.n }];
  });
}

function identifiers(r: R): RecordView['ids'] {
  const e = r.ext ?? {};
  const wiki = (s: string) => encodeURIComponent(s.replace(/ /g, '_'));
  const rows: RecordView['ids'] = [];
  const add = (label: string, text: string | undefined, href: (v: string) => string, lang?: string) => { if (text) rows.push({ label, text, href: href(text), ...(lang ? { lang } : {}) }); };
  add(t('rec.id.wikidata'), e.wikidata, (v) => `https://www.wikidata.org/wiki/${v}`);
  // "enwiki", "arwiki", "trwiki": the language stands in the key.
  for (const key of Object.keys(e).filter((k) => /^[a-z]{2,3}wiki$/.test(k)).sort((a, b) => Number(b === 'enwiki') - Number(a === 'enwiki') || (a < b ? -1 : 1))) {
    const lang = key.slice(0, -4);
    add(t('rec.id.wikipedia', langName(lang)), e[key], (v) => `https://${lang}.wikipedia.org/wiki/${wiki(v)}`, lang);
  }
  add(t('rec.id.pleiades'), e.pleiades, (v) => `https://pleiades.stoa.org/places/${v}`);
  add(t('rec.id.geonames'), e.geonames, (v) => `https://www.geonames.org/${v}`);
  add(t('rec.id.viaf'), e.viaf, (v) => `https://viaf.org/viaf/${v}`);
  add(t('rec.id.whs'), e.whs, (v) => `https://whc.unesco.org/en/list/${v}`);
  if (r.own !== 'im') add(t('rec.also'), e.im, (v) => `${family().parent.url}en/${v}/`);
  return rows;
}

/**
 * The museum that owns a record that is not this museum's: islam.museum (`im`) or a sister (`own: "<slug>"`). The page of a sister has an address here only when
 * registry/subjects.json says of the subject itself that it is public (docs/engineering/06-registry.md, rule 7), and when the sister is.
 */
export function homeOf(r: Pick<R, 'id' | 'own' | 'ext'> & Partial<Pick<R, 'prov'>>, live: ReadonlySet<string> = liveSubjects(), relatives: readonly { slug: string; name: string; url: string }[] = family().sisters): RecordView['home'] {
  if (!r.own || r.own === country().slug) return undefined;
  const { parent } = family();
  // A record that this museum wrote itself has no page there yet, until the registry says so.
  if (r.own === 'im') return { name: parent.name, ...(r.ext?.im || !r.prov?.by?.startsWith('ingest/selected-') || live.has(r.id) ? { url: `${parent.url}en/${r.ext?.im ?? r.id}/` } : {}), parent: true };
  const sister = relatives.find((s) => s.slug === r.own);
  const own = `family.${r.own}`;
  const name = hasString(own) ? t(own) : sister?.name ?? MUSEUMS[r.own]?.name;
  if (!name) throw new Error(`${r.id}: own is "${r.own}", which is no museum of registry/countries.json`);
  return { name: t('rec.home.museum', name), ...(sister && live.has(r.id) ? { url: `${sister.url}${r.id}/` } : {}), parent: false };
}

const LD_TYPE: Record<string, string> = {
  person: 'Person', place: 'Place', monument: 'LandmarksOrHistoricalBuildings', object: 'VisualArtwork', event: 'Event', work: 'CreativeWork',
  group: 'Organization', holder: 'Museum', route: 'Place', source: 'CreativeWork', story: 'Article', area: 'Place',
};
function jsonLdOf(store: Store, r: R, desc: string, card: string | undefined, within: R[]): Record<string, unknown> {
  const at = origin();
  const o: Record<string, unknown> = { '@context': 'https://schema.org', '@type': LD_TYPE[r.cls] ?? 'Thing', name: r.label, url: `${at}${r.url}` };
  // For search engines, so there is no place for a credit, and none for a doubt: words that need the one and a point that needs the other stay on the page.
  if (desc && !mustCredit(store, r)) o.description = desc;
  if (card) o.image = `${at}${card}`;
  if (r.names?.length) o.alternateName = r.names.map((n) => n.t);
  const home = homeOf(r)?.url;
  const same = [...(r.ext?.wikidata ? [`https://www.wikidata.org/wiki/${r.ext.wikidata}`] : []), ...(home ? [home] : [])];
  if (same.length) o.sameAs = same;
  const holder = within.at(-1);
  if (holder) o.containedInPlace = { '@type': 'Place', name: holder.label, url: `${at}${holder.url}` };
  if (r.geo && exactPoint(r) && (r.cls === 'place' || r.cls === 'monument')) o.geo = { '@type': 'GeoCoordinates', latitude: r.geo[0], longitude: r.geo[1] };
  return o;
}

export type RecordOpts = {
  /** The address of the A–Z list of each class (`classIndex` of the museum). */
  classIndex?: Readonly<Record<string, string>>;
  /** Shows what is near a record with a sure position: within so many kilometres, so many at most. */
  near?: { km: number; most: number };
  groupCap?: number; galleryCap?: number;
  /** The order of the groups of connections (`order` of `connections`), and of the classes in a chapter or an area. */
  groupOrder?: readonly string[];
};

/** Everything that the page of one record has to say. It hands the prose of the account to the text search of the build. */
export function recordView(store: Store, r: R, o: RecordOpts = {}): RecordView {
  const notes = new Notes();
  const noteOf = (s?: number): number | undefined => (s !== undefined && r.src[s] ? notes.add(r.src[s]!) : undefined);
  const kind = capital(kindLabel(store, r));
  // The account comes first, so its sources have the first numbers.
  const take = (html: string) => { store.texts.push({ url: r.url, title: r.label, kind, parts: partsOf(html, 'h-account') }); };
  const rel = `content/en/${r.cls}/${r.slug}.md`;
  const file = join(ROOT, rel);
  const cites = file.replace(/\.md$/, '.cites.json');
  const summary = typeof r.x?.summary === 'string' ? r.x.summary : '';
  let account: Raw | undefined;
  let frame: RecordView['frame'];
  const text = r.cls !== 'story' && existsSync(file) ? readFileSync(file, 'utf8') : undefined;
  if (r.cls !== 'story' && frameOf(r.id)) {
    if (text === undefined) throw new Error(`${r.id} stands under a frame and has no text ${rel}`);
    const { front, body } = splitFront(text, rel);
    const v = frameView(r.id, splitViews(body, rel), notes, leavesOf(existsSync(cites) ? readFileSync(cites, 'utf8') : null))!;
    frame = { ...v, written: writtenLine(front) };
    // A museum chooses the anchors of the accounts itself: the search leads to the top of the page, and names the label.
    store.texts.push({ url: r.url, title: r.label, kind, parts: [...partsOf(v.core.text.s), ...v.accounts.list.map((a) => ({ id: '', heading: a.label, html: a.text.s })), ...(v.after ? partsOf(v.after.s) : [])] });
  } else if (text !== undefined && hasViews(text)) throw new Error(`${rel}: labelled accounts (":: view") need a frame of the record in schema/perspectives.json`);
  else if (text !== undefined) account = accountSection(text, rel, notes, existsSync(cites) ? readFileSync(cites, 'utf8') : null, take);
  else if (summary && summary !== r.desc) { account = plain(summary, notes); take(account.s); }

  const voices = (r.said ?? []).map((x) => { const by = x.by ? store.byId.get(x.by) : undefined; const note = noteOf(x.s); return { key: x.k, kind: t(`said.${x.k}`), ...(by ? { by } : {}), text: x.t, ...(note ? { note } : {}) }; });
  const reader = readerOf(store, r, notes);
  const feastDays = feastDaysOf(store, r, notes);
  const names = nameRows(r, noteOf);
  const dates = dateRows(store, r, noteOf);
  const facts = factRows(store, r, noteOf);
  const stops = (r.stops ?? []).map((s) => {
    const rec = s.id ? store.byId.get(s.id) : undefined;
    const note = noteOf(s.s);
    return { text: rec?.label ?? s.t ?? '', ...(rec ? { rec } : {}), ...(note ? { note } : {}) };
  });
  const desc = r.desc ? stripCites(r.desc) : '';
  const repeated = desc !== '' && account !== undefined && opensWith(account.s, desc);
  const area = r.area ? store.areas.find((a) => a.id === r.area) : undefined;
  const chapter = r.chapter ? store.chapters.find((c) => c.id === r.chapter) : undefined;
  const within = (r.within ?? []).map((id) => store.byId.get(id)).filter((x): x is R => Boolean(x));
  const pictures = picturesOf(store, r);
  const card = cardOf(store, r);

  // The lines of the ages (ingest/unit-lines.json), in the order of the chapters.
  const said = (r.x?.chapter_lines ?? {}) as Record<string, string>;
  const nothing = (r.x?.chapter_none ?? []) as string[];
  const lineFrom = (r.x?.s as { chapter_lines?: number | number[] | Record<string, number | number[]> } | undefined)?.chapter_lines ?? 0;
  const lines = r.cls !== 'place' ? [] : store.chapters.flatMap((c) => {
    const text = said[c.id]?.trim() ?? '';
    if (!text && !nothing.includes(c.id)) return [];
    const from = [typeof lineFrom === 'object' && !Array.isArray(lineFrom) ? lineFrom[c.id] : lineFrom].flat()[0];
    const note = text ? noteOf(from) : undefined;
    return [{ chapter: c, years: chapterYears(c), text: text || t('rec.lines.none'), none: !text, ...(note ? { note } : {}) }];
  });

  let position: RecordView['position'];
  if (r.geo) {
    const [lat, lon] = r.geo;
    const doubt = r.flags?.includes('doubtful-position') ? t('rec.geo.doubt') : r.flags?.includes('rough-position') ? t('rec.geo.rough') : r.geop === 'centroid' ? t('rec.geo.centroid') : '';
    // The number of the source of the position: `x.s.geo`, or `x.gs` of the older records.
    const from = (r.x?.s as { geo?: unknown } | undefined)?.geo ?? r.x?.gs;
    const note = noteOf(typeof from === 'number' ? from : undefined);
    position = { lat, lon, text: t('geo.position', t(lat >= 0 ? 'geo.north' : 'geo.south', degrees(lat)), t(lon >= 0 ? 'geo.east' : 'geo.west', degrees(lon))), ...(doubt ? { doubt } : {}), ...(note ? { note } : {}) };
  }
  const texts = ((Array.isArray(r.x?.text) ? r.x.text : []) as { role?: string; lang?: string; t?: string; by?: string; s?: number }[]).flatMap((x): RecordView['texts'] => {
    if (!x.t) return [];
    const from = r.src[x.s ?? 0] && store.byId.get(r.src[x.s ?? 0]!.id);
    const licence = from && licenceOf(store, from);
    const note = noteOf(x.s ?? 0);
    const role = x.role && hasString(`rec.text.${x.role}`) ? x.role : 'edition';
    return [{ role, title: t(`rec.text.${role}`), lang: x.lang ?? 'und', text: x.t, credit: [x.by, from?.label].filter(Boolean).join(', '), ...(licence ? { licence } : {}), ...(note ? { note } : {}) }];
  });
  // A description that is the text of a source (`x.ds` is its index) is credited under the licence of the source.
  const credits: RecordView['credits'] = [];
  const at = typeof r.x?.ds === 'number' ? r.src[r.x.ds] : undefined;
  const textOf = at && desc && !repeated ? store.byId.get(at.id) : undefined;
  const lic = textOf && licenceOf(store, textOf);
  if (textOf && lic) credits.push({ text: t('rec.desc.by', textOf.label, lic.label), source: { label: textOf.label, url: textOf.url }, licence: lic });
  if (r.src.some((x) => x.id === 'source/openstreetmap')) credits.push({ text: t('rec.osm.credit') });

  const earlier = r.nb?.e ? store.byId.get(r.nb.e) : undefined;
  const later = r.nb?.l ? store.byId.get(r.nb.l) : undefined;
  const index = o.classIndex?.[r.cls];
  const when = years(r);
  const kept = r.cls === 'object' ? keptBy(store, r) : '';
  const fullTitle = fullName(store, r);
  // A search engine shows this line under the title. An object says where it was found and who keeps it.
  const foundId = r.cls === 'object' ? [...(r.rel ?? []), ...(r.away ?? [])].find((e) => e[0] === 'found_at')?.[1] : undefined;
  const found = foundId ? (store.byId.get(foundId) ?? store.unread.get(foundId))?.label : undefined;
  const plainLine = `${[kind, found ? t('rec.foundAt', found) : '', when].filter(Boolean).join(', ')}.`;
  const description = `${desc ? `${desc}${/[.!?…]$/.test(desc) ? '' : '.'}` : plainLine}${kept ? ` ${kept}.` : fullTitle !== r.label ? ` ${fullTitle}.` : ''}`;
  // Every source of the record is listed, used by a number or not.
  for (const s of r.src) notes.add(s);
  const home = homeOf(r);
  const quiet = quietNotice(store, r.id);
  return {
    r, title: r.label, fullTitle, citeName: citedName(store, r), description, kind, when, kept,
    ...(chapter ? { chapter } : {}), ...(area ? { area } : {}), desc: repeated ? '' : desc, tie: r.tie ?? '',
    forms: plateOf(names), names, ...(account ? { account } : {}), ...(frame ? { frame } : {}), ...(quiet ? { quiet } : {}), dates, facts, ...(position ? { position } : {}),
    pictures: { ...(pictures[0] ? { lead: pictures[0] } : {}), more: pictures.slice(1, 1 + (o.galleryCap ?? GALLERY_CAP)) }, ...(card ? { card } : {}),
    groups: connections(store, r, { ...(o.groupCap === undefined ? {} : { cap: o.groupCap }), ...(o.groupOrder ? { order: o.groupOrder } : {}) }), stops, near: o.near ? nearOf(store, r, o.near) : [],
    through: r.cls === 'place' && area ? store.chapters.map((c) => ({ chapter: c, years: chapterYears(c), count: store.inCrossing.get(`${area.id}|${c.id}`)?.length ?? 0 })) : [],
    lines, texts, within, ...(earlier ? { earlier } : {}), ...(later ? { later } : {}), ...(!earlier && !later && index ? { way: listWay(store, r, index) } : {}),
    books: booksOf(store, r), ids: identifiers(r), ...(home ? { home } : {}), credits,
    remarks: [...(r.flags?.includes('romanised') ? [t('rec.flag.romanised')] : []), ...(r.flags?.includes('snapped') ? [t('rec.flag.snapped')] : [])],
    said: voices, ...(reader ? { reader } : {}), feastDays, listed: fromInside(store, r), sources: sourceRows(store, notes), jsonLd: jsonLdOf(store, r, desc, card, within),
  };
}

// ---- Lists ------------------------------------------------------------------------------------------------------

export type Row = {
  r: R; label: string;
  /** The address of the record; absent for a record below the floor, which has no page. */
  url?: string;
  names: { text: string; lang: string }[];
  /** The kind, where a kind says more than the class. */
  kind: string; when: string;
  /** What tells records of one name apart: the unit that holds a place, the museum and the number of an object. */
  where: string;
  /** The doubt of the source about the connection that put the record into this list. */
  doubt: string; desc: string;
  /** True when `thumb()` gives a picture for this record. */
  thumb: boolean;
};
export type RowOpts = { from?: string; cert?: Map<string, string>; basis?: Map<string, string>; lines?: Record<string, string> };

/** One record as a row of a list. `from` is the record on whose page the list stands: its own name is not repeated in every row. */
export function rowOf(store: Store, r: R, o: RowOpts = {}): Row {
  const kind = kindLabel(store, r);
  const holder = r.cls === 'place' ? r.within?.at(-1) : undefined;
  const where = holder && holder !== o.from ? store.byId.get(holder)?.label ?? ''
    : r.cls === 'object' ? (o.from?.startsWith('holder/') ? museumNumber(r) ?? '' : keptBy(store, r)) : '';
  const doubt = o.cert?.get(r.id);
  return {
    r, label: r.label, ...(hasPage(store, r) ? { url: r.url } : {}), names: plateOf(nameRows(r, () => undefined)).map((n) => ({ text: n.text, lang: n.lang })),
    kind: r.kind === r.cls ? '' : kind, when: years(r), where, doubt: [doubt ? t('rec.cert', doubt) : '', o.basis?.get(r.id) ?? ''].filter(Boolean).join(' · '),
    desc: o.lines?.[r.id] ?? (r.desc && !creditedText(store, r) && !saysNothing(kind, r.desc) ? stripCites(r.desc) : ''), thumb: hasThumb(store, r),
  };
}

export type ListPage = { url: string; n: number; pages: number; total: number; rows: Row[]; prev?: string; next?: string; /** The numbered links of the list; `null` stands for the numbers that are left out. */ numbers: ({ n: number; url: string } | null)[] };

const pageUrl = (base: string, n: number): string => (n === 1 ? base : `${base}${n}/`);

/** A list of records cut into pages, in the order in which it is given. An empty list has one page. */
export function listView(store: Store, o: RowOpts & { base: string; items: readonly R[]; perPage?: number }): ListPage[] {
  const per = o.perPage ?? PER_PAGE;
  const pages = Math.max(1, Math.ceil(o.items.length / per));
  return Array.from({ length: pages }, (_x, i) => {
    const n = i + 1;
    const wanted = [...new Set([1, 2, n - 2, n - 1, n, n + 1, n + 2, pages - 1, pages])].filter((x) => x >= 1 && x <= pages).sort((a, b) => a - b);
    const numbers: ListPage['numbers'] = [];
    wanted.forEach((x, k) => { if (k && x - wanted[k - 1]! > 1) numbers.push(null); numbers.push({ n: x, url: pageUrl(o.base, x) }); });
    return {
      url: pageUrl(o.base, n), n, pages, total: o.items.length, rows: o.items.slice(i * per, n * per).map((r) => rowOf(store, r, o)),
      ...(n > 1 ? { prev: pageUrl(o.base, n - 1) } : {}), ...(n < pages ? { next: pageUrl(o.base, n + 1) } : {}), numbers: pages > 1 ? numbers : [],
    };
  });
}

/** The letter under which a record stands: `a` to `z`, or `0-9` for a name that begins with a number or another sign. */
export const letterOf = (r: Pick<R, 'sort'>): string => (/^[a-z]/.test(r.sort) ? r.sort[0]! : '0-9');
export type AzView = { total: number; letters: { letter: string; url: string; count: number; pages: ListPage[] }[]; featured: Row[] };

/** The A–Z index of a list: the letters, each with its pages, and the records of the first importance. A visitor without a script finds a record by name here. */
export function azView(store: Store, o: { base: string; items: readonly R[]; featured?: readonly R[]; perPage?: number }): AzView {
  const groups = new Map<string, R[]>();
  for (const r of o.items) { const l = letterOf(r); const g = groups.get(l); if (g) g.push(r); else groups.set(l, [r]); }
  const order = [...groups.keys()].sort((a, b) => Number(a === '0-9') - Number(b === '0-9') || (a < b ? -1 : 1));
  const featured = o.featured ?? o.items.filter((r) => r.imp === 1).sort(byImportance).slice(0, PER_PAGE);
  return {
    total: o.items.length, featured: featured.map((r) => rowOf(store, r)),
    letters: order.map((letter) => {
      const items = groups.get(letter)!.sort(byName);
      return { letter, url: `${o.base}${letter}/`, count: items.length, pages: listView(store, { base: `${o.base}${letter}/`, items, ...(o.perPage ? { perPage: o.perPage } : {}) }) };
    }),
  };
}

// ---- Chapters, areas and their crossings ------------------------------------------------------------------------

/** The records of one class in a chapter, an area or a crossing: all of them, and the best known as rows. */
export type ClassGroup = { cls: string; label: string; list: R[]; rows: Row[] };
function classGroups(store: Store, list: readonly R[], o: AxisOpts): ClassGroup[] {
  const most = o.most ?? GROUP_CAP;
  const order = o.groupOrder ?? classOrder();
  return STORY_CLASSES.toSorted((a, b) => placeIn(order, a, a) - placeIn(order, b, b)).flatMap((cls) => {
    const own = list.filter((r) => r.cls === cls);
    return own.length ? [{ cls, label: capital(store.schema.classes[cls]?.plural ?? cls), list: own, rows: own.slice(0, most).map((r) => rowOf(store, r)) }] : [];
  });
}
export type AxisOpts = { most?: number; groupOrder?: readonly string[] };
export type ChapterView = { chapter: Chapter; years: string; record?: RecordView; total: number; groups: ClassGroup[]; areas: { area: Area; count: number }[]; earlier?: Chapter; later?: Chapter };

/** One chapter of the museum: its record, what it holds by class, and how much of it lies in each area. */
export function chapterView(store: Store, c: Chapter, o: AxisOpts & RecordOpts = {}): ChapterView {
  const list = store.inChapter.get(c.id) ?? [];
  const i = store.chapters.indexOf(c);
  const rec = store.byId.get(c.id);
  return {
    chapter: c, years: chapterYears(c), ...(rec ? { record: recordView(store, rec, o) } : {}), total: list.length, groups: classGroups(store, list, o),
    areas: store.areas.map((area) => ({ area, count: store.inCrossing.get(`${area.id}|${c.id}`)?.length ?? 0 })),
    ...(i > 0 ? { earlier: store.chapters[i - 1]! } : {}), ...(i < store.chapters.length - 1 ? { later: store.chapters[i + 1]! } : {}),
  };
}

export type AreaView = { area: Area; record?: RecordView; total: number; groups: ClassGroup[]; chapters: { chapter: Chapter; years: string; count: number }[]; units: Row[]; before?: Area; after?: Area };

/** One area of the country: its record, what it holds by class, its units of government, and how much falls in each chapter. */
export function areaView(store: Store, a: Area, o: AxisOpts & RecordOpts = {}): AreaView {
  const list = store.inArea.get(a.id) ?? [];
  const i = store.areas.indexOf(a);
  const rec = store.byId.get(a.id);
  const kinds = new Set(store.admin.levels.map((l) => l.kind));
  const key = store.admin.unit_key;
  return {
    area: a, ...(rec ? { record: recordView(store, rec, o) } : {}), total: list.length, groups: classGroups(store, list, o),
    chapters: store.chapters.map((c) => ({ chapter: c, years: chapterYears(c), count: store.inCrossing.get(`${a.id}|${c.id}`)?.length ?? 0 })),
    units: list.filter((r) => r.cls === 'place' && kinds.has(r.kind) && key !== undefined && a.units.includes(String(r.x?.[key]))).sort(byName).map((r) => rowOf(store, r)),
    ...(i > 0 ? { before: store.areas[i - 1]! } : {}), ...(i < store.areas.length - 1 ? { after: store.areas[i + 1]! } : {}),
  };
}

export type CrossingView = { area: Area; chapter: Chapter; years: string; total: number; groups: ClassGroup[] };
/** One area in one chapter. */
export function crossingView(store: Store, area: Area, chapter: Chapter, o: AxisOpts = {}): CrossingView {
  const list = store.inCrossing.get(`${area.id}|${chapter.id}`) ?? [];
  return { area, chapter, years: chapterYears(chapter), total: list.length, groups: classGroups(store, list, o) };
}

export type TimelineView = { chapter: Chapter; years: string; rows: Row[]; rest: number }[];
/** The records of some classes (events, when nothing is said) under their chapters, in the order of time. Deep time stands in chapters of its own and never on one scale with the centuries. */
export function timelineView(store: Store, o: { classes?: readonly string[]; most?: number } = {}): TimelineView {
  const classes = o.classes ?? ['event'];
  const most = o.most ?? PER_PAGE;
  return store.chapters.map((c) => {
    const all = (store.inChapter.get(c.id) ?? []).filter((r) => classes.includes(r.cls) && r.ty !== undefined);
    // Where a chapter holds more than the page shows, the best known stay.
    const list = all.slice(0, most).sort(byTime);
    return { chapter: c, years: chapterYears(c), rows: list.map((r) => rowOf(store, r)), rest: all.length - list.length };
  });
}

/** The repository of this museum, for the link to its source. */
export const repositoryUrl = (): string => `https://github.com/${hosting().repository}`;
