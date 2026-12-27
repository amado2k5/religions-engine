// Which items a list of Wikidata proposes (contracts/wikidata.md, section 0). Pure: ../wikidata-choose.ts reads the files and hands them over.
//
// The rows of the must-have list take turns, and each takes one item at a time: first what the row names, then what most other items name. So a church with
// ten persons in the harvest stands beside one with five thousand. The number of Wikipedias is never asked: it measures the languages of Europe.
//   A country (a century, for a person) that has items already waits behind one that has none.
//   A row that has given two men gives a woman next, where it has one.
import type { DateV } from './types.ts';
import { ids, val, type WdEntity } from './wd.ts';
import type { Named } from './wikidata-build.ts';

export type Row = {
  /** The id of the row in `wanted` of schema/gaps.json. */
  row: string;
  /** Items that the row is known by. They come first, in this order. */
  take?: Named[];
  /** The conditions. All that are given must hold; a row without one gives only what it takes by name. */
  classes?: string[]; churches?: Named[]; orders?: Named[] | 'any'; types?: Named[]; occupations?: Named[]; offices?: Named[]; countries?: Named[]; years?: [number, number];
};
export type RowsFile = { v: 1; about: string; targets: Record<string, number>; woman: string; man: string; /** The work that makes somebody a person of this religion's history. */ work: Named[]; regions: [name: string, countries: Named[]][]; rows: Row[];
  /** Items that somebody read and that are not what their type says, each with the reason. */
  leave: [q: string, label: string, why: string][] };
export type Candidate = {
  q: string; label: string; cls: string; score: number; statements: number;
  churches: string[]; orders: string[]; types: string[]; occupations: string[]; offices: string[]; countries: string[]; year?: number; woman: boolean; man: boolean;
  /** A person whose own work, office, order or veneration is of this religion. Of a king or a scientist only the belief is, and he comes after them. */
  close: boolean;
};
export type Taken = { q: string; label: string; class: string; for: string };

/** Kinship is no sign that somebody matters to others: a father of twelve is named twelve times. */
const KIN = new Set(['P22', 'P25', 'P26', 'P40', 'P3373', 'P1038']);
/** How many other items name each item: an item counts once, however many statements it has. */
export function namedBy(entities: Iterable<WdEntity>): Map<string, number> {
  const out = new Map<string, number>();
  for (const e of entities) {
    const of = new Set<string>();
    for (const p of Object.keys(e.c)) if (!KIN.has(p)) for (const q of ids(e, p)) if (q !== e.q) of.add(q);
    for (const q of of) out.set(q, (out.get(q) ?? 0) + 1);
  }
  return out;
}

export const candidateOf = (e: WdEntity, cls: string, score: number, dates: { start?: DateV; end?: DateV }, woman: string, man: string, close = true): Candidate => {
  const { start, end } = dates, sex = ids(e, 'P21');
  const year = cls === 'person' ? end?.y ?? (start ? start.y + 60 : undefined) : start?.y ?? end?.y;
  return { q: e.q, label: e.en ?? '', cls, score, statements: Object.values(e.c).reduce((n, x) => n + x.length, 0), churches: ids(e, 'P140'), orders: ids(e, 'P611'), types: ids(e, 'P31'), occupations: ids(e, 'P106'), offices: ids(e, 'P39'),
    countries: ids(e, cls === 'person' ? 'P27' : 'P17'), ...(year === undefined ? {} : { year }), woman: sex.includes(woman), man: sex.includes(man), close };
};

/** Whether an item answers to the conditions of a row. */
export function answers(c: Candidate, r: Row): boolean {
  const some = (have: string[], want: Named[] | undefined): boolean => !want || want.some(([q]) => have.includes(q));
  if (!(r.churches || r.orders || r.types || r.occupations || r.offices || r.countries || r.years)) return false;
  // A time or a country alone says nothing of the religion.
  if (!c.close && !r.churches) return false;
  if (r.classes && !r.classes.includes(c.cls)) return false;
  if (r.orders === 'any' ? !c.orders.length : !some(c.orders, r.orders)) return false;
  if (r.years && (c.year === undefined || c.year < r.years[0] || c.year > r.years[1])) return false;
  return some(c.churches, r.churches) && some(c.types, r.types) && some(c.occupations, r.occupations) && some(c.offices, r.offices) && some(c.countries, r.countries);
}

