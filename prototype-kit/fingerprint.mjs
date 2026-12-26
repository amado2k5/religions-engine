#!/usr/bin/env node
// Compares the designs of the four religion museums with each other and with the ten designs already taken
// (registry/designs of museum-engine: Egypt, Morocco and the eight country museums). It reads site/design.json files.
//   node prototype-kit/fingerprint.mjs <design.json> … --taken <folder of registry designs>
// It reports: typefaces used twice; header words, move words and addresses used twice; grounds and second grounds
// nearer than 4 (CIEDE2000) and links nearer than 10 in the same theme; equal type numbers and corners; and the
// contrast of every text and interface colour on its ground (WCAG 2.2: 4.5 for text, 3 for interface parts).
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// ---------- colour ----------
const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
export function lab(h) {
  const [r, g, b] = hex(h).map(lin);
  let x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047, y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b, z = (0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883;
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  [x, y, z] = [f(x), f(y), f(z)];
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
export function deltaE(h1, h2) { // CIEDE2000
  const [L1, a1, b1] = lab(h1), [L2, a2, b2] = lab(h2), rad = Math.PI / 180;
  const C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2), Cb = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cb ** 7 / (Cb ** 7 + 25 ** 7)));
  const ap1 = (1 + G) * a1, ap2 = (1 + G) * a2, Cp1 = Math.hypot(ap1, b1), Cp2 = Math.hypot(ap2, b2);
  const hp = (b, a) => { if (!a && !b) return 0; const h = Math.atan2(b, a) / rad; return h < 0 ? h + 360 : h; };
  const h1p = hp(b1, ap1), h2p = hp(b2, ap2);
  const dL = L2 - L1, dC = Cp2 - Cp1;
  let dh = h2p - h1p; if (Cp1 * Cp2 === 0) dh = 0; else if (dh > 180) dh -= 360; else if (dh < -180) dh += 360;
  const dH = 2 * Math.sqrt(Cp1 * Cp2) * Math.sin((dh / 2) * rad);
  const Lb = (L1 + L2) / 2, Cpb = (Cp1 + Cp2) / 2;
  let hb = h1p + h2p; if (Cp1 * Cp2 !== 0) hb = Math.abs(h1p - h2p) <= 180 ? hb / 2 : (hb + (hb < 360 ? 360 : -360)) / 2;
  const T = 1 - 0.17 * Math.cos((hb - 30) * rad) + 0.24 * Math.cos(2 * hb * rad) + 0.32 * Math.cos((3 * hb + 6) * rad) - 0.2 * Math.cos((4 * hb - 63) * rad);
  const dTh = 30 * Math.exp(-(((hb - 275) / 25) ** 2)), Rc = 2 * Math.sqrt(Cpb ** 7 / (Cpb ** 7 + 25 ** 7));
  const Sl = 1 + (0.015 * (Lb - 50) ** 2) / Math.sqrt(20 + (Lb - 50) ** 2), Sc = 1 + 0.045 * Cpb, Sh = 1 + 0.015 * Cpb * T, Rt = -Math.sin(2 * dTh * rad) * Rc;
  return Math.sqrt((dL / Sl) ** 2 + (dC / Sc) ** 2 + (dH / Sh) ** 2 + Rt * (dC / Sc) * (dH / Sh));
}
export function contrast(h1, h2) { const l = (h) => { const [r, g, b] = hex(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }; const a = l(h1), b = l(h2); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); }

// ---------- reading ----------
const args = process.argv.slice(2), ti = args.indexOf('--taken');
const takenDir = ti >= 0 ? args[ti + 1] : null;
const mine = args.filter((a, i) => a.endsWith('.json') && i !== ti + 1).map((f) => ({ ...JSON.parse(readFileSync(f, 'utf8')), _mine: true }));
const taken = takenDir ? readdirSync(takenDir).filter((f) => f.endsWith('.json') && f !== 'rulings.json' && !f.startsWith('._')).map((f) => JSON.parse(readFileSync(join(takenDir, f), 'utf8'))) : [];
const all = [...mine, ...taken];
const faults = [], notes = [];
const faces = (d) => [d.faces?.reading, d.faces?.interface, ...(d.faces?.arabic || []), ...(d.faces?.voice || [])].flat().filter(Boolean);
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
// Plain nouns for a class may repeat (the ruling of the eight): they are the English names of what stands behind a door.
const PLAIN = new Set(['people', 'places', 'things', 'texts', 'peoples', 'stories', 'writing']);

