// What a chosen item of Wikidata becomes as a record (contracts/wikidata.md, section 0). Pure: it reads nothing and writes nothing. The importer (../wikidata.ts) gives it the
// items of the harvest, and the chooser (../wikidata-choose.ts) asks the same questions with the same functions, so that no list proposes what the import would refuse.
//
// The museum is one of religions, and its source is one that anybody can edit. So five things are never taken over as they stand:
//   a church of a person    only from a statement on the item that names a source; never from a name, a place, a burial or an office
//   "saint"                 a claim of churches: the record names the churches that a statement names, and the label is the plain name
//   a general type          a monastery can be Buddhist, a religious order too: such an item needs a statement that names a church or an order of this museum
//   the description         never printed; it goes to the gate alone, which looks for it
//   a Q number              never printed: a value without a name in the harvest is counted and left out
import type { FlagText } from './flags.ts';
import { addNote, COARSE, lifeCannotBe, longLife, signIsMissing } from './chronology.ts';
import { distanceKm, pointOf } from './geo.ts';
import { doubtOf, parentMark } from './kinship.ts';
import { verdict, type KeepRules } from './leftout.ts';
import { mayBeLiving } from './living.ts';
import { namesIn, type BlockReader, type NameLanguages } from './names-in.ts';
import { related } from './names-guard.ts';
import { dateOf } from './rule.ts';
import { slugify } from './slug.ts';
import type { DateV, Fact, Name, Rec, Rel } from './types.ts';
import { best, ids, quals, val, type WdEntity } from './wd.ts';

/** A number of Wikidata with the name that the settings give it. The name must be that of the harvest, where the harvest has one. */
export type Named = [q: string, label: string];
export type WikidataSettings = {
  v: 1; about: string; name_languages: NameLanguages;
  /** How many other names a record keeps: in English, and in each other language. */
  aliases: { en: number; other: number };
  /** The communities of this religion: only their names are printed as what somebody belonged to or who keeps somebody as a saint. */
  communities: Named[];
  /** Of the communities, the names for many churches at once. One is printed only where a statement of the item names no other community. */
  wide: Named[];
  /** Its orders of monks, nuns and friars. */
  orders: Named[];
  /** Types that say nothing of the religion: an item with no better type needs a statement that names a community or an order of the lists above. */
  general: Named[];
  /** The religion itself. It proves that an item belongs here, and is printed nowhere: "Christianity" says of a person or a building nothing that this museum does not say. */
  faith: Named[];
  /** The kinds whose types say the religion ("church", "council"). An item of another kind needs a statement, like one with a general type. */
  own_kinds: string[];
  /** The value of "canonization status" that means a saint. */
  saint: Named[];
  /** What stands before the name of a saint, by language: the label is the plain name. A pattern for the beginning of a name, without the "^". */
  honours: Record<string, string>;
  /** The values of the qualifier P1480 that mean "about". */
  about_dates: Named[];
  /** Occupations and offices whose name the harvest may lack, with the word that is printed where it is another one. `schema/values.json` must know the word. */
  occupations: [q: string, label: string, print?: string][];
  offices: [q: string, label: string, print?: string][];
  /** Work that a church's name can stand before: "Oriental Orthodox bishop" is printed as "bishop". The church of a person needs a statement of its own. */
  plain_work: string[];
  /** Items that the museum has as a record of another step that gives no Wikidata number of its own. */
  records: [q: string, label: string, id: string][];
};
export type Chosen = {
  /** The number, and the name as the harvest has it: a name that changed stops the run, because then the item can be another one. */
  q: string; label: string; class: string;
  /** What asks for it: a row of the must-have list (`wanted` in schema/gaps.json), or a record of the museum. */
  for: string;
  /** The must-have list names this very item. Only then can a person come in who may be living. */
  named?: true;
};
export type ChosenList = { v: 1; about: string; by: string; counts?: unknown; items: Chosen[] };

