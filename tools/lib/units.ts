// The administrative units of a museum: the rows of `units` in schema/admin.json, the place record that stands for each, and what the museum holds in
// each unit for each age. The gate, the check `places-complete` and `museum unit-lines` all ask here, so "holds nothing" means the same in the three.
import { CHAPTERS } from '../ingest/lib/chronology.ts';
import type { Rec } from '../ingest/lib/types.ts';
import { placeInTime, STORY_CLASSES } from '../../site/lib/place-in-time.ts';
import type { Area, R } from '../../site/lib/store.ts';
import { museumSchema } from './schema.ts';

/** One unit of the administrative list: its key (the value of `unit_key`), its rank, its name in English, its Wikidata item (contracts/places.md, 3.6), and the id of the place record that stands for it. */
export type Unit = { unit: string; kind: string; name: string; item?: string; record?: string };
export type AdminList = { unit_key?: string; units?: Unit[]; levels?: { kind: string; words?: string[] }[] };
export const ADMIN = 'schema/admin.json';
export const adminList = (): AdminList => museumSchema<AdminList>('admin', {});

const clsOf = (id: string): string => id.slice(0, id.indexOf('/'));

/** What is wrong with the key `record` of the rows, before any record is read. Pure. */
export function recordFaults({ unit_key, units = [] }: AdminList): string[] {
  const out: string[] = [];
  const seen = new Map<string, string>();
  for (const u of units) {
    if (u.record === undefined) continue;
    const at = `the unit ${u.name} (${u.kind} ${u.unit})`;
    if (!unit_key) out.push(`${at} names a record, and the file states no "unit_key"`);
    if (typeof u.record !== 'string' || !/^place\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(u.record)) { out.push(`${at}: "record" is the id of a place record (place/…), and it says ${JSON.stringify(u.record)}`); continue; }
    const other = seen.get(u.record);
    if (other) out.push(`${at} and ${other} name one record, ${u.record}: a record stands for one unit`);
    seen.set(u.record, at);
  }
  return out;
}

/** The row for which a place record stands: the row that names it, else the row of its kind whose key it carries. */
export function unitOf(rec: Pick<Rec, 'id' | 'kind' | 'x'>, { unit_key, units = [] }: AdminList): Unit | undefined {
  if (!unit_key || clsOf(rec.id) !== 'place') return undefined;
  return units.find((u) => u.record === rec.id) ?? units.find((u) => !u.record && u.kind === rec.kind && rec.x?.[unit_key] === u.unit);
}

export type Holdings = { of(unit: string, chapter: string): readonly string[] };
/**
 * The records that the museum holds in each unit for each age. A place or a monument lies in a unit by its own key, or by the place that holds it. Any other
 * record belongs to the unit of every place and monument that it names; where it names none, to the unit of its area, when the area has one unit alone.
 * Its ages are its chapter, the chapters that it names, and every chapter between its first and its last date. The record of the unit itself does not count.
 */
export function holdings(recs: Iterable<Rec>, admin: AdminList = adminList(), areas: readonly Area[] = museumSchema<{ areas?: Area[] }>('areas', {}).areas ?? []): Holdings {
  const { unit_key: key, units = [] } = admin;
  const found = new Map<string, Set<string>>();
  const result: Holdings = { of: (unit, chapter) => [...(found.get(`${unit}|${chapter}`) ?? [])].sort() };
  if (!key || !units.length) return result;
  const byId = new Map<string, R>();
  for (const r of recs) byId.set(r.id, { ...r, x: { ...r.x }, cls: clsOf(r.id), slug: '', url: '', sort: '', inb: [] } as R);
  const heads = new Map<string, string>();
  for (const r of byId.values()) { const u = unitOf(r, admin); if (u) { heads.set(r.id, u.unit); r.x![key] = u.unit; } }
  placeInTime(byId, areas, key);
  const known = new Set(units.map((u) => u.unit));
  const alone = new Map(areas.filter((a) => a.units.length === 1 && known.has(a.units[0]!)).map((a) => [a.id, a.units[0]!]));
  const spot = (id: string) => /^(?:place|monument)\//.test(id);
  const memo = new Map<string, string | undefined>();
  /** The unit in which a place or a monument lies. */
  const lies = (id: string, depth = 0): string | undefined => {
    if (memo.has(id)) return memo.get(id);
    const r = byId.get(id);
    const own = r?.x?.[key];
    let unit = typeof own === 'string' && known.has(own) ? own : undefined;
    if (!unit && r && depth < 8) for (const e of r.rel ?? []) if (/^(?:located_in|part_of)$/.test(e[0]) && spot(e[1]) && (unit = lies(e[1], depth + 1))) break;
    memo.set(id, unit);
    return unit;
  };
  for (const r of byId.values()) {
    if (!STORY_CLASSES.includes(r.cls) || heads.has(r.id)) continue;
    const ages = new Set((r.rel ?? []).filter((e) => e[0] === 'in_period').map((e) => e[1]));
    if (r.chapter) ages.add(r.chapter);
    if (r.start && r.end) for (const c of CHAPTERS) if (r.start.y < (c.end ?? Infinity) && r.end.y >= c.start) ages.add(c.id);
    if (!ages.size) continue;
    const of = new Set((spot(r.id) ? [r.id] : (r.rel ?? []).map((e) => e[1]).filter(spot)).flatMap((id) => lies(id) ?? []));
    if (!of.size) for (const id of [r.area, ...(r.rel ?? []).map((e) => e[1])]) { const only = id && alone.get(id); if (only) of.add(only); }
    for (const u of of) for (const c of ages) { const at = `${u}|${c}`; found.set(at, (found.get(at) ?? new Set()).add(r.id)); }
  }
  return result;
}

