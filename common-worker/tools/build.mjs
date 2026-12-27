#!/usr/bin/env node
// Gathers the built sites of the four museums and their pictures into dist/<museum>/, and writes the list of files that
// the Worker may serve for each. It stops at the first doubt.
// sites.json says for each museum whether its first hand-made pages are taken or the site that the engine built (`museum build` first).
//   node tools/build.mjs [--sites <file>] [--museums <folder with the four repositories>] [--pictures <folder with one folder per museum>]
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MUSEUMS } from '../src/handler.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, otherwise) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : otherwise; };
const museums = arg('--museums', join(root, '..', '..'));
const pictures = arg('--pictures', join(root, 'pictures'));
const stop = (why) => { console.error(`STOP: ${why}`); process.exit(1); };
const sha = (bytes, how = 'hex') => createHash('sha256').update(bytes).digest(how);
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));

const expected = JSON.parse(readFileSync(join(root, 'pictures.json'), 'utf8'));
const sites = JSON.parse(readFileSync(arg('--sites', join(root, 'sites.json')), 'utf8'));
const dist = join(root, 'dist');
rmSync(dist, { recursive: true, force: true });
const files = {}, sums = {}, commits = {}, redirects = {}, media = {}, built = [], hashes = new Set();
let bytes = 0;

for (const m of MUSEUMS) {
  if (!['prototype', 'dist'].includes(sites[m])) stop(`sites.json: ${m} is "prototype" or "dist", not ${JSON.stringify(sites[m])}`);
  const own = sites[m] === 'dist';
  const repo = join(museums, `${m}-museum`), site = own ? join(repo, 'dist') : join(repo, 'prototype', 'site'), out = join(dist, m);
  if (!existsSync(join(site, 'index.html')) || !existsSync(join(site, '404.html'))) stop(`${m}: no built site at ${site}`);
  mkdirSync(out, { recursive: true });
  cpSync(site, out, { recursive: true, filter: (f) => !/(^|\/)(\._|\.DS_Store)/.test(relative(site, f)) && !(own && /^_meta(\/|$)/.test(relative(site, f))) });
  if (own) { built.push(m); takeBuilt(m, repo, site, out); }

  else {
    // Only pictures and sounds that a page names, that stand in the list, and whose bytes are the ones that were looked at.
    const named = new Set(walk(out).filter((f) => f.endsWith('.html')).flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/(?:src|href|data-src)="\/pictures\/([^"]+)"/g)].map((x) => x[1])));
    const listed = expected[m] ?? {};
    for (const name of named) {
      if (!listed[name]) stop(`${m}: a page names the picture ${name}, which is not in pictures.json`);
      const from = join(pictures, m, name);
      if (!existsSync(from)) stop(`${m}: the picture ${name} is missing in ${pictures}`);
      if (sha(readFileSync(from)) !== listed[name].sha256) stop(`${m}: the picture ${name} is not the one in pictures.json`);
      mkdirSync(join(out, 'pictures'), { recursive: true });
      cpSync(from, join(out, 'pictures', name));
    }
    for (const name of Object.keys(listed)) if (!named.has(name)) stop(`${m}: pictures.json lists ${name}, which no page names`);
  }

  files[m] = []; sums[m] = {};
  for (const f of walk(out).sort()) {
    const path = '/' + relative(out, f), body = readFileSync(f);
    if (statSync(f).size > 25 * 1024 * 1024) stop(`${m}: ${path} is larger than a Worker may carry`);
    if (!/^\/[A-Za-z0-9._\/-]+$/.test(path)) stop(`${m}: ${path} has a name that is not plain`);
    if (path.endsWith('.html')) {
      const t = body.toString('utf8');
      if (/\/Volumes\/|\/Users\/|localhost|127\.0\.0\.1/.test(t)) stop(`${m}: ${path} names a place on a private machine`);
      for (const s of t.matchAll(/<script>([\s\S]*?)<\/script>/g)) if (own) stop(`${m}: ${path} holds a script inside the page, and the policy of a built site lets none run`); else hashes.add(`'sha256-${sha(s[1], 'base64')}'`);
      for (const l of t.matchAll(/(?:href|src|action)="(\/[^"#?]*)/g)) {
        const to = l[1];
        if (own && to.startsWith('/media/')) continue;
        if (!existsSync(join(out, to)) && to !== '/version.json' && !Object.hasOwn(redirects[m] ?? {}, to)) stop(`${m}: ${path} leads to ${to}, which does not exist`);
      }
    }
    files[m].push(path); sums[m][path] = sha(body); bytes += body.length;
  }
  const git = (...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8' }).trim();
  commits[m] = git('rev-parse', 'HEAD');
}
if (hashes.size > 4) stop(`${hashes.size} different scripts stand inside pages; the rule allows a few known ones`);
const total = Object.values(files).flat().length;
// The plan of a Worker carries 20,000 files. Above this the pages go to the bucket too (order R-13, step 3).
if (total > 18000) stop(`${total} files are too many for one version of the Worker: change to the bucket (docs/work-orders/R-13)`);
const version = { id: sha(JSON.stringify([sums, redirects])).slice(0, 16), commits };
writeFileSync(join(root, 'src', 'files.generated.js'), `// Written by tools/build.mjs. Do not edit.\nexport const VERSION = ${JSON.stringify(version)};\nexport const SCRIPT_HASHES = ${JSON.stringify([...hashes])};\nexport const FILES = ${JSON.stringify(files)};\nexport const BUILT = ${JSON.stringify(built)};\nexport const REDIRECTS = ${JSON.stringify(redirects)};\n`);
writeFileSync(join(dist, '..', 'src', 'files.generated.json'), JSON.stringify({ version, sums, built, media, redirects }));
for (const m of MUSEUMS) console.log(`${m} (${sites[m]}): ${files[m].length} files, ${files[m].filter((f) => f.endsWith('.html')).length} pages, ${files[m].filter((f) => f.startsWith('/pictures/')).length} pictures and sounds in the version, ${media[m]?.length ?? 0} in the bucket, commit ${commits[m].slice(0, 7)}`);
console.log(`version ${version.id}, ${(bytes / 1e6).toFixed(1)} MB`);

/** What a built site brings beside its pages: the former addresses, and the pictures that its pages name. Each must be in the index of the museum (derived/media/), or the bucket cannot have it. */
function takeBuilt(m, repo, site, out) {
  const meta = JSON.parse(readFileSync(join(site, '_meta', 'redirects.json'), 'utf8'));
  if (meta.v !== 1) stop(`${m}: the table of former addresses is not of the form that this tool knows`);
  redirects[m] = Object.fromEntries(Object.entries(meta.map).filter(([from]) => !existsSync(join(out, from, 'index.html'))));
  const index = join(repo, 'derived', 'media'), known = new Set();
  if (existsSync(index)) for (const f of readdirSync(index).filter((x) => /^files-[A-Za-z0-9]+\.jsonl$/.test(x))) for (const l of readFileSync(join(index, f), 'utf8').split('\n')) if (l) known.add(`/media/${JSON.parse(l).k}`);
  const named = new Set(walk(out).filter((f) => /\.(html|css|json|xml|txt)$/.test(f)).flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/\/media\/[A-Za-z0-9._~\/-]*\.[a-z0-9]+/g)].map((x) => x[0])));
  const lost = [...named].filter((p) => !known.has(p));
  if (lost.length) stop(`${m}: ${lost.length} pictures that a page names are not in derived/media/: ${lost.slice(0, 5).join(', ')}`);
  media[m] = [...named].sort();
}
