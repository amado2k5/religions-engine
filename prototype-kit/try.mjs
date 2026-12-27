#!/usr/bin/env node
// Opens every page of a running prototype and measures what an eye or a word cannot settle.
//   TOOLS=/path/to/node_modules node prototype-kit/try.mjs http://localhost:4101 [--only sizes|axe|noscript|keys|spacing]
// BROWSER may name the browser to start. TOOLS is a folder that holds playwright-core and axe-core; nothing is installed here. Ends with one JSON line of counts.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const req = createRequire(process.env.TOOLS + '/x.js'); const { chromium } = req('playwright-core'); const AXE = readFileSync(req.resolve('axe-core/axe.min.js'), 'utf8');
const base = process.argv[2].replace(/\/$/, ''), only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
const run = (n) => !only || only === n;
const SIZES = [[320, 640], [360, 740], [740, 360], [844, 390], [768, 1024], [1280, 800], [1920, 1080], [3840, 2160]];
const b = await chromium.launch(process.env.BROWSER ? { executablePath: process.env.BROWSER } : {}); const faults = new Map(); const add = (kind, page, what) => { const k = kind + ' | ' + what; if (!faults.has(k)) faults.set(k, new Set()); faults.get(k).add(page); };
const count = { pages: 0, sizes: 0, axe: 0, noscript: 0, keys: 0, spacing: 0, bytesMax: 0 };
// every address, by following links from the first page
const seen = new Set(['/']); const todo = ['/']; { const c = await b.newContext(); const p = await c.newPage();
  while (todo.length) { const u = todo.shift(); const r = await p.goto(base + u, { waitUntil: 'domcontentloaded' }); if (r.status() !== 200) add('dead', u, 'answers ' + r.status());
    for (const h of await p.$$eval('a[href^="/"]', (A) => A.map((a) => a.getAttribute('href').split('#')[0].split('?')[0]))) if (h && !seen.has(h) && !/\.\w+$/.test(h)) { seen.add(h); todo.push(h); } } await c.close(); }
const pages = [...seen, '/404.html']; count.pages = pages.length;
async function each(opts, fn) { const q = [...pages]; await Promise.all([0, 1, 2].map(async () => { const c = await b.newContext(opts); const p = await c.newPage();
  let cur = ''; p.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) add('other host', cur, new URL(r.url()).host); });
  p.on('pageerror', (e) => add('script error', cur, e.message.slice(0, 120)));
  while (q.length) { cur = q.shift(); await p.goto(base + cur, { waitUntil: 'load' }); await fn(p, cur, c); } await c.close(); })); }

const WIDE = () => { const D = document.documentElement, W = D.clientWidth; if (D.scrollWidth <= W + 1) return null; let worst = '?', m = W + 1;
  for (const e of document.querySelectorAll('body *')) { const x = e.getBoundingClientRect(); if (x.right <= m || !x.width) continue; let q = e.parentElement, inside = false; while (q && q !== document.body) { if (getComputedStyle(q).overflowX !== 'visible') { inside = true; break; } q = q.parentElement; } if (!inside) { m = x.right; worst = e.tagName.toLowerCase() + '.' + (e.className.baseVal ?? e.className) + ' ' + (e.textContent || '').trim().slice(0, 24); } } return worst; };
if (run('sizes')) await each({ reducedMotion: 'reduce' }, async (p, u) => { for (const [w, h] of SIZES) { await p.setViewportSize({ width: w, height: h }); count.sizes++;
  const wide = await p.evaluate(WIDE); if (wide) add('wider than the screen', `${u} at ${w}`, wide);
  const r = await p.evaluate(() => {
    const anim = [...document.querySelectorAll('*')].filter((e) => { const s = getComputedStyle(e); return parseFloat(s.animationDuration) > 0.01 || parseFloat(s.transitionDuration) > 0.01; }).length;
    return { anim }; });
  if (r.anim) add('moves with reduced motion', u, 'an element'); } });

if (run('axe')) for (const [theme, w] of [['light', 1280], ['dark', 1280], ['light', 360]]) await each({ colorScheme: theme, viewport: { width: w, height: 900 } }, async (p, u) => { count.axe++; await p.evaluate(AXE);
  const r = await p.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] }));
  for (const v of r.violations) add(`axe ${v.impact}`, `${u} ${theme} ${w}`, `${v.id}: ${v.nodes[0].target.join(' ').slice(0, 90)}`); });

if (run('noscript')) { const full = new Map(); await each({}, async (p, u) => full.set(u, await p.evaluate(() => document.querySelector('main').innerText.replace(/\s+/g, '').length)));
  await each({ javaScriptEnabled: false }, async (p, u) => { count.noscript++; const r = await p.locator('main').innerText(); const n = r.replace(/\s+/g, '').length; if (!(await p.locator('h1').count())) add('without scripts', u, 'no h1'); if (n < full.get(u) * 0.95) add('without scripts', u, `text is ${Math.round(100 * n / full.get(u))}% of the page with scripts`); }); }

if (run('keys')) await each({ reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } }, async (p, u) => { count.keys++; const N = await p.evaluate(() => [...document.querySelectorAll('a[href],button,input,select,summary,audio[controls],[tabindex="0"]')].filter((e) => e.checkVisibility({ checkVisibilityCSS: true }) && !e.disabled).length);
  let last = null; for (let i = 0; i < Math.min(N, 45); i++) { await p.keyboard.press('Tab'); const r = await p.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const s = getComputedStyle(e), x = e.getBoundingClientRect(); const f = e.closest('form'), fs = f && getComputedStyle(f); const g = e.querySelector('circle'); const gs = g && getComputedStyle(g);
      return { n: e.tagName + (e.className.baseVal ?? e.className) + (e.textContent || '').slice(0, 30), ring: (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2) || !!(fs && fs.outlineStyle !== 'none' && parseFloat(fs.outlineWidth) >= 2) || !!(gs && gs.stroke !== 'none'), seen: x.bottom > 0 && x.top < innerHeight, w: x.width, h: x.height }; });
    if (!r) break; if (!r.ring) add('focus not visible', u, r.n.slice(0, 60)); if (!r.seen) add('focus outside the screen', u, r.n.slice(0, 60)); if (r.n === last && N > 2) add('focus stays', u, r.n.slice(0, 60)); last = r.n + i; } });

if (run('spacing')) await each({ viewport: { width: 360, height: 740 } }, async (p, u) => { count.spacing++; await p.addStyleTag({ content: '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}' });
  const w = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); if (w > 1) add('wide with text spacing', u, 'more than the screen');
  for (const [vw, size] of [[1280, 200], [360, 150]]) { await p.setViewportSize({ width: vw, height: 800 }); await p.goto(base + u); await p.addStyleTag({ content: `html{font-size:${size}%!important}` });
    const r = await p.evaluate(WIDE);
    if (r) add(`wide with text at ${size}%`, `${u} at ${vw}`, r); } });
await b.close();
for (const [k, s] of [...faults].sort()) console.log(`${k}   [${s.size}] ${[...s].slice(0, 4).join(', ')}`);
console.log(JSON.stringify({ base, ...count, faults: faults.size }));
