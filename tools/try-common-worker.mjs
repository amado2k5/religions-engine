#!/usr/bin/env node
// The common Worker with the built sites of the four museums, in Cloudflare's runtime on this machine. No key, no network, nothing is uploaded.
// It asks for every file of each museum under its own address and compares the bytes, asks for the pages of each museum under the
// addresses of the other three (all must be 404), and asks an unknown host. Build the four museums first.
//   node tools/try-common-worker.mjs [--museums <folder with the four repositories>]
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import './safety/guard.ts';
import { MUSEUMS } from '../workers/site/src/common.js';

const ENGINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const at = process.argv.indexOf('--museums');
const FOLDER = at > 0 ? process.argv[at + 1] : join(ENGINE, '..');
// wrangler brings both; the engine does not ask for them by name.
const ofWrangler = createRequire(createRequire(join(ENGINE, 'package.json')).resolve('wrangler/package.json'));
const { Miniflare, convertV4MiniflareOptions } = ofWrangler('miniflare');
const { buildSync } = ofWrangler('esbuild');

const script = buildSync({ entryPoints: [join(ENGINE, 'workers/site/src/common-index.js')], bundle: true, format: 'esm', write: false }).outputFiles[0].text;
const bindings = { ENVIRONMENT: 'production', ...Object.fromEntries(MUSEUMS.map((m) => [`${m.toUpperCase()}_ROBOTS`, 'allow'])) };
const mf = new Miniflare(convertV4MiniflareOptions({ modules: true, script, compatibilityDate: '2026-12-01', r2Buckets: ['SITE_BUCKET'], bindings }));
const dist = (m) => join(FOLDER, `${m}-museum`, 'dist');
const files = Object.fromEntries(MUSEUMS.map((m) => [m, readdirSync(dist(m), { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => relative(dist(m), join(e.parentPath, e.name)))]));
const address = (m, f) => `https://${m}.islam.museum/${f.replace(/(^|\/)index\.html$/, '$1').split('/').map(encodeURIComponent).join('/')}`;
const ask = async (url) => { const r = await mf.dispatchFetch(url, { redirect: 'manual' }); return { status: r.status, bytes: Buffer.from(await r.arrayBuffer()), robots: r.headers.get('x-robots-tag') ?? '', signal: r.headers.get('content-signal') ?? '' }; };

// Bound simultaneous requests to the local runtime even for a full museum.
async function eachFile(paths, visit) {
  const batchSize = 24;
  for (let i = 0; i < paths.length; i += batchSize) {
    await Promise.all(paths.slice(i, i + batchSize).map(visit));
  }
}

const faults = [];
let asked = 0, crossed = 0;
try {
  const bucket = await mf.getR2Bucket('SITE_BUCKET');
  for (const m of MUSEUMS) await eachFile(files[m], (f) => bucket.put(f.startsWith('_meta/') ? `${m}/${f}` : `${m}/site/${f}`, readFileSync(join(dist(m), f))));
  for (const m of MUSEUMS) await eachFile(files[m].filter((f) => !f.startsWith('_meta/') && f !== '404.html'), async (f) => {
    const r = await ask(address(m, f)); asked++;
    if (r.status !== 200) faults.push(`${address(m, f)} answered ${r.status}`);
    else if (!r.bytes.equals(readFileSync(join(dist(m), f)))) faults.push(`${address(m, f)} has other bytes than the build`);
    if (r.robots !== 'all' || !r.signal) faults.push(`${address(m, f)} does not let every robot in`);
  });
  for (const m of MUSEUMS) for (const other of MUSEUMS) if (other !== m) await eachFile(files[other].filter((f) => f.endsWith('index.html') && !files[m].includes(f)), async (f) => {
    const r = await ask(address(m, f)); crossed++;
    if (r.status !== 404) faults.push(`${address(m, f)} is a page of ${other} and answered ${r.status}`);
  });
  if ((await ask('https://unknown.islam.museum/')).status !== 404) faults.push('an unknown host is answered');
} finally { await mf.dispose(); }
console.log(`${asked} files asked under their own address, ${crossed} pages asked under another museum's address, ${faults.length} faults`);
for (const f of faults.slice(0, 20)) console.log(`  ${f}`);
process.exitCode = faults.length ? 1 : 0;