const Q = /^Q[1-9]\d*$/;
const isRow = (r: unknown, more: number): boolean => Array.isArray(r) && r.length >= 2 && r.length <= 2 + more && Q.test(String(r[0])) && r.every((x) => typeof x === 'string' && x.trim() !== '');
/** What is wrong with the settings. Pure. */
export function settingsFaults(s: Partial<WikidataSettings> | null): string[] {
  if (s?.v !== 1) return ['"v" is 1'];
  const out: string[] = [];
  if (!(Number.isInteger(s.aliases?.en) && Number.isInteger(s.aliases?.other))) out.push('"aliases" is { "en": <number>, "other": <number> }');
  for (const [key, more] of [['communities', 0], ['wide', 0], ['orders', 0], ['general', 0], ['faith', 0], ['saint', 0], ['about_dates', 0], ['occupations', 1], ['offices', 1], ['records', 1]] as const) {
    const rows = s[key] as unknown;
    if (!Array.isArray(rows)) { out.push(`"${key}" is a list of [<number>, <name>${more ? ', …' : ''}]`); continue; }
    const seen = new Set<string>();
    rows.forEach((r, i) => {
      if (!isRow(r, more) || (key === 'records' && !/^[a-z]+\/[a-z0-9-]+$/.test(String(r[2])))) out.push(`"${key}", row ${i + 1}: [<number>, <name>${key === 'records' ? ', <id of a record>' : more ? ', <the word that is printed>' : ''}]`);
      else if (seen.has(r[0])) out.push(`"${key}": ${r[0]} is there twice`);
      else seen.add(r[0]);
    });
  }
  for (const key of ['own_kinds', 'plain_work'] as const) if (!Array.isArray(s[key]) || s[key].some((k) => typeof k !== 'string' || !k)) out.push(`"${key}" is a list of words`);
  for (const [lang, text] of Object.entries(s.honours ?? { '': 0 })) { try { if (typeof text !== 'string' || new RegExp(`^(?:${text})`, 'iu').test('')) throw new Error(); } catch { out.push(`"honours": ${lang || 'it'} is no pattern of words`); } }
  return out;
}
export function listFaults(l: Partial<ChosenList> | null, classes: readonly string[]): string[] {
  if (l?.v !== 1 || !Array.isArray(l.items) || typeof l.about !== 'string' || typeof l.by !== 'string') return ['the list is { "v": 1, "about", "by", "items": [ … ] }'];
  const seen = new Set<string>();
  return l.items.flatMap((c, i) => {
    if (!Q.test(c?.q ?? '') || typeof c.label !== 'string' || !classes.includes(c.class) || typeof c.for !== 'string' || !c.for) return [`item ${i + 1}: { "q", "label", "class", "for" }, and the class is one of ${classes.join(', ')}`];
    if (seen.has(c.q)) return [`item ${i + 1}: ${c.q} is there twice`];
    seen.add(c.q);
    return [];
  });
}

/** The settings as the functions below ask them. */
export type Rules = {
  s: WikidataSettings; keep: KeepRules;
  communities: Map<string, string>; wide: Set<string>; orders: Map<string, string>; general: Set<string>; faith: Set<string>; bodies: Set<string>; saint: Set<string>; about: Set<string>;
  occupations: Map<string, string>; offices: Map<string, string>; types: Map<string, { word: string; kind: string }>;
};
export const rulesOf = (s: WikidataSettings, keep: KeepRules, types: readonly (readonly string[])[] = []): Rules => {
  const map = (rows: readonly (readonly (string | undefined)[])[]): Map<string, string> => new Map(rows.map((r) => [r[0]!, r[2] ?? r[1]!]));
  return { s, keep, communities: map(s.communities), wide: new Set(s.wide.map((r) => r[0])), orders: map(s.orders), general: new Set(s.general.map((r) => r[0])), faith: new Set(s.faith.map((r) => r[0])), bodies: new Set(s.communities.map((r) => r[1].toLowerCase())), saint: new Set(s.saint.map((r) => r[0])), about: new Set(s.about_dates.map((r) => r[0])),
    occupations: map(s.occupations), offices: map(s.offices), types: new Map(types.map((r) => [r[0]!, { word: r[1]!, kind: r[3] ?? '' }])) };
};

const sourced = (x: unknown): boolean => Boolean(x && typeof x === 'object' && (x as { r?: number }).r);
/** The statement speaks of a doubt ("possibly", "disputed"): the museum does not print it as said. */
const doubted = (x: unknown): boolean => doubtOf(quals(x)) !== undefined;

