// Compares the eight site/design.json files pair by pair. Prints every value that two museums share.
import { readFileSync } from 'node:fs';
const dir = process.argv[2]; const M = ['turkey','iraq','syria','indonesia','pakistan','yemen','sudan','algeria'];
const D = Object.fromEntries(M.map(m => [m, JSON.parse(readFileSync(`${dir}/${m}/design.json`))]));
const sets = d => ({
  'header word': d.header, 'move word': d.moves, 'own address': d.own.map(a => a.split('/')[1]), 'list address': [d.lists], 'graph address': [d.graph], 'field words': [d.field],
  'reading face': [d.faces.reading], 'interface face': [d.faces.interface], 'Arabic-script face': d.faces.arabic,
  'light ground': [d.themes.light.ground], 'dark ground': [d.themes.dark.ground], 'light link': [d.themes.light.link], 'dark link': [d.themes.dark.link],
  'layout kind': [d.layout.kind], 'movement': Object.values(d.motion).map(v => `${v.ms} ms ${v.easing}`),
  'type': [`${d.type.base}/${d.type.scale}/${d.type.measure}/${d.type.leading}`], 'caption of the holder': typeof d.words.kept === 'string' ? [d.words.kept] : Object.values(d.words.kept), 'large-screen sizes': [Object.values(d.type.steps).join('/')], 'ring on the accent': Object.values(d.themes).map(t => t.tokens.focus_on_accent),
  'corners': [`${d.radius.control}/${d.radius.panel}/${d.radius.figure}`],
});
let n = 0; const rows = [];
for (let i = 0; i < M.length; i++) for (let j = i + 1; j < M.length; j++) {
  const a = sets(D[M[i]]), b = sets(D[M[j]]);
  for (const k of Object.keys(a)) for (const v of a[k]) if (b[k].includes(v)) {
    // a face used for two roles inside one museum is not a collision; the same face in two museums is
    n++; rows.push(`${k}: "${v}" in ${M[i]} and ${M[j]}`);
  }
}
// colour distance between grounds and links (CIE76 on sRGB->Lab), to catch near-twins
const lab = h => { let [r,g,b] = [1,3,5].map(i => parseInt(h.slice(i,i+2),16)/255).map(v => v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);
  let x=(r*0.4124+g*0.3576+b*0.1805)/0.95047, y=r*0.2126+g*0.7152+b*0.0722, z=(r*0.0193+g*0.1192+b*0.9505)/1.08883;
  const f=t=>t>0.008856?Math.cbrt(t):7.787*t+16/116; return [116*f(y)-16, 500*(f(x)-f(y)), 200*(f(y)-f(z))]; };
const dE = (p,q) => Math.hypot(...lab(p).map((v,i)=>v-lab(q)[i]));
for (const key of ['ground','link']) for (const th of ['light','dark']) for (let i = 0; i < M.length; i++) for (let j = i + 1; j < M.length; j++) {
  const p = D[M[i]].themes[th][key], q = D[M[j]].themes[th][key], d = dE(p, q);
  if (d < (key === 'ground' ? 4 : 12)) rows.push(`near ${th} ${key}: ${M[i]} ${p} and ${M[j]} ${q} (distance ${d.toFixed(1)})`);
}
console.log(rows.join('\n')); console.log(`${rows.length} shared or near values`);
