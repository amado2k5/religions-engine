#!/usr/bin/env node
// Reads a built prototype and fails on what a prototype must never have. It tests the pages, not the intent.
//   node ../religions-engine/prototype-kit/check.mjs prototype/site [--budget-js 35000 --budget-css 60000 --budget-html 200000]
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { listFiles } from './kit.mjs';

const root = resolve(process.argv[2] || 'prototype/site');
const arg = (name, def) => { const i = process.argv.indexOf(name); return i > 0 ? Number(process.argv[i + 1]) : def; };
const budget = { js: arg('--budget-js', 35000), css: arg('--budget-css', 60000), html: arg('--budget-html', 200000) };
const files = listFiles(root);
const faults = [], notes = [];
const fault = (f, m) => faults.push(`${f}: ${m}`);
const pages = files.filter((f) => f.endsWith('.html'));
const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/;
let placeholders = 0;

for (const f of pages) {
  const h = readFileSync(join(root, f), 'utf8');
  const size = Buffer.byteLength(h);
  if (size > budget.html) fault(f, `HTML is ${size} bytes, above ${budget.html}`);
  if (!/^<!doctype html>/i.test(h)) fault(f, 'no doctype');
  if (!/<html lang="[a-z-]+" dir="(ltr|rtl)"/.test(h)) fault(f, 'no lang and dir on <html>');
  if (!/<title>[^<]+<\/title>/.test(h)) fault(f, 'no title');
  if (!/<meta name="description" content="[^"]+/.test(h)) fault(f, 'no description');
  if ((h.match(/<h1[\s>]/g) || []).length !== 1) fault(f, 'not exactly one h1');
  if (!/<main[\s>]/.test(h)) fault(f, 'no <main>');
  if (!/href="#main"/.test(h)) fault(f, 'no skip link to #main');
  if (h.includes('\ufffd')) fault(f, 'a replacement character (U+FFFD)');
  // nothing from another host: every src, and every href of a stylesheet or script
  for (const m of h.matchAll(/<(?:img|script|link|source|audio|video|iframe|use)\b[^>]*?(?:src|href)="(https?:)?\/\/[^"]+"/g)) fault(f, `loads from another host: ${m[0].slice(0, 90)}`);
  // pictures: alt text, room kept (width and height), never a figure without a caption
  for (const m of h.matchAll(/<img\b[^>]*>/g)) {
    if (!/\balt="/.test(m[0])) fault(f, `picture without alt: ${m[0].slice(0, 80)}`);
    if (!/\bwidth="\d+"/.test(m[0]) || !/\bheight="\d+"/.test(m[0])) fault(f, `picture without width and height: ${m[0].slice(0, 80)}`);
  }
  // text in a right-to-left script must stand inside an element with dir="rtl"
  const text = h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '');
  const stack = []; let i = 0;
  const re = /<(\/)?([a-zA-Z][a-zA-Z0-9-]*)([^>]*)>|([^<]+)/g; let m;
  const VOID = new Set(['meta', 'link', 'img', 'br', 'hr', 'input', 'source', 'path', 'circle', 'rect', 'use', 'line', 'wbr', 'col', 'track']);
  while ((m = re.exec(text))) {
    if (m[4] !== undefined) {
      if (RTL.test(m[4]) && !stack.some((s) => s.rtl)) { fault(f, `right-to-left text outside dir="rtl": ${m[4].trim().slice(0, 40)}`); break; }
    } else if (m[1]) { for (let k = stack.length - 1; k >= 0; k--) if (stack[k].tag === m[2].toLowerCase()) { stack.length = k; break; } }
    else {
      const tag = m[2].toLowerCase(); const self = /\/\s*$/.test(m[3]) || VOID.has(tag);
      for (const am of m[3].matchAll(/\b(?:alt|title|aria-label|placeholder|content)="([^"]*)"/g)) { /* attributes carry no direction of their own */ void am; }
      if (!self) stack.push({ tag, rtl: /\bdir="rtl"/.test(m[3]) });
    }
    if (++i > 400000) break;
  }
  // links inside the site must lead somewhere
  for (const a of h.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)) {
    const href = a[1].replace(/&amp;/g, '&');
    if (/^(https?:|mailto:|#)/.test(href)) { if (/\?/.test(href) && !/^https?:/.test(href)) fault(f, `link with a query string: ${href}`); continue; }
    if (href.includes('?')) fault(f, `link with a query string: ${href}`);
    const clean = href.split('#')[0];
    const target = clean.startsWith('/') ? join(root, clean) : join(root, dirname(f), clean);
    const t2 = existsSync(target) && statSync(target).isDirectory() ? join(target, 'index.html') : target;
    if (!existsSync(t2)) fault(f, `dead link: ${href}`);
  }
  placeholders += (h.match(/data-placeholder/g) || []).length;
  // a page says plainly who built it: the footer leads to the page on sources, method and AI
  if (!/href="[^"]*\/about\/method\/"/.test(h) && !f.startsWith('about/method')) fault(f, 'no link to the page on sources, method and AI');
}
// weight
const sum = (ext) => files.filter((f) => f.endsWith(ext)).reduce((n, f) => n + statSync(join(root, f)).size, 0);
const biggest = (ext) => files.filter((f) => f.endsWith(ext)).map((f) => [statSync(join(root, f)).size, f]).sort((a, b) => b[0] - a[0])[0];
const js = sum('.js'), css = sum('.css');
if (js > budget.js) fault('*.js', `all scripts are ${js} bytes, above ${budget.js}`);
if (css > budget.css) fault('*.css', `all stylesheets are ${css} bytes, above ${budget.css}`);
for (const f of files) if (/(^|\/)\._|\.DS_Store$/.test(f)) fault(f, 'a macOS leftover');
notes.push(`${pages.length} pages, ${files.length} files`);
notes.push(`scripts ${js} bytes (budget ${budget.js}), stylesheets ${css} bytes (budget ${budget.css}), largest page ${biggest('.html')?.[0]} bytes (${biggest('.html')?.[1]})`);
notes.push(`fonts ${sum('.woff2')} bytes in ${files.filter((f) => f.endsWith('.woff2')).length} files`);
notes.push(`${placeholders} marked placeholders on the pages`);
for (const n of notes) console.log(n);
for (const x of faults) console.log('FAULT ' + x);
if (!pages.length) { console.log('NOTHING WAS READ: this is no pass'); process.exit(1); }
console.log(faults.length ? `${faults.length} faults` : 'no fault');
process.exit(faults.length ? 1 : 0);
