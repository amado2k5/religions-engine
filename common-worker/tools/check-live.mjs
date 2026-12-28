#!/usr/bin/env node
// Asks every file of every museum from its live address and compares it with the build. Then it asks each host for what
// belongs to the others. Reads only.
//   node tools/check-live.mjs --stage production [--wait 900] [--local http://127.0.0.1:8787]
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import http from 'node:http';
import https from 'node:https';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import { MUSEUMS, PREFIX, typeOf } from '../src/handler.js';
import { checkFiles } from './check-files.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, o) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : o; };
const stage = arg('--stage', ''), local = arg('--local', ''), wait = Number(arg('--wait', '0')) * 1000;
if (!Object.hasOwn(PREFIX, stage)) { console.error('--stage production'); process.exit(2); }
const { version, sums, built, media, redirects } = JSON.parse(readFileSync(join(root, 'src', 'files.generated.json'), 'utf8'));
const hostOf = (m) => `${PREFIX[stage]}${m}.islam.museum`;
const sha = (b) => createHash('sha256').update(b).digest('hex');

function ask(host, path, headers = {}) {
  const base = local ? new URL(local) : new URL(`https://${host}`);
  return new Promise((ok, no) => {
    const q = (base.protocol === 'http:' ? http : https).request({ hostname: base.hostname, port: base.port || undefined, path, headers: { host, 'user-agent': 'islam.museum deploy check', 'accept-encoding': 'br, gzip', ...headers }, timeout: 30000 }, (r) => {
      const parts = []; r.on('data', (d) => parts.push(d)); r.on('error', no);
      r.on('end', () => { let body = Buffer.concat(parts); const e = r.headers['content-encoding'];
        try { if (body.length && e === 'br') body = brotliDecompressSync(body); if (body.length && e === 'gzip') body = gunzipSync(body); } catch (x) { return no(x); }
        ok({ status: r.statusCode, headers: r.headers, body }); });
    });
    q.on('timeout', () => q.destroy(new Error('no answer in 30 s'))); q.on('error', no); q.end();
  });
}
async function patient(host, path, headers) { for (let i = 0; ; i++) { try { const r = await ask(host, path, headers); if (r.status < 500 || i > 3) return r; } catch (e) { if (i > 3) throw e; } await new Promise((s) => setTimeout(s, 1500 * (i + 1))); } }

// A new address needs some minutes for its certificate, and a new version some seconds to reach every place.
const until = Date.now() + wait;
for (const m of MUSEUMS) for (;;) {
  let why;
  try { const r = await ask(hostOf(m), '/version.json'); const v = r.status === 200 ? JSON.parse(r.body) : null; if (v?.id === version.id && v.museum === m && v.stage === stage) break; why = v ? `version ${v.id}, museum ${v.museum}, stage ${v.stage}` : `status ${r.status}`; } catch (e) { why = e.code ?? e.message; }
  if (Date.now() > until) { console.error(`FAULT ${hostOf(m)}: the new version ${version.id} does not answer (${why})`); process.exit(1); }
  await new Promise((s) => setTimeout(s, 10000));
}