/** The churches that a statement of a saint or of a feast names. */
const churchesOf = (x: unknown, r: Rules): string[] => ['P140', 'P1027'].flatMap((p) => [quals(x)[p]].flat()).filter((q): q is string => typeof q === 'string' && r.communities.has(q));
/** Whether a statement ties an item to this religion: a community, the religion itself, an order, or a church that keeps the person as a saint. */
export const proven = (e: WdEntity, r: Rules): boolean => ids(e, 'P140').some((q) => r.communities.has(q) || r.faith.has(q)) || ids(e, 'P611').some((q) => r.orders.has(q))
  || ['P411', 'P841'].some((p) => (e.c[p] ?? []).some((x) => churchesOf(x, r).length > 0));

export type Judged = { keep: true; cls: string; kind: string } | { keep: false; why: string };
/** The classes that a list can ask for today. */
export const CHOSEN_CLASSES = ['person', 'monument', 'event'] as const;
/** Whether an item can become a record, and why not. The reasons are words for a count: none of them names the item. */
export function judge(e: WdEntity, r: Rules, named = false): Judged {
  const v = verdict(e, r.keep);
  if (!v.keep) return { keep: false, why: v.why === 'the content-safety block' ? v.why : v.reason.replace(/^skip: /, '') };
  if (!(CHOSEN_CLASSES as readonly string[]).includes(v.cls)) return { keep: false, why: 'a class that this importer does not make' };
  if (!proven(e, r)) {
    // A statement that names a religion, and none of this museum: a rabbi whom the people of Morocco honour is no saint of a church.
    if (ids(e, 'P140').length) return { keep: false, why: 'a statement names another religion, and none names a church or an order' };
    // One type that says the religion is enough, and so is a row of the table for this very item. Otherwise a statement must say it.
    const says = (c: WdEntity['c'], q: string): boolean => { const k = r.keep.classify({ ...e, q, c }); return k !== null && k !== 'skip' && k.cls === v.cls && (q !== '' || r.s.own_kinds.includes(k.kind)); };
    if (v.cls !== 'person' && !says({}, e.q) && !ids(e, 'P31').some((t) => !r.general.has(t) && says({ P31: [t] }, ''))) return { keep: false, why: 'a general type, and no statement that names a church or an order' };
  }
  // Wikidata calls some churches of many congregations a "church building". A record of a building with the name of a church would say what is not so.
  if (v.cls === 'monument' && e.en && r.bodies.has(e.en.toLowerCase()) && !r.communities.has(e.q)) return { keep: false, why: 'a building with the name of a whole church' };
  if (v.cls === 'person' && !named && living(e, r)) return { keep: false, why: 'a person who may be living, whom the must-have list does not name' };
  return { keep: true, cls: v.cls, kind: v.kind };
}
/**
 * A person who may be living. An item with no date of a life counts as one, with two exceptions: a year of work long ago, and an item that a church
 * keeps as a saint and whose description speaks of an old time. The description alone is not enough: "historian of Roman law" lives today.
 */
export function living(e: WdEntity, r: Rules): boolean {
  const start = dated(e, r.about, 'P569'), end = dated(e, r.about, 'P570');
  if (!start && !end) { const at = dated(e, r.about, 'P2032', 'P1317', 'P2031'); if (at && at.y < OLD) return false; }
  return mayBeLiving({ id: 'person/x', prov: { by: 'ingest/wikidata' }, ...(start ? { start } : {}), ...(end ? { end } : {}), ...(e.den && e.c.P411 ? { desc: e.den } : {}) } as never);
}
/** Whoever worked before this year is dead. */
const OLD = 1850;