// ---- The area of a place by its chain of P131 (contracts/places.md, section 3.4), for the importer of places --------------------------

const ITEM = /^Q[1-9]\d*$/;
/** From the Wikidata item of each unit to its area. `areas[].units` holds items, or keys of `units` in schema/admin.json, which lead to their `item`. It stops at the first fault, and names the value and the area. Pure. */
export function areaByItem(areas: readonly Pick<Area, 'id' | 'units'>[], { units = [] }: AdminList): Map<string, string> {
  const out = new Map<string, string>();
  const stop = (value: string, area: string, why: string): never => { throw new Error(`schema/areas.json: the unit ${value} of ${area} ${why}`); };
  for (const { id, units: values } of areas) for (const value of values) {
    const named = ITEM.test(value) ? units.filter((u) => u.item === value) : [];
    if (named.length > 1) stop(value, id, `is the "item" of ${named.length} rows in ${ADMIN}, and two rows never have one item`);
    let item = value;
    if (!ITEM.test(value)) {
      const rows = units.filter((u) => u.unit === value);
      if (rows.length !== 1) stop(value, id, rows.length ? `has ${rows.length} rows in ${ADMIN}` : `has no row in ${ADMIN}`);
      const own = rows[0]!.item;
      if (typeof own !== 'string' || !ITEM.test(own)) stop(value, id, `has no "item" in ${ADMIN}: the Wikidata item of the unit, Q and digits`);
      if (units.some((u) => u !== rows[0] && u.item === own)) stop(value, id, `has the item ${own} of another row in ${ADMIN}`);
      item = own!;
    }
    const other = out.get(item);
    // The same unit twice in one area says nothing new; in two areas it is a fault.
    if (other !== undefined && other !== id) stop(value === item ? value : `${value} (${item})`, id, `stands in ${other} too`);
    out.set(item, id);
  }
  return out;
}
/**
 * The areas to which the ways up from an item lead: each way stops at the first unit that it meets, at any level, so a district of its own area wins over its province.
 * `up` gives the items of the P131 statements that hold today, best rank only. No item is asked twice, and after eight steps a way ends. One area is the answer; two or
 * more are for a person. Pure.
 */
export function areasAbove(item: string, up: (item: string) => readonly string[], table: ReadonlyMap<string, string>): string[] {
  const found = new Set<string>();
  const seen = new Set([item]);
  let now = [item];
  for (let step = 0; now.length && step <= 8; step++) {
    const next: string[] = [];
    for (const q of now) {
      const area = table.get(q);
      if (area !== undefined) { found.add(area); continue; }
      for (const p of up(q)) if (!seen.has(p)) { seen.add(p); next.push(p); }
    }
    now = next;
  }
  return [...found].sort();
}
type OwnArea = { wikidata: string; label: string; pred: string; target: string; targetLabel: string; alone?: boolean };
/** The places that say their own area: the rows for `in_area` of `rels` in schema/record-fixes.json. Such a row stands in the place of the chain. `labelOf` gives the label of a place in the stored file. Pure. */
export function ownAreas<T extends OwnArea>(rels: readonly T[], areas: readonly Pick<Area, 'id' | 'label'>[], labelOf: (item: string) => string | undefined): Map<string, T> {
  const out = new Map<string, T>();
  for (const r of rels) {
    if (r.pred !== 'in_area') continue;
    const stop = (why: string): never => { throw new Error(`schema/record-fixes.json (rels): ${r.wikidata} "${r.label}" ${why}`); };
    if (r.alone !== true) stop('has no "alone": true, and a place has one area');
    if (out.has(r.wikidata)) stop('has two rows for in_area');
    const label = labelOf(r.wikidata), area = areas.find((a) => a.id === r.target);
    if (label === undefined) stop('is no place of the stored file');
    if (label !== r.label) stop(`has the label "${label}" in the stored file`);
    if (!area) stop(`names ${r.target}, and there is no such area`);
    if (area!.label !== r.targetLabel) stop(`names ${r.target} "${r.targetLabel}", whose label is "${area!.label}"`);
    out.set(r.wikidata, r);
  }
  return out;
}

const bare = (name: string, words: readonly string[]): string => {
  const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const drop = new Set(words.flatMap((w) => plain(w).split(' ')));
  return plain(name).split(' ').filter((w) => !drop.has(w)).join(' ') || plain(name);
};
/** The places that have the name of a unit, those of its own kind first: proposals for a person. A name is never a decision. */
export function proposals(u: Unit, recs: Iterable<Rec>, { levels = [] }: AdminList): Rec[] {
  const words = [...levels.flatMap((l) => [l.kind, ...(l.words ?? [])]), 'of'];
  const want = bare(u.name, words);
  const out = [...recs].filter((r) => clsOf(r.id) === 'place' && [r.label, ...(r.names ?? []).map((n) => n.t)].some((n) => bare(n, words) === want));
  return out.sort((a, b) => Number(b.kind === u.kind) - Number(a.kind === u.kind) || (a.id < b.id ? -1 : 1));
}
