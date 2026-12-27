// check:positions. A place on the wrong side of the country looks like any other point on a map. Four tests:
//
// - every position lies inside the frame of the map (`map.frame` of museum.json); a record that lies abroad is named in
//   `map.outside`;
// - latitude and longitude are not exchanged: a point that is inside the frame only the other way round says so;
// - two known pairs, one for each direction (`map.known`), lie as everybody knows they do: a whole file with exchanged
//   columns passes every other test when the frame is near the diagonal;
// - no heap of unrelated records on one identical point: that is the middle of a region that a source gave for want of a
//   better one. How many records may share a point without a tie is the museum's number (`floors.same_point`).
import { config, type MuseumConfig } from '../lib/config.mjs';
import { floorNumber } from '../lib/floors.ts';
import type { Rec } from '../ingest/lib/types.ts';
import { records, type Check, type Problem } from './lib.ts';

type Frame = [number, number, number, number];
export type Placed = Pick<Rec, 'id' | 'geo' | 'rel'>;
const inside = ([w, s, e, n]: Frame, lat: number, lon: number): boolean => lat >= s && lat <= n && lon >= w && lon <= e;

/** What is wrong with one position, or nothing. */
export function positionFault(geo: readonly [number, number], frame: Frame): string | undefined {
  const [lat, lon] = geo;
  if (inside(frame, lat, lon)) return undefined;
  if (inside(frame, lon, lat)) return `latitude and longitude are exchanged: [${lat}, ${lon}] is inside the map the other way round`;
  return `[${lat}, ${lon}] is outside the frame of the map; correct it, or name the record under map.outside of museum.json when it lies abroad`;
}

/** The two known pairs, one for each direction. */
export function knownFaults(known: MuseumConfig['map']['known'], at: (id: string) => readonly [number, number] | undefined): string[] {
  const out: string[] = [];
  for (const [key, axis, words] of [['north_of', 0, 'north of'], ['east_of', 1, 'east of']] as const) {
    const pair = known?.[key];
    if (!pair) { out.push(`map.known.${key} must name two places of which the first lies ${words} the second`); continue; }
    const [a, b] = [at(pair[0]), at(pair[1])];
    if (!a || !b) out.push(`map.known.${key}: ${!a ? pair[0] : pair[1]} has no position`);
    else if (!(a[axis] > b[axis])) out.push(`${pair[0]} must lie ${words} ${pair[1]}, and the records say ${a[axis]} and ${b[axis]}: the columns of a source may be exchanged`);
  }
  return out;
}

/** The points that more than `most` records without a tie to each other share. Records with a tie count once. */
export function heaps(list: readonly Placed[], most: number): { geo: string; ids: string[] }[] {
  const by = new Map<string, Placed[]>();
  for (const r of list) if (r.geo) { const k = r.geo.join(', '); by.set(k, [...(by.get(k) ?? []), r]); }
  const out: { geo: string; ids: string[] }[] = [];
  for (const [geo, here] of by) {
    if (here.length <= most) continue;
    const root = new Map(here.map((r) => [r.id, r.id]));
    const find = (id: string): string => { let x = id; while (root.get(x) !== x) x = root.get(x)!; return x; };
    for (const r of here) for (const e of r.rel ?? []) if (root.has(e[1])) root.set(find(r.id), find(e[1]));
    const groups = new Set(here.map((r) => find(r.id)));
    if (groups.size > most) out.push({ geo, ids: here.map((r) => r.id).sort() });
  }
  return out;
}

export const positionsCheck: Check = {
  name: 'positions',
  about: 'every position lies inside the map, the right way round, and no heap of unrelated records stands on one point',
  run() {
    const problems: Problem[] = [];
    const { map } = config();
    const outside = new Set(map.outside ?? []);
    const placed: Placed[] = [];
    const at = new Map<string, readonly [number, number]>();
    for (const { file, line, rec } of records()) {
      const points: [number, number][] = [...(rec.geo ? [rec.geo as [number, number]] : []), ...(rec.stops ?? []).flatMap((s) => ('geo' in s && s.geo ? [s.geo as [number, number]] : []))];
      if (rec.geo) { at.set(rec.id, rec.geo as [number, number]); if (!rec.id.startsWith('holder/')) placed.push(rec); }
      // A holder keeps the objects of the country and can stand anywhere in the world.
      if (rec.id.startsWith('holder/') || outside.has(rec.id)) continue;
      for (const geo of points) { const fault = positionFault(geo, map.frame); if (fault) problems.push({ file, line, message: `${rec.id}: ${fault}` }); }
    }
    for (const id of outside) if (!at.has(id)) problems.push({ file: 'museum.json', message: `map.outside names ${id}, which is no record with a position` });
    for (const message of knownFaults(map.known, (id) => at.get(id))) problems.push({ file: 'museum.json', message });
    const most = floorNumber('same_point', 'how many records without a tie to each other may stand on one identical point');
    for (const { geo, ids } of heaps(placed, most)) problems.push({ file: 'data/', message: `${ids.length} records stand on the one point [${geo}]: ${ids.slice(0, 5).join(', ')}${ids.length > 5 ? ', …' : ''}` });
    return problems;
  },
};