/** A date of an item. "Not before" and "not after" on the statement (P1319, P1326) mean that the year is not sure. */
export function dated(e: WdEntity, about: Set<string>, ...props: string[]): DateV | undefined {
  const d = dateOf(e, about, ...props);
  // "Some time in a thousand years" says nothing of a life or a building.
  if (d?.p === 'millennium') return undefined;
  if (!d || COARSE.has(d.p ?? '')) return d;
  const p = props.find((x) => (e.c[x] ?? []).length);
  const q = p ? quals(best(e, p)[0]) : {};
  return q.P1319 !== undefined || q.P1326 !== undefined ? { y: d.y, p: 'circa', ...(d.note ? { note: d.note } : {}) } : d;
}
const DATES: Record<string, [string[], string[]]> = { person: [['P569'], ['P570']], monument: [['P571'], ['P576']], event: [['P580', 'P585'], ['P582']] };
/** The two dates of an item, less the ones that cannot be. `wrong` says what was left out. */
export function datesOf(e: WdEntity, cls: string, r: Rules): { start?: DateV; end?: DateV; wrong?: string } {
  const [from, to] = DATES[cls]!;
  let start = dated(e, r.about, ...from), end = dated(e, r.about, ...to);
  if (cls === 'event' && start && end && start.y === end.y && start.m === end.m && start.d === end.d) end = undefined;
  const out = (wrong: string) => ({ wrong });
  if (start && end) {
    const exact = !COARSE.has(start.p ?? '') && !COARSE.has(end.p ?? '');
    const key = (d: DateV) => d.y * 400 + (d.m ?? 0) * 32 + (d.d ?? 0);
    if (exact && (end.y < start.y || (end.y === start.y && end.m && start.m && key(end) < key(start)))) return out('the end lies before the start');
    if (!exact && end.y + 100 < start.y) return out('the end lies before the start');
  }
  if (cls === 'person') {
    const odd = lifeCannotBe(start, end);
    if (odd === 'both') return out('the two dates belong to no life');
    if (odd === 'start') start = undefined;
    if (signIsMissing(e.den, start, end)) return out('the years have lost their sign');
    const long = longLife(start, end);
    if (long && end) end = addNote(end, long);
  }
  // "The seventh century" and "657": the year of a century is its last one, so the rough date would stand after the exact one. The exact one says more.
  if (start && end && end.y < start.y) { if (COARSE.has(start.p ?? '')) start = undefined; else end = undefined; }
  return { ...(start ? { start } : {}), ...(end ? { end } : {}) };
}

/** The name without what a church puts before it: "Saint Peter" is "Peter". A name that is nothing else stays away. */
export function plainName(t: string, lang: string, honours: Record<string, string>): string {
  const pattern = honours[lang] ?? (lang === 'en' ? undefined : honours['*']);
  if (!pattern) return t;
  let out = t.trim();
  for (let i = 0; i < 3; i++) { const next = out.replace(new RegExp(`^(?:${pattern})`, 'iu'), '').trim(); if (next === out || !next) break; out = next; }
  return out;
}

const within = (t: string, lang: string, honours: Record<string, string>): boolean => { const p = honours[lang]; return p !== undefined && new RegExp(`(?<![\\p{L}])(?:${p})`, 'iu').test(plainName(t, lang, honours)); };

export type Built = { rec: Rec; f: string; raw: string[]; words: FlagText[]; reads: string[] };
export type Context = {
  rules: Rules;
  /** The name of an item in the harvest, with the file in which it stands. */
  label: (q: string) => { t: string; f?: string } | undefined;
  /** The record of an item, chosen in this list or held by the museum already. */
  record: (q: string) => string | undefined;
  predicate: (p: string) => boolean;
  dayOf: (file: string) => string;
  value: (kind: 'occupation' | 'office', word: string, id: string) => string | undefined;
  by: string; v: number;
  reader?: BlockReader;
  count: (what: string, n?: number) => void;
  /** Something for a reader of the report. */
  look: (what: string, id: string) => void;
};

