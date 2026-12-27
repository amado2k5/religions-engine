// The map of the places of a museum. It is an addition to a list that stands on the same page, never the only way to a place. No borders of states and no
// areas are drawn. Land: Natural Earth 1:110 million, public domain (site/design/land-110m.json). The museum chooses the projection and the look.
import { landPath, mapper, type MapperOpts } from '../../prototype-kit/map.mjs';
import { hasPage } from '../lib/floor.ts';
import { h, type Raw } from '../lib/html.ts';
import { byImportance, type R, type Store } from '../lib/store.ts';

const LAND = new URL('./land-110m.json', import.meta.url);
export type MapOpts = MapperOpts & {
  /** How finely the coast is drawn; a larger number gives a smaller page. */
  tol?: number; graticule?: number;
  /** The words of the three buttons. */
  words?: { closer: string; farther: string; whole: string };
  /** What the map shows, for a visitor who hears it. */
  label: string;
};

/** The six places of a name beside its mark. The stylesheet of the museum gives each its distance (`.p0` to `.p5`: --dx and --dy), so that it holds at every closeness. */
export const SIDES = [['start', 8, 4], ['end', -8, 4], ['start', 6, -6], ['start', 6, 14], ['end', -6, -6], ['end', -6, 14]] as const;
/** Names that would touch another name or mark are left out of the drawing: the list has them all, and a mark says its name to a reader. */
export function placeNames(points: readonly { label: string; x: number; y: number }[], width: number): (number | undefined)[] {
  const boxes: [number, number, number, number][] = points.map((p) => [p.x - 5, p.y - 5, p.x + 5, p.y + 5]);
  return points.map((p, i) => {
    const w = p.label.length * 6.2;
    for (const [n, [side, dx, dy]] of SIDES.entries()) {
      const x0 = side === 'start' ? p.x + dx : p.x + dx - w;
      const box: [number, number, number, number] = [x0, p.y + dy - 10, x0 + w, p.y + dy + 3];
      if (box[0] < 0 || box[2] > width) continue;
      if (boxes.some((b, k) => k !== i && b[0] < box[2] && b[2] > box[0] && b[1] < box[3] && b[3] > box[1])) continue;
      boxes.push(box);
      return n;
    }
    return undefined;
  });
}

/** The drawing with its buttons, for a museum to set into a `data-ui="map"` part with the list. Nothing when no place has a sure position. */
export function placeMap(store: Store, places: readonly R[], o: MapOpts): Raw | '' {
  const m = mapper(o);
  const inside = places.filter((r) => r.geo && hasPage(store, r)).sort(byImportance).flatMap((r) => {
    const [x, y] = m.pt({ lat: r.geo![0], lon: r.geo![1] });
    return x >= 0 && y >= 0 && x <= m.width && y <= m.height ? [{ r, label: r.label, x, y }] : [];
  });
  if (!inside.length) return '';
  const names = placeNames(inside, m.width);
    const w = o.words ?? { closer: 'Closer', farther: 'Farther', whole: 'Whole map' };
  return h`<svg viewBox="0 0 ${m.width} ${m.height}" role="img" aria-label="${o.label}">${o.graticule ? h`<path class="grat" d="${m.graticule(o.graticule)}"/>` : ''}<path class="land" d="${landPath(LAND, m, o.tol ?? 0.6)}"/>${
    // The list on the page has the same places as links. A mark is therefore no second stop of the keyboard: ui/map.js opens its page when it is chosen.
    inside.map((k, i) => { const n = names[i]; return h`<g class="pl" data-place="${k.r.slug}" data-href="${k.r.url}"><circle cx="${k.x}" cy="${k.y}" r="4.5"/>${n === undefined ? '' : h`<text class="p${n}" x="${k.x}" y="${k.y}" text-anchor="${SIDES[n]![0]}">${k.label}</text>`}</g>`; })}</svg>
<div class="tools" data-map-tools hidden><button type="button" data-zoom="in">${w.closer}</button><button type="button" data-zoom="out">${w.farther}</button><button type="button" data-zoom="reset">${w.whole}</button></div>`;
}
export const landCredit = 'Land: Natural Earth, 1:110 million, public domain.';
