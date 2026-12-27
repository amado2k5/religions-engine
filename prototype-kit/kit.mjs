// The prototype kit of step 1. It is NOT the framework of step 2: it only helps four hand-written prototypes
// to be built as plain HTML. No dependency, no network, no clock, no random number: the output is a function
// of the files it reads.
import { mkdirSync, writeFileSync, readFileSync, readdirSync, statSync, copyFileSync, existsSync, rmSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

// ---------- text ----------
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
export const raw = (s) => ({ __raw: String(s ?? '') });
const out = (v) => (v == null || v === false ? '' : Array.isArray(v) ? v.map(out).join('') : v.__raw !== undefined ? v.__raw : esc(v));
/** A tagged template: every value is escaped unless it is raw() or was made by html``. */
export function html(strings, ...vals) {
  let s = '';
  strings.forEach((str, i) => { s += str + (i < vals.length ? out(vals[i]) : ''); });
  return raw(s);
}
export const str = (h) => (h && h.__raw !== undefined ? h.__raw : String(h ?? ''));

// ---------- scripts: one table, so that every run of a script is marked the same way ----------
// dir, and whether lines run vertically where the script is written so.
export const LANGS = {
  he: { dir: 'rtl', script: 'Hebr' }, yi: { dir: 'rtl', script: 'Hebr' }, lad: { dir: 'rtl', script: 'Hebr' },
  arc: { dir: 'rtl', script: 'Hebr' }, 'jrb': { dir: 'rtl', script: 'Hebr' }, smp: { dir: 'rtl', script: 'Samr' },
  ar: { dir: 'rtl', script: 'Arab' }, syc: { dir: 'rtl', script: 'Syrc' }, syr: { dir: 'rtl', script: 'Syrc' },
  grc: { dir: 'ltr', script: 'Grek' }, el: { dir: 'ltr', script: 'Grek' }, la: { dir: 'ltr', script: 'Latn' },
  cop: { dir: 'ltr', script: 'Copt' }, gez: { dir: 'ltr', script: 'Ethi' }, am: { dir: 'ltr', script: 'Ethi' },
  ti: { dir: 'ltr', script: 'Ethi' }, hy: { dir: 'ltr', script: 'Armn' }, xcl: { dir: 'ltr', script: 'Armn' },
  ka: { dir: 'ltr', script: 'Geor' }, oge: { dir: 'ltr', script: 'Geor' }, cu: { dir: 'ltr', script: 'Cyrs' },
  ru: { dir: 'ltr', script: 'Cyrl' }, got: { dir: 'ltr', script: 'Goth' },
  sa: { dir: 'ltr', script: 'Deva' }, hi: { dir: 'ltr', script: 'Deva' }, mr: { dir: 'ltr', script: 'Deva' },
  ne: { dir: 'ltr', script: 'Deva' }, ta: { dir: 'ltr', script: 'Taml' }, bn: { dir: 'ltr', script: 'Beng' },
  te: { dir: 'ltr', script: 'Telu' }, kn: { dir: 'ltr', script: 'Knda' }, ml: { dir: 'ltr', script: 'Mlym' },
  or: { dir: 'ltr', script: 'Orya' }, gu: { dir: 'ltr', script: 'Gujr' }, ban: { dir: 'ltr', script: 'Bali' },
  pi: { dir: 'ltr', script: 'Latn' }, si: { dir: 'ltr', script: 'Sinh' }, my: { dir: 'ltr', script: 'Mymr' },
  th: { dir: 'ltr', script: 'Thai' }, lo: { dir: 'ltr', script: 'Laoo' }, km: { dir: 'ltr', script: 'Khmr' },
  bo: { dir: 'ltr', script: 'Tibt' }, zh: { dir: 'ltr', script: 'Hani', vertical: true },
  lzh: { dir: 'ltr', script: 'Hant', vertical: true }, ja: { dir: 'ltr', script: 'Jpan', vertical: true },
  ko: { dir: 'ltr', script: 'Kore' }, mn: { dir: 'ltr', script: 'Mong', vertical: true }, vi: { dir: 'ltr', script: 'Latn' },
  en: { dir: 'ltr', script: 'Latn' },
};
/** A run of text in a language: marked with lang and dir, and isolated, so that neighbours do not reorder it. */
export function t(text, lang, opts = {}) {
  const base = String(lang || 'en').split('-')[0];
  const L = LANGS[base] || { dir: 'ltr' };
  const tag = opts.block ? 'span' : 'bdi';
  const cls = ['t', opts.cls].filter(Boolean).join(' ');
  return raw(`<${tag} class="${esc(cls)}" lang="${esc(lang)}" dir="${L.dir}"${opts.vertical && L.vertical ? ' data-vertical' : ''}>${esc(text)}</${tag}>`);
}

// ---------- real or marked ----------
// Every placeholder is visible on the page and is counted, so that the report can list each one.
const placeholders = [];
let gapWord = 'Not here yet:';
/** Each museum has its own word for a gap. */
export const setGapWord = (w) => { gapWord = w; };
export function ph(what, why) {
  placeholders.push({ what: str(what), why: why || '' });
  return raw(`<span class="ph" data-placeholder="${placeholders.length - 1}" data-why="${esc(why || '')}"><span class="ph-w">${esc(gapWord)}</span> ${esc(what)}</span>`);
}
/** An empty cell of a table. It is counted like every placeholder; the eye sees a dash, a screen reader hears the words. */
export function blank(what, why) {
  placeholders.push({ what: str(what), why: why || '' });
  return raw(`<span class="ph blank" data-placeholder="${placeholders.length - 1}" data-why="${esc(why || what)}"><span aria-hidden="true">–</span><span class="vh">${esc(what)}</span></span>`);
}
/** Why things are missing on this page: said once, at its end, and not beside every gap. */
export function gapReasons(body) {
  const n = new Map(); let all = 0;
  for (const [, why] of str(body).matchAll(/data-placeholder="\d+" data-why="([^"]*)"/g)) { all++; if (why) n.set(why, (n.get(why) || 0) + 1); }
  return { all, reasons: [...n].sort((a, b) => b[1] - a[1]).map(([why, c]) => html`<li>${raw(why)}${c > 1 ? ` (${c} times)` : ''}</li>`) };
}
/** A source line that stands with a fact. `s` is { title, by?, licence?, where?, checked? }. */
export function src(s) {
  const bits = [s.title, s.by, s.where, s.licence].filter(Boolean).map(esc).join(' · ');
  return raw(`<cite class="src"${s.checked === false ? ' data-unchecked' : ''}>${bits}</cite>`);
}

// ---------- the page head: one function, one fixed order, nothing that changes with a deploy ----------
export function head({ title, site, desc, lang = 'en', css = [], preload = [], path = '/', noPreviewPicture = true }) {
  const full = title ? `${title} · ${site}` : site;
  return raw(
    `<!doctype html>\n<html lang="${esc(lang)}" dir="ltr">\n<head>\n<meta charset="utf-8">\n` +
    `<meta name="viewport" content="width=device-width, initial-scale=1">\n` +
    `<title>${esc(full)}</title>\n` +
    `<meta name="description" content="${esc(desc || '')}">\n` +
    `<meta name="color-scheme" content="light dark">\n` +
    preload.map((f) => `<link rel="preload" href="${esc(f)}" as="font" type="font/woff2" crossorigin>\n`).join('') +
    css.map((c) => `<link rel="stylesheet" href="${esc(c)}">\n`).join('') +
    `<meta property="og:title" content="${esc(full)}">\n<meta property="og:description" content="${esc(desc || '')}">\n` +
    `<meta property="og:type" content="website">\n` +
    // A preview card never carries a picture in the prototypes: no holy figure can reach a link preview.
    (noPreviewPicture ? `<meta name="twitter:card" content="summary">\n` : '') +
    `<script>try{var t=localStorage.getItem('theme');if(t)document.documentElement.dataset.theme=t}catch(e){}</script>\n` +
    `</head>\n`,
  );
}

// ---------- writing the site ----------
export function writeSite(outDir, pages, { copy = [], clean = true } = {}) {
  if (clean && existsSync(outDir)) rmSync(outDir, { recursive: true, force: true });
  const written = [], gaps = [];
  for (const [path, make] of Object.entries(pages).sort(([a], [b]) => (a < b ? -1 : 1))) {
    const body = str(typeof make === 'function' ? make(path) : make);
    for (const [, n] of body.matchAll(/ data-placeholder="(\d+)"/g)) gaps.push({ page: path, ...placeholders[n] });
    const file = join(outDir, path.endsWith('/') ? path + 'index.html' : path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, body);
    written.push({ path, bytes: Buffer.byteLength(body) });
  }
  for (const [from, to] of copy) copyTree(from, join(outDir, to));
  return { written, placeholders: gaps };
}
export function copyTree(from, to) {
  if (!existsSync(from)) return;
  const st = statSync(from);
  if (st.isDirectory()) {
    mkdirSync(to, { recursive: true });
    for (const n of readdirSync(from).sort()) { if (n.startsWith('._') || n === '.DS_Store') continue; copyTree(join(from, n), join(to, n)); }
  } else { mkdirSync(dirname(to), { recursive: true }); copyFileSync(from, to); }
}
export const readJSON = (p) => JSON.parse(readFileSync(p, 'utf8'));
export function listFiles(dir, base = dir, acc = []) {
  for (const n of readdirSync(dir).sort()) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) listFiles(p, base, acc); else acc.push(relative(base, p));
  }
  return acc;
}

// ---------- search keys: names with and without diacritics, in several spellings and scripts ----------
/** Folds a name to a search key: lower case, no combining marks, no Hebrew points, apostrophes and hyphens out. */
export function fold(s) {
  return String(s).normalize('NFD')
    .replace(/[\u0300-\u036f\u0591-\u05c7\u064b-\u065f\u0670\u0951-\u0954\u1cd0-\u1cff]/g, '')
    .replace(/[\u02bc\u02bb\u02be\u02bf'’‘`\-‐‑–.]/g, '')
    .replace(/ß/g, 'ss').replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/ø/g, 'o').replace(/đ/g, 'd').replace(/ł/g, 'l')
    .toLowerCase().replace(/\s+/g, ' ').trim();
}
/** Builds the search index of a prototype: one entry per record, with every name it is known by. */
export function searchIndex(records) {
  return records.map((r) => ({
    u: r.url, t: r.title, k: r.kind, d: r.desc || '',
    n: [...new Set([r.title, ...(r.names || [])].flatMap((n) => [fold(n), ...(r.folds || []).map(fold)]))].filter(Boolean),
  }));
}