let asked = 0, changedOnTheWay = 0;
const jobs = [];
function expectFile(check) {
  check.retryAfterPropagation = true;
  jobs.push(check);
}
for (const m of MUSEUMS) {
  const host = hostOf(m);
  for (const [path, sum] of Object.entries(sums[m])) {
    if (path === '/404.html') continue;
    expectFile(async (faults) => {
      const r = await patient(host, path.replace(/index\.html$/, '')); asked++;
      if (r.status !== 200) return faults.push(`${host}${path}: ${r.status}`);
      if (r.headers['content-type'] !== typeOf(path)) faults.push(`${host}${path}: type ${r.headers['content-type']}`);
      if (r.headers['x-robots-tag'] !== 'all' || !r.headers['content-signal']) faults.push(`${host}${path}: does not let every robot in`);
      if (sha(r.body) !== sum) {
        // Cloudflare may write into a page (its own script, hidden addresses). Then the title must still be ours.
        const title = (b) => /<title>([^<]*)/.exec(b.toString('utf8'))?.[1];
        const ours = readFileSync(join(root, 'dist', m, path));
        if (path.endsWith('.html') && title(r.body) === title(ours)) changedOnTheWay++; else faults.push(`${host}${path}: other bytes than the build`);
      }
    });
  }
  const own = new Set(Object.keys(sums[m]));
  // Of a large museum, a part spread over the whole list: each address belongs to one list, and the list alone decides.
  const spread = (list, most) => (list.length <= most ? list : list.filter((_, i) => i % Math.ceil(list.length / most) === 0));
  const gone = redirects[m] ?? {};
  for (const other of MUSEUMS.filter((o) => o !== m)) for (const path of spread(Object.keys(sums[other]).filter((p) => !own.has(p) && !Object.hasOwn(gone, p.replace(/index\.html$/, ''))), 400)) jobs.push(async (faults) => {
    const r = await patient(host, path.replace(/index\.html$/, '')); asked++;
    if (r.status !== 404) faults.push(`${host} answers ${r.status} for ${path} of ${other}`);
  });
  for (const other of MUSEUMS.filter((o) => o !== m)) jobs.push(async (faults) => { const r = await patient(host, `/${other}/index.html`); asked++; if (r.status !== 404) faults.push(`${host}/${other}/index.html: ${r.status}`); });
  jobs.push(async (faults) => { const r = await patient(host, '/no-such-page/'); asked++; if (r.status !== 404 || !r.body.toString().includes('<title>')) faults.push(`${host}: the page "not found" is missing`); });
  if (!built.includes(m)) expectFile(async (faults) => { const r = await patient(host, '/sitemap.xml'); asked++; const pages = Object.keys(sums[m]).filter((p) => p.endsWith('/index.html')).length; const named = (r.body.toString().match(/<loc>/g) ?? []).length; if (r.status !== 200 || named !== pages) faults.push(`${host}/sitemap.xml: ${r.status}, ${named} of ${pages} pages`); });
  for (const [from, to] of spread(Object.entries(gone), 400)) expectFile(async (faults) => { const r = await patient(host, from); asked++; if (r.status !== 301 || r.headers.location !== to) faults.push(`${host}${from}: ${r.status} to ${r.headers.location}, not to ${to}`); });
  // The pictures stand in the bucket, which this run did not fill. Here, without a network, there is no bucket to ask.
  if (!local) for (const path of spread(media[m] ?? [], 1000)) expectFile(async (faults) => { const r = await patient(host, path, { range: 'bytes=0-15' }); asked++; if (r.status !== 206) faults.push(`${host}${path}: ${r.status}. Were the pictures uploaded?`); });
  const sound = Object.keys(sums[m]).find((p) => p.endsWith('.ogg'));
  if (sound) expectFile(async (faults) => { const r = await patient(host, sound, { range: 'bytes=0-99' }); asked++; if (r.status !== 206 || r.body.length !== 100) faults.push(`${host}${sound}: no answer in parts (${r.status}, ${r.body.length} bytes)`); });
}
const faults = await checkFiles(jobs, { retry: !local && wait > 0 });
for (const m of MUSEUMS) {
  const host = hostOf(m);
  const r = await patient(host, '/version.json');
  const v = r.status === 200 ? JSON.parse(r.body) : null;
  if (v?.id !== version.id || v.museum !== m || v.stage !== stage) faults.push(`${host}: version changed during the checks`);
}
for (const f of faults.slice(0, 40)) console.error('FAULT', f);
if (changedOnTheWay) console.log(`note: ${changedOnTheWay} pages were changed on the way by Cloudflare; their titles are ours`);
console.log(`${stage}: ${asked} answers from ${MUSEUMS.length} addresses, ${faults.length} faults, version ${version.id}`);
process.exit(faults.length || !asked ? 1 : 0);