const century = (y: number | undefined): string => (y === undefined ? 'no year' : y < 0 ? 'before the common era' : `${Math.ceil(y / 100)}`);
/** The items of one class, at most `target` of them, in the order in which the rows took them. */
export function pick(all: readonly Candidate[], rows: readonly Row[], cls: string, target: number): Taken[] {
  const byQ = new Map(all.filter((c) => c.cls === cls).map((c) => [c.q, c]));
  const own = rows.map((r) => ({ r, take: (r.take ?? []).map(([q]) => byQ.get(q)).filter((c): c is Candidate => c !== undefined), rest: [...byQ.values()].filter((c) => answers(c, r)), given: 0, women: 0 }));
  const taken = new Set<string>(), seen = new Map<string, number>(), out: Taken[] = [];
  const places = (c: Candidate): string[] => [...(c.countries.length ? [`country ${c.countries[0]}`] : []), ...(cls === 'person' ? [`century ${century(c.year)}`] : [])];
  // An item of a place or a time that has been served waits: its number counts for less with each that came before.
  const weight = (c: Candidate): number => places(c).reduce((w, p) => w / (1 + (seen.get(p) ?? 0) / (p.startsWith('century') ? 10 : 2)), (c.score + 1) / (c.close ? 1 : 4));
  const better = (a: Candidate, b: Candidate): boolean => { const [x, y] = [weight(a), weight(b)]; return x !== y ? x > y : a.statements !== b.statements ? a.statements > b.statements : Number(a.q.slice(1)) < Number(b.q.slice(1)); };
  // First all that the rows name, then the others: a row with five names must not lose the last ones because its turns run out.
  for (const named of [true, false]) for (let moved = true; moved && out.length < target;) {
    moved = false;
    for (const o of own) {
      if (out.length >= target) break;
      let next = o.take.find((c) => !taken.has(c.q));
      if (named !== (next !== undefined)) continue;
      if (!next) {
        const free = o.rest.filter((c) => !taken.has(c.q));
        const women = cls === 'person' && (o.given + 1) % 3 === 0 && o.women * 3 <= o.given ? free.filter((c) => c.woman) : [];
        for (const c of women.length ? women : free) if (!next || better(c, next)) next = c;
      }
      if (!next) continue;
      moved = true;
      taken.add(next.q); o.given++; if (next.woman) o.women++;
      for (const p of places(next)) seen.set(p, (seen.get(p) ?? 0) + 1);
      out.push({ q: next.q, label: next.label, class: cls, for: o.r.row });
    }
  }
  return out;
}

export type Counts = Record<string, Record<string, number>>;
/** What a list holds, by class, family of the must-have list, century, region and gender. */
export function countsOf(picks: readonly Taken[], all: ReadonlyMap<string, Candidate>, f: { regions: RowsFile['regions'] }): Counts {
  const out: Counts = { class: {}, 'asked for by': {}, century: {}, region: {}, gender: {} };
  const add = (k: string, v: string): void => { out[k]![v] = (out[k]![v] ?? 0) + 1; };
  const where = new Map(f.regions.flatMap(([name, of]) => of.map(([q]) => [q, name] as const)));
  for (const p of picks) {
    const c = all.get(p.q)!;
    add('class', p.class); add('asked for by', p.for.split('/').slice(0, 2).join('/')); add('century', century(c.year));
    const regions = new Set(c.countries.flatMap((q) => where.get(q) ?? []));
    if (!regions.size) add('region', c.countries.length ? 'a state of the past or another country' : 'no country stated');
    for (const r of regions) add('region', r);
    if (p.class === 'person') add('gender', c.woman ? 'women' : c.man ? 'men' : 'not stated or another');
  }
  for (const k of Object.keys(out)) out[k] = Object.fromEntries(Object.entries(out[k]!).sort(([a, x], [b, y]) => (k === 'century' ? (Number(a) || 999) - (Number(b) || 999) : y - x) || (a < b ? -1 : 1)));
  return out;
}

/** Whether a person's own life is part of the history of this religion: by work, by an office, as a saint, in an order or a diocese. */
export const closeTo = (e: WdEntity, work: ReadonlySet<string>, offices: ReadonlySet<string>): boolean =>
  ['P411', 'P611', 'P708', 'P841'].some((p) => (e.c[p] ?? []).some((x) => val(x) !== undefined)) || ids(e, 'P106').some((q) => work.has(q)) || ids(e, 'P39').some((q) => offices.has(q));
/** The persons whom other items name as their founder, as the one whom a building is dedicated to, as the one after whom a thing is named, or as one who took part. */
export function honouredBy(entities: Iterable<WdEntity>): Set<string> {
  const out = new Set<string>();
  for (const e of entities) for (const p of ['P112', 'P825', 'P710']) for (const q of ids(e, p)) out.add(q);
  return out;
}

export function rowsFaults(f: Partial<RowsFile> | null, wanted: ReadonlySet<string>): string[] {
  if (f?.v !== 1 || !Array.isArray(f.rows) || !Array.isArray(f.regions) || !Array.isArray(f.work) || !Array.isArray(f.leave) || !f.targets || !f.woman || !f.man) return ['the file is { "v": 1, "about", "targets", "woman", "man", "work", "regions", "leave", "rows" }'];
  return f.rows.flatMap((r, i) => (wanted.has(r?.row) ? [] : [`row ${i + 1}: "${r?.row}" is no row of the must-have list (schema/gaps.json)`]));
}