/** The relations between two records: the property, the predicate, and the classes of the one who holds the statement. */
export const LINKS: readonly (readonly [p: string, predicate: string, classes: readonly string[]])[] = [
  ['P19', 'born_in', ['person']], ['P20', 'died_in', ['person']], ['P119', 'buried_in', ['person']],
  ['P22', 'child_of', ['person']], ['P25', 'child_of', ['person']], ['P26', 'spouse_of', ['person']], ['P3373', 'sibling_of', ['person']],
  ['P1066', 'student_of', ['person']], ['P737', 'influenced_by', ['person']], ['P1344', 'participated_in', ['person']], ['P607', 'participated_in', ['person']],
  ['P84', 'designed_by', ['monument']], ['P112', 'founded_by', ['monument']], ['P88', 'commissioned_by', ['monument']], ['P825', 'dedicated_to', ['monument']],
  ['P138', 'named_after', ['monument', 'event']], ['P361', 'part_of', ['monument', 'event']], ['P131', 'located_in', ['monument']], ['P276', 'located_in', ['monument']],
  ['P276', 'occurred_at', ['event']], ['P710', 'had_participant', ['event']], ['P155', 'follows', ['event']],
];
/** What nobody writes of a person who may be living: home, family, belief. */
const PRIVATE = new Set(['born_in', 'child_of', 'spouse_of', 'sibling_of', 'member_of', 'of_order']);
const SYMMETRIC = new Set(['spouse_of', 'sibling_of']);
/** What a relation can lead to. A river called after a man is no person whose pupil somebody was. */
const TARGET: Record<string, RegExp> = {
  born_in: /^place\//, died_in: /^(?:place|monument)\//, buried_in: /^(?:place|monument)\//, located_in: /^(?:place|monument)\//, occurred_at: /^(?:place|monument)\//,
  child_of: /^person\//, spouse_of: /^person\//, sibling_of: /^person\//, student_of: /^person\//, influenced_by: /^person\//, participated_in: /^event\//, had_participant: /^person\//,
  designed_by: /^person\//, founded_by: /^person\//, commissioned_by: /^person\//, follows: /^event\//, dedicated_to: /^(?:person|feast|concept)\//, part_of: /^(?:event|monument)\//,
};
const year = (d: unknown): number | undefined => { const m = /^([+-])0*(\d+)-/.exec((d as { t?: string } | undefined)?.t ?? ''); const p = (d as { p?: number } | undefined)?.p ?? 0; return m && p >= 9 && Number(m[2]) ? (m[1] === '-' ? -1 : 1) * Number(m[2]) : undefined; };
/** The years on a statement, as the qualifiers of a relation. */
const years = (x: unknown): { from?: number; to?: number } => { const q = quals(x), from = year(q.P580), to = year(q.P582); return { ...(from !== undefined ? { from } : {}), ...(to !== undefined && (from === undefined || to >= from) ? { to } : {}) }; };
const span = ({ from, to }: { from?: number; to?: number }): string | undefined => (from === undefined && to === undefined ? undefined : `${from ?? ''}/${to ?? ''}`);
const NUMBER = /(?<![\p{L}\p{N}])Q\d+(?![\p{L}\p{N}])/u;

/** The last word of "Oriental Orthodox bishop", where the settings know it as a work. */
export const plainWork = (word: string, plain: readonly string[]): string => plain.find((w) => word.toLowerCase().endsWith(` ${w}`)) ?? word;

/** The slugs that an item can have, the best one first. A name that two people bear gets the year of the death, and not a counted number. */
export function slugsOf(label: string, start?: DateV, end?: DateV): string[] {
  const s = slugify(label), y = (end ?? start)?.y;
  return [s, ...(y === undefined ? [] : [`${s}-${y < 0 ? `${-y}-bce` : y}`])];
}

/** The label and the other names of an item. Undefined: it has none that the museum can print, or a name of it is held. */
export function namesOf(e: WdEntity, cls: string, last: number | undefined, x: Pick<Context, 'rules' | 'reader' | 'count'>): { label: string; names: Name[] } | undefined {
  const { s } = x.rules;
  const native = ['P1559', 'P1448', 'P1705'].flatMap((p) => best(e, p).map((v) => val<{ mt?: string; l?: string }>(v))).flatMap((v) => (v.mt && v.l ? [{ t: v.mt, lang: v.l }] : []));
  const found = namesIn({ labels: e.l ?? (e.en ? { en: e.en } : {}), aliases: e.al ?? {}, ...(e.sl.en ? { title: e.sl.en } : {}), more: native, languages: s.name_languages, cls, ...(last !== undefined ? { last } : {}), ...(x.reader ? { reader: x.reader } : {}) });
  if (found.caught.length) x.count('names that the content-safety rule caught', found.caught.length);
  if (found.hold || !found.label) return undefined;
  const plain = (t: string, lang: string): string => (cls === 'person' ? plainName(t, lang, s.honours) : t);
  const label = plain(found.label.t, 'en');
  const names: Name[] = [], seen = new Set([label.toLowerCase()]), of = new Map<string, number>();
  const put = (t: string, lang: string, type?: string): boolean => { const p = plain(t, lang), k = p.toLowerCase(); if (!p || seen.has(k) || /[|<>[\]{}]|\.$/.test(p) || NUMBER.test(p)) return false; seen.add(k); names.push({ t: p, lang, ...(type ? { type } : {}) }); return true; };
  for (const n of found.names) put(n.t, n.lang);
  for (const n of found.more) put(n.t, n.lang, 'native');
  // Another name of an event or of a building is often the word of one side for it. It waits for the hand that says whose word it is.
  if (cls === 'person') for (const n of found.aliases) {
    const have = [label, ...names.filter((m) => m.lang === n.lang).map((m) => m.t)];
    // "Charles, Saint Borromeo" is a line of a catalogue, and an honour inside a name is the claim that the label leaves out.
    if (/[,،]/.test(n.t) || within(n.t, n.lang, s.honours)) { x.count('other names with a comma or an honour in them'); continue; }
    if (!have.some((h) => related(h, n.t))) { x.count('other names that share no word with the name'); continue; }
    if ((of.get(n.lang) ?? 0) < (n.lang === 'en' ? s.aliases.en : s.aliases.other) && put(n.t, n.lang, 'variant')) of.set(n.lang, (of.get(n.lang) ?? 0) + 1);
  }
  return { label, names };
}

