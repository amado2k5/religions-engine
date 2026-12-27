// The well-known subjects of the country (schema/gaps.json): each is a record of the museum, or a written reason says why it is not.
//
// An entity whose type is in no table is left out without a word. In this way a museum can lack the money of its country,
// a weapon that every book shows, or a figure that every child knows. Two things stop that. The ingest stops when the stored
// copy holds a subject of the country that many languages write about, with no class and no reason. The check `gaps`
// (tools/check/gaps.ts) fails when a subject of the list has lost its record.
import { join } from 'node:path';
import { belongFile } from './belong.ts';
import type { LostRow } from './reports.ts';
import { ids, type WdEntity } from './wd.ts';
import { museumSchema } from '../../lib/schema.ts';

export type Gaps = {
  about: string;
  /** The Wikidata id, the name, and the record. A fourth field says why the record does not carry the Wikidata id. */
  subjects: string[][];
  /** The Wikidata id, the name, and the reason why the museum has no record of it. */
  left: string[][];
  /** The must-have list: every subject that the museum is to hold, before it has a record. */
  wanted?: Wanted[];
};
/** One subject of the must-have list. `has`: the records that answer it. `left`: why the museum will not have it. */
export type Wanted = { id: string; under: string; name: string; has?: string[]; left?: string };
export const gapsFile = (): Gaps => museumSchema<Gaps>('gaps');

/** Articles in this many languages, or more: many people know the subject. */
export const WELL_KNOWN = 20;
/** The country and what the source calls it in other times: the list `country` of schema/belong.json. */
const homeIds = (): Set<string> => new Set(belongFile().country.map((r) => r[0]!));
/** The country, the country of origin, the culture, the seat: what the source says of a subject of the country. */
const TIES = ['P17', 'P495', 'P2596', 'P159'];
/** `home` are the Wikidata ids of the country; without it the list of schema/belong.json is read. */
export const isWellKnown = (e: WdEntity, home: { has(q: string): boolean } = homeIds()): boolean =>
  e.nsl >= WELL_KNOWN && TIES.some((p) => ids(e, p).some((q) => home.has(q)));

/** The well-known subjects that no table gives a class, and that the list does not know. */
export function gapReader(gaps: Pick<Gaps, 'left'>, home: { has(q: string): boolean } = homeIds()): { meet: (e: WdEntity) => void; unknown: () => string[] } {
  const left = new Set(gaps.left.map((r) => r[0]!));
  const news: string[] = [];
  return {
    meet: (e) => { if (isWellKnown(e, home) && !left.has(e.q)) news.push(`${e.q} ${e.en ?? ''} (${e.nsl} languages): ${e.den ?? ''}`); },
    unknown: () => news,
  };
}

/** What a record of today is to a Wikidata id: the id that it carries, or the ids that a table joins to it. */
export type RecordKeys = { ids: Set<string>; byWikidata: Map<string, string>; joined: Map<string, string> };

/** The problems of the list. Pure, for the test. */
export function gapProblems(gaps: Gaps, recs: RecordKeys): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const r of [...gaps.subjects, ...gaps.left]) {
    const [q, name] = r;
    if (!/^Q\d+$/.test(q ?? '') || !name?.trim()) out.push(`${r.join(' | ')}: a row has a Wikidata id and a name`);
    if (seen.has(q!)) out.push(`${q} ${name}: two rows`);
    seen.add(q!);
  }
  for (const [q, name, id, why] of gaps.subjects) {
    // `lostSubjects` says it: no name of such a subject is printed.
    if (!recs.ids.has(id ?? '')) continue;
    if (recs.byWikidata.get(q!) !== id && recs.joined.get(q!) !== id && !why?.trim()) out.push(`${q} ${name}: the record ${id} does not carry this Wikidata id, and no table joins the two`);
  }
  for (const [q, name, why] of gaps.left) {
    if ((why ?? '').trim().length < 12) out.push(`${q} ${name}: no reason`);
    const id = recs.byWikidata.get(q!) ?? recs.joined.get(q!);
    if (id) out.push(`${q} ${name}: the list says that it is left out, and ${id} is its record`);
  }
  return out;
}

/** The problems of the must-have list. What stands in `has` and is not there is counted and not named: a private list can be why it is gone. Pure. */
export function wantedProblems(wanted: readonly Wanted[], ids: { has(id: string): boolean }): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const w of wanted) {
    if (!/^[a-z0-9]+(?:[-/][a-z0-9]+)*$/.test(w.id ?? '') || !w.under?.trim() || !w.name?.trim()) out.push(`${w.id}: a wanted subject has an id in small letters, "under" and a name`);
    if (seen.has(w.id)) out.push(`${w.id}: two wanted subjects have this id`);
    seen.add(w.id);
    if (w.left !== undefined && w.left.trim().length < 12) out.push(`${w.id}: "left" states a reason`);
    if (w.left !== undefined && w.has?.length) out.push(`${w.id}: it has records and is left out`);
    const gone = (w.has ?? []).filter((id) => !ids.has(id)).length;
    if (gone) out.push(`${w.id}: ${gone} of its ${w.has!.length} record(s) are not there`);
  }
  return out;
}
/** The wanted subjects that have neither a record nor a reason. */
export const openWanted = (wanted: readonly Wanted[]): Wanted[] => wanted.filter((w) => !w.has?.length && w.left === undefined);

/** The rows of `subjects` whose record is gone. A well-known subject keeps its record; when it must go, its row goes to "left", with the reason. Pure. */
export const lostSubjects = (gaps: Gaps, recs: RecordKeys): LostRow[] => gaps.subjects.filter((r) => !recs.ids.has(r[2] ?? '')).map(([q, name, id]) => ({ file: 'schema/gaps.json', row: `${q} ${name}: there is no record ${id}. A well-known subject keeps its record; when it must go, write the reason in "left"` }));
