// Draws land from Natural Earth GeoJSON (public domain) as SVG paths, at build time.
// Coordinates are always [longitude, latitude], as GeoJSON has them; a place is { lat, lon } by name, never by position.
import { readFileSync } from 'node:fs';

const D = Math.PI / 180;

// ---------- projections: each returns [x, y] in a unit box, x to the right, y downwards ----------
export const projections = {
  /** Equal Earth (Šavrič, Patterson, Jenny 2018): equal-area, so that no continent is drawn larger than it is. */
  equalEarth(lon, lat) {
    const A1 = 1.340264, A2 = -0.081106, A3 = 0.000893, A4 = 0.003796, M = Math.sqrt(3) / 2;
    const th = Math.asin(M * Math.sin(lat * D)), t2 = th * th, t6 = t2 * t2 * t2;
    const x = (lon * D * Math.cos(th)) / (M * (A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2)));
    const y = th * (A1 + A2 * t2 + t6 * (A3 + A4 * t2));
    return [x, -y];
  },
  /** Miller cylindrical: straight meridians and parallels, the north less stretched than in Mercator. */
  miller(lon, lat) {
    return [lon * D, -1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * lat * D))];
  },
  /** Plate carrée: degrees as they are. */
  plateCarree(lon, lat) { return [lon * D, -lat * D]; },
  /** Natural Earth projection (Patterson 2012), a compromise for world maps. */
  naturalEarth(lon, lat) {
    const p = lat * D, p2 = p * p, p4 = p2 * p2;
    return [lon * D * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4))),
      -p * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4)))];
  },
};

// ---------- geometry ----------
/** Cuts a ring at a meridian and returns the pieces on each side (Sutherland–Hodgman against one line). */
function clipLon(ring, cut, keepEast) {
  const inside = (p) => (keepEast ? p[0] >= cut : p[0] <= cut);
  const cross = (a, b) => { const f = (cut - a[0]) / (b[0] - a[0]); return [cut, a[1] + f * (b[1] - a[1])]; };
  const res = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    if (inside(a)) { res.push(a); if (!inside(b)) res.push(cross(a, b)); } else if (inside(b)) res.push(cross(a, b));
  }
  return res.length >= 3 ? res : null;
}
/** Douglas–Peucker, on projected points. */
function simplify(pts, tol) {
  if (pts.length < 5 || !tol) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); let max = 0, idx = -1;
    const [ax, ay] = pts[a], [bx, by] = pts[b], dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1e-12;
    for (let i = a + 1; i < b; i++) { const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / len; if (d > max) { max = d; idx = i; } }
    if (max > tol && idx > 0) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

/**
 * Makes a drawer for one map: a projection, a central meridian, and a window in degrees.
 * opts: { projection, lon0, bounds: [west, south, east, north] (east may exceed 180), width }
 */
export function mapper({ projection = 'equalEarth', lon0 = 0, bounds = [-180, -60, 180, 85], width = 1000 }) {
  const proj = projections[projection];
  const cut = lon0 - 180; // the meridian opposite the centre: land is cut there
  const rel = (lon) => { let l = lon - lon0; while (l < -180) l += 360; while (l >= 180) l -= 360; return l; };
  const [w, s, e, n] = bounds;
  // the window, measured along the central parallel and meridian
  const xs = [], ys = [];
  for (let la = s; la <= n; la += (n - s) / 40) for (const lo of [w, e]) { const [x, y] = proj(lo - lon0, la); xs.push(x); ys.push(y); }
  for (let lo = w; lo <= e; lo += (e - w) / 40) for (const la of [s, n]) { const [x, y] = proj(lo - lon0, la); xs.push(x); ys.push(y); }
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const k = width / (x1 - x0), height = Math.round((y1 - y0) * k);
  const pt = (lon, lat) => { const [x, y] = proj(rel(lon), lat); return [(x - x0) * k, (y - y0) * k]; };
  const r1 = (v) => Math.round(v * 10) / 10;

  function ringPath(ring, tol) {
    // bring every longitude into the window of this map, cutting at the opposite meridian
    const shifted = ring.map(([lo, la]) => [lo, la]);
    const pieces = [];
    const c = ((cut + 180) % 360 + 360) % 360 - 180; // cut, in [-180, 180)
    if (c > -179.9 && c < 179.9) {
      const east = clipLon(shifted, c, true), west = clipLon(shifted, c, false);
      if (east) pieces.push(east.map(([lo, la]) => [lo === c ? c + 1e-6 : lo, la]));
      if (west) pieces.push(west.map(([lo, la]) => [lo === c ? c - 1e-6 : lo, la]));
    } else pieces.push(shifted);
    let d = '';
    for (const piece of pieces) {
      let pts = piece.map(([lo, la]) => pt(lo, Math.max(-89.5, Math.min(89.5, la))));
      pts = simplify(pts, tol);
      if (pts.length < 3) continue;
      // drop pieces wholly outside the window
      if (pts.every(([x, y]) => x < -5 || x > width + 5 || y < -5 || y > height + 5)) continue;
      d += 'M' + pts.map(([x, y]) => r1(x) + ' ' + r1(y)).join('L') + 'Z';
    }
    return d;
  }
  function geoPath(geometry, tol = 0.6) {
    const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.type === 'MultiPolygon' ? geometry.coordinates : [];
    return polys.map((poly) => poly.map((ring) => ringPath(ring.slice(0, -1), tol)).join('')).join('');
  }
  /** The outline of the whole projected world (for the sea), and a graticule. */
  function graticule(step = 30) {
    let d = '';
    for (let lo = Math.ceil(w / step) * step; lo <= e; lo += step) { d += 'M' + range(s, n, 2).map((la) => pt(lo, la).map(r1).join(' ')).join('L'); }
    for (let la = Math.ceil(s / step) * step; la <= n; la += step) { d += 'M' + range(w, e, 2).map((lo) => pt(lo === e ? e - 1e-4 : lo, la).map(r1).join(' ')).join('L'); }
    return d;
  }
  const range = (a, b, st) => { const r = []; for (let v = a; v < b; v += st) r.push(v); r.push(b); return r; };
  return { width, height, pt: (place) => pt(place.lon, place.lat).map(r1), geoPath, graticule };
}

/** Reads a Natural Earth GeoJSON file and returns one path for all land. */
export function landPath(file, m, tol) {
  const gj = JSON.parse(readFileSync(file, 'utf8'));
  return gj.features.map((f) => m.geoPath(f.geometry, tol)).join('');
}