for (const a of mine) for (const b of all) {
  if (a === b || (b._mine && mine.indexOf(b) < mine.indexOf(a))) continue;
  const pair = `${a.museum} / ${b.museum}`;
  for (const f of new Set(faces(a).map(norm))) if (faces(b).map(norm).includes(f)) faults.push(`${pair}: the typeface ${f} is in both`);
  const wa = [...(a.header || []), ...(a.moves || [])].map(norm), wb = [...(b.header || []), ...(b.moves || [])].map(norm);
  for (const w of new Set(wa)) if (wb.includes(w) && !PLAIN.has(w)) faults.push(`${pair}: the word "${w}" is in both headers or move words`);
  const addr = (d) => [...(d.own || []), d.lists, d.graph].flat().filter(Boolean).map((s) => String(s).split('/').filter((p) => p && !p.startsWith('<'))[0]).filter(Boolean);
  for (const w of new Set(addr(a))) if (addr(b).includes(w)) faults.push(`${pair}: the address /${w}/ is in both`);
  if (a.field && b.field && norm(JSON.stringify(a.field)) === norm(JSON.stringify(b.field))) faults.push(`${pair}: the same words in the search field`);
  if (a.words?.kept && b.words?.kept && norm(a.words.kept) === norm(b.words.kept)) faults.push(`${pair}: the same caption for where a thing is kept`);
  const same = (x, y) => typeof x === 'number' && typeof y === 'number' && Math.abs(x - y) <= 0.02 * Math.max(Math.abs(x), Math.abs(y));
  if (a.type && b.type && same(a.type.base, b.type.base) && same(a.type.scale, b.type.scale) && same(a.type.measure, b.type.measure) && same(a.type.leading, b.type.leading)) faults.push(`${pair}: the same type numbers`);
  if (a.radius && b.radius && JSON.stringify(Object.values(a.radius)) === JSON.stringify(Object.values(b.radius))) faults.push(`${pair}: the same corners`);
  for (const th of ['light', 'dark']) {
    const A = a.themes?.[th], B = b.themes?.[th]; if (!A || !B) continue;
    const g2 = (T) => T.tokens?.ground2 || T.surfaces?.find((s) => s.name === 'ground2')?.ground;
    const rows = [['ground', A.ground, B.ground, 4], ['second ground', g2(A), g2(B), 4], ['link', A.link, B.link, 10]];
    for (const [name, x, y, min] of rows) { if (!x || !y) continue; const d = deltaE(x, y); if (d < min) faults.push(`${pair}: ${th} ${name} ${x} and ${y} are ${d.toFixed(1)} apart (under ${min})`); }
  }
}
// contrast of each of my designs
for (const d of mine) for (const th of ['light', 'dark']) for (const s of d.themes?.[th]?.surfaces || []) {
  for (const c of s.text || []) { const r = contrast(c, s.ground); if (r < 4.5) faults.push(`${d.museum}: ${th} text ${c} on ${s.name} ${s.ground} has contrast ${r.toFixed(2)} (under 4.5)`); }
  for (const c of s.ui || []) { const r = contrast(c, s.ground); if (r < 3) faults.push(`${d.museum}: ${th} interface colour ${c} on ${s.name} ${s.ground} has contrast ${r.toFixed(2)} (under 3)`); }
}
// the nearest neighbour of each of my colours, for the record
for (const d of mine) for (const th of ['light', 'dark']) for (const k of ['ground', 'link']) {
  const x = d.themes?.[th]?.[k]; if (!x) continue;
  const near = all.filter((o) => o !== d && o.themes?.[th]?.[k]).map((o) => [deltaE(x, o.themes[th][k]), o.museum]).sort((p, q) => p[0] - q[0])[0];
  if (near) notes.push(`${d.museum} ${th} ${k} ${x}: nearest is ${near[1]} at ${near[0].toFixed(1)}`);
}
console.log(`${mine.length} designs compared with ${taken.length} taken`);
for (const n of notes) console.log('  ' + n);
for (const f of faults) console.log('FAULT ' + f);
console.log(faults.length ? `${faults.length} faults` : 'no fault');
if (!mine.length) { console.log('NOTHING WAS READ: this is no pass'); process.exit(1); }
process.exit(faults.length ? 1 : 0);
