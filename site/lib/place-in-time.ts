// The chapter, the area and the year of a record: what every record has, found from its edges, its dates, its place and
// its kin. The build of the site and the projection of the graph (tools/graph/project.ts) both ask here, so a record
// stands in the same chapter on its page and in the graph. This module needs no package of another author: the workflow
// that loads the graph installs none for it.
import { chapterForYear } from '../../tools/ingest/lib/chronology.ts';
import { middle } from './dates.ts';
import type { Area, R } from './store.ts';

// Classes that are part of the story (they appear in chapters, areas and crossings).
export const STORY_CLASSES = ['state', 'person', 'place', 'monument', 'object', 'event', 'work', 'topic', 'group', 'route'];
/** Whether the first and the last date of a record lie in two chapters. */
export function spansChapters(r: { start?: { y: number }; end?: { y: number } }): boolean {
  if (!r.start || !r.end) return false;
  return chapterForYear(r.start.y)?.id !== chapterForYear(r.end.y)?.id;
}
// Edges that pass a chapter or an area from one record to another when it has none of its own.
const KIN_TIME = ['under_state', 'in_reign_of', 'member_of', 'commissioned_by', 'founded_by', 'designed_by',
  'written_by', 'directed_by', 'composed_by', 'child_of', 'spouse_of', 'successor_of', 'part_of', 'held_office'];
const KIN_PLACE = ['located_in', 'found_at', 'occurred_at', 'made_in', 'minted_at', 'signed_at', 'born_in', 'buried_in', 'died_in', 'lived_in',
  'worked_in', 'part_of', 'founded_in', 'capital_of', 'seat_at', 'rose_in'];

/** The year that puts a record in time order: a person by the middle of the life, other records by their start. */
function timeYear(r: R): number | undefined {
  if (r.cls === 'person') {
    if (r.start && r.end) return Math.round((middle(r.start) + middle(r.end)) / 2);
    if (r.end) return middle(r.end) - 20;
    // "Born in the 20th century" is no reason to place a life after it.
    if (r.start) return middle(r.start) + (r.start.p === 'century' || r.start.p === 'millennium' ? 0 : 30);
    return undefined;
  }
  // "Before 1968" is the year in which a museum had the object, and not the age of the object.
  if (!r.start && r.end?.note === 'before' && r.end.y > 1800) return undefined;
  const d = r.start ?? r.end;
  return d && middle(d);
}

/**
 * Gives every record its year, its chapter and its area. `unitKey` is the key of `x` that names the administrative unit of a place. `unread` holds what
 * waits for its second reader (frames.ts): a place of it gives its area to the records that lie in it, as before.
 */
export function placeInTime(byId: Map<string, R>, areas: readonly Area[], unitKey: string | undefined, unread: ReadonlyMap<string, R> = new Map()): void {
  const all = [...byId.values()];
  const unitArea = new Map<string, string>();
  for (const area of areas) {
    for (const u of area.units) {
      if (unitArea.has(u)) throw new Error(`schema/areas.json: the unit ${u} belongs to two areas`);
      unitArea.set(u, area.id);
    }
  }
  if (unitArea.size && !unitKey) throw new Error('schema/areas.json names units: schema/admin.json must state "unit_key", the key of `x` that names the unit of a place');

  // Time: the chapter given by the record, else by its dates.
  for (const r of all) {
    r.ty = timeYear(r);
    if (r.cls === 'period') { r.chapter = r.id; continue; }
    const given = r.rel?.find((e) => e[0] === 'in_period')?.[1];
    if (given && byId.has(given)) { r.chapter = given; continue; }
    const dated = r.ty === undefined ? undefined : chapterForYear(r.ty)?.id;
    // A chapter that waits for its second reader (frames.ts) has no page, and no record stands in it.
    if (dated && byId.has(dated)) r.chapter = dated;
  }
  const edgesOf = (r: R): readonly (readonly [string, string, ...unknown[]])[] => (r.away ? [...(r.rel ?? []), ...r.away] : r.rel ?? []);
  // Place: the area given by the record, by its administrative unit, or by the place it lies in.
  const areaOf = (r: R, depth = 0): [string, R['areaBy']] | undefined => {
    if (r.area) return [r.area, r.areaBy];
    if (r.cls === 'area') return [r.id, 'given'];
    const given = r.rel?.find((e) => e[0] === 'in_area')?.[1];
    if (given && !unread.has(given)) return [given, 'given'];
    const unit = unitKey ? r.x?.[unitKey] : undefined;
    const byUnit = typeof unit === 'string' ? unitArea.get(unit) : undefined;
    if (byUnit) return [byUnit, 'unit'];
    if (depth > 6) return undefined;
    for (const e of edgesOf(r)) {
      if (e[0] !== 'located_in' && e[0] !== 'part_of') continue;
      const t = byId.get(e[1]) ?? unread.get(e[1]);
      if (!t || (t.cls !== 'place' && t.cls !== 'monument')) continue;
      const found = areaOf(t, depth + 1);
      if (found) return [found[0], 'place'];
    }
    return undefined;
  };
  for (const r of all) {
    if (r.cls !== 'place' && r.cls !== 'monument' && r.cls !== 'area') continue;
    const found = areaOf(r);
    if (found) { r.area = found[0]; r.areaBy = found[1]; }
  }
  // What a record has not, it may take from its kin: an object from its findspot, a person from the dynasty.
  for (let pass = 0; pass < 2; pass++) {
    for (const r of all) {
      if (!STORY_CLASSES.includes(r.cls)) continue;
      if (!r.chapter) {
        for (const e of r.rel ?? []) {
          if (!KIN_TIME.includes(e[0])) continue;
          const kin = byId.get(e[1]);
          // An office that lasted through more than one chapter ("sultan of the country") says nothing about the chapter
          // of one who held it, and a script of two thousand years nothing about one text in it.
          if (['held_office', 'part_of'].includes(e[0]) && kin && spansChapters(kin)) continue;
          const c = kin?.chapter;
          if (c) { r.chapter = c; break; }
        }
      }
      if (!r.area && r.cls !== 'place') {
        for (const e of edgesOf(r)) {
          if (!KIN_PLACE.includes(e[0])) continue;
          const away = unread.get(e[1]);
          const c = byId.get(e[1])?.area ?? (away && areaOf(away)?.[0]);
          if (c) { r.area = c; r.areaBy = 'kin'; break; }
        }
      }
    }
  }
}