/** The record of one item. */
export function buildRecord(e: WdEntity, chosen: { id: string; kind: string; label: string; names: Name[] }, x: Context): Built {
  const { rules: r } = x, { id } = chosen, cls = id.slice(0, id.indexOf('/'));
  const { start, end, wrong } = datesOf(e, cls, r);
  if (wrong) x.look(`dates left out: ${wrong}`, id);
  const reads = new Set<string>(), facts: Fact[] = [], rel: Rel[] = [];
  const nameOf = (q: string): string | undefined => { const l = x.label(q); if (!l || NUMBER.test(l.t)) return undefined; if (l.f) reads.add(l.f); return l.t; };
  const fact = (k: string, v: string, at?: string): void => { if (!facts.some((f) => f.k === k && f.v === v && f.at === at)) facts.push({ k, v, ...(at ? { at } : {}) }); };
  const alive = cls === 'person' && living(e, r);

  // What the building is, in the word of the type: "cathedral" says more than the kind "church".
  if (cls === 'monument') for (const t of ids(e, 'P31')) { const { word, kind } = r.types.get(t) ?? {}; if (word && kind === chosen.kind && !r.general.has(t) && word !== chosen.kind && !new RegExp(`^${chosen.kind}(?: building)?$`, 'i').test(word)) fact('type', word); }

  // The community. For a person only a statement with a source counts, and the count says how many had none.
  const said = best(e, 'P140').filter((s) => cls !== 'person' || (sourced(s) && !doubted(s))).map((s) => val<string>(s)), narrow = said.some((q) => r.communities.has(q) && !r.wide.has(q));
  if (!alive) for (const s of best(e, 'P140')) {
    const q = val<string>(s), word = r.communities.get(q);
    if (narrow && r.wide.has(q)) continue;
    if (!word) { if (typeof q === 'string') x.count(`religion or church of a ${cls} that the settings do not name`); continue; }
    if (cls === 'person' && !sourced(s)) { x.count('church of a person without a source on the statement'); continue; }
    if (doubted(s)) { x.count('church with a word of doubt'); continue; }
    const to = x.record(q);
    if (to && /^tradition\//.test(to) && cls === 'person') { nameOf(q); rel.push(Object.keys(years(s)).length ? ['member_of', to, years(s)] : ['member_of', to]); } else { nameOf(q); fact('church or tradition', word, span(years(s))); }
  }
  if (!alive) for (const s of best(e, 'P611')) {
    const word = r.orders.get(val<string>(s));
    if (!word) { x.count('order that the settings do not name'); continue; }
    if (cls === 'person' && !sourced(s)) { x.count('order of a person without a source on the statement'); continue; }
    if (!doubted(s)) { nameOf(val<string>(s)); fact('religious order', word, span(years(s))); }
  }
  // "Saint" is a claim of churches. Without a statement that names the church the record does not speak of it.
  if (cls === 'person') {
for (const [p, k] of [['P411', 'kept as a saint by'], ['P841', 'feast day kept by']] as const) for (const s of best(e, p)) {
      if (p === 'P411' && !r.saint.has(val<string>(s))) continue;
      const by = churchesOf(s, r);
      if (!by.length) x.count(p === 'P411' ? 'statement of a saint that names no church' : 'feast day that names no church');
      for (const q of by) { nameOf(q); fact(k, r.communities.get(q)!); }
    }
  }
  if (cls === 'person') {
    const work = new Set<string>();
    for (const s of best(e, 'P106')) {
      const q = val<string>(s), full = r.occupations.get(q) ?? nameOf(q), raw = full && plainWork(full, r.s.plain_work);
      if (!raw) { x.count('occupation without a name in the harvest or in the settings'); continue; }
      if (r.occupations.has(q)) nameOf(q);
      const word = x.value('occupation', raw, id);
      if (word) work.add(word);
    }
    for (const w of [...work].slice(0, 8)) fact('occupation', w);
    for (const s of best(e, 'P39')) {
      const q = val<string>(s), word = r.offices.get(q);
      if (!word) { x.count('office that the settings do not name'); continue; }
      nameOf(q);
      const ok = x.value('office', word, id);
      if (ok) fact('office', ok, span(years(s)));
    }
  }

  for (const [p, predicate, classes] of LINKS) {
    if (!classes.includes(cls) || !x.predicate(predicate) || (alive && PRIVATE.has(predicate))) continue;
    for (const s of best(e, p)) {
      const to = typeof val(s) === 'string' ? x.record(val<string>(s)) : undefined;
      if (!to || to === id || !(TARGET[predicate]?.test(to) ?? true)) continue;
      if (SYMMETRIC.has(predicate) && to < id) { x.count('relations that stand on the other record'); continue; }
      const cert = predicate === 'child_of' ? parentMark(quals(s)) : doubtOf(quals(s));
      const q: Record<string, unknown> = { ...(p === 'P22' ? { role: 'father' } : p === 'P25' ? { role: 'mother' } : {}), ...years(s), ...(cert ? { cert } : {}) };
      if (!rel.some((o) => o[0] === predicate && o[1] === to)) rel.push(Object.keys(q).length ? [predicate, to, q] : [predicate, to]);
    }
  }

  // Where it stands. Two points far from each other are no exact place. The point of an event is that of its city: it comes with the places, or twenty councils stand on one dot.
  let geo: [number, number] | undefined, geop: Rec['geop'];
  if (cls === 'monument') {
    const all = best(e, 'P625');
    geo = pointOf(all, () => true);
    if (geo) geop = all.some((s) => { const g = val<[number, number]>(s); return (Array.isArray(g) && distanceKm(g, geo!) > 1) || (s as { pr?: number }).pr !== undefined; }) ? 'approx' : 'exact';
  }
  const text = (p: string): string | undefined => { const v = val<unknown>(best(e, p)[0]); return typeof v === 'string' && v.trim() ? v.trim() : undefined; };
  const ext: Record<string, string> = { wikidata: e.q };
  for (const [list, p] of [['viaf', 'P214'], ['gnd', 'P227'], ['loc', 'P244']] as const) { const v = text(p); if (v && /^[\w-]+$/.test(v)) ext[list] = v; }
  const [p18, cat] = [text('P18'), text('P373')];
  const f = e.f!;
  const rec: Rec = {
    id, kind: chosen.kind, label: chosen.label, ...(chosen.names.length ? { names: chosen.names } : {}),
    // Of a person who may be living the museum prints the year alone.
    ...(start ? { start: alive && !COARSE.has(start.p ?? '') ? { y: start.y, p: 'year' } : start } : {}), ...(end ? { end } : {}),
    ...(geo ? { geo, geop } : {}), ...(rel.length ? { rel } : {}), ...(facts.length ? { facts } : {}), ext,
    src: [{ id: 'source/wikidata', loc: e.q, url: `https://www.wikidata.org/wiki/${e.q}`, at: x.dayOf(f) }],
    prov: { by: x.by, v: x.v },
    ...(p18 || cat ? { x: { ...(p18 ? { p18: p18.replace(/^File:/, '') } : {}), ...(cat ? { commonscat: cat.replace(/^Category:/, '') } : {}) } } : {}),
  };
  const printed = [rec.label, ...(rec.names ?? []).map((n) => n.t), ...facts.map((y) => String(y.v))];
  if (printed.some((t) => NUMBER.test(t))) throw new Error(`${id}: a number of Wikidata stands in a name or a fact`);
  reads.delete(f);
  return { rec, f, raw: [e.den, e.dar].filter((d): d is string => Boolean(d)), words: [{ title: rec.label }, ...ids(e, 'P31').flatMap((t) => { const w = x.label(t)?.t; return w ? [{ name: w }] : []; })], reads: [...reads].sort() };
}
