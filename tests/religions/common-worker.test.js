// The main test of the common Worker (PLAN.md, decision 3): no page, file, not-found page, former address or cache entry of one museum is
// ever served under another's address. The bucket here is slow on purpose, so that the requests of the four museums overlap.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { commonConfig } from '../../tools/deploy/wrangler-config.mjs';
import { BUCKETS, ENGINE, MUSEUMS as REGISTERED, hosting } from '../../tools/lib/config.mjs';
import { MUSEUMS, answerForAll, envOf, museumOfHost } from '../../workers/site/src/common.js';
import { forget } from '../../workers/site/src/handler.js';

const page = (m, what) => `<!doctype html><html lang="en"><head><title>${m} ${what}</title></head><body>${m}</body></html>`;
const store = new Map(), read = [];
for (const m of MUSEUMS) {
  store.set(`${m}/site/index.html`, page(m, 'home')); store.set(`${m}/site/404.html`, page(m, 'not here'));
  store.set(`${m}/site/only-${m}/index.html`, page(m, 'own')); store.set(`${m}/site/same/index.html`, page(m, 'same'));
  store.set(`${m}/site/robots.txt`, `# ${m}\n`); store.set(`${m}/site/sitemap.xml`, `<x>${m}</x>`); store.set(`${m}/site/data/search.json`, JSON.stringify({ m }));
  store.set(`${m}/_meta/redirects.json`, JSON.stringify({ v: 1, map: { '/old/': `/only-${m}/` } }));
}
let turn = 0;
const wait = () => new Promise((r) => setTimeout(r, (turn = (turn * 7 + 3) % 11)));
const object = (key) => { const t = store.get(key); if (t === undefined) return null; const b = new TextEncoder().encode(t); return { size: b.length, httpEtag: `"${key}"`, body: new Response(b).body, text: async () => t, arrayBuffer: async () => { await wait(); return b.buffer; } }; };
const SITE_BUCKET = { get: async (k) => { read.push(k); await wait(); return object(k); }, head: async (k) => { read.push(k); await wait(); return object(k); } };
const graph = (m) => ({ fetch: async () => new Response(JSON.stringify({ graph: m }), { headers: { 'content-type': 'application/json' } }) });
const ENV = { SITE_BUCKET, ENVIRONMENT: 'production', CHRISTIANITY_ROBOTS: 'noindex', JUDAISM_ROBOTS: 'allow', JUDAISM_API: 'open' };
for (const m of MUSEUMS) { ENV[`${m.toUpperCase()}_GRAPH`] = graph(m); ENV[`${m.toUpperCase()}_INDEXNOW_KEY`] = `key-of-${m}`; }
const ask = async (m, path, env = ENV, init) => { const r = await answerForAll(new Request(`https://${m}.islam.museum${path}`, init), env); return { status: r.status, text: await r.text(), headers: r.headers }; };
const names = (text) => MUSEUMS.filter((m) => text.includes(m));

/** The edge cache of the zone, which all four hosts share. */
function edge() { const kept = new Map(); return { default: { match: async (r) => { await wait(); const c = kept.get(r.url); return c ? new Response(c.body, { headers: c.headers }) : undefined; }, put: async (r, resp) => { kept.set(r.url, { body: await resp.text(), headers: [...resp.headers] }); } }, kept }; }

for (const cached of [false, true]) test(`requests of the four museums that overlap never mix${cached ? ', with an edge cache' : ''}`, async () => {
  forget();
  if (cached) globalThis.caches = edge();
  try {
    const jobs = [];
    for (let round = 0; round < 12; round++) {
      for (const m of MUSEUMS) for (const p of ['/', '/same/', '/nothing/', '/data/search.json', '/sitemap.xml', '/robots.txt', '/api/graph/health', '/old/', ...MUSEUMS.map((o) => `/only-${o}/`)]) jobs.push([m, p]);
      if (round % 4 === 0) forget();
      await Promise.all(jobs.splice(0).map(async ([m, p]) => {
        const r = await ask(m, p);
        const said = names(r.text + (r.headers.get('location') ?? '') + (r.headers.get('etag') ?? ''));
        assert.ok(said.every((x) => x === m), `${m}${p} answered with ${said.join(', ')}`);
        if (p.startsWith('/only-')) assert.equal(r.status, p === `/only-${m}/` ? 200 : 404, `${m}${p}`);
        if (p === '/old/') assert.equal(r.headers.get('location'), `/only-${m}/`);
        if (p === '/nothing/') { assert.equal(r.status, 404); assert.match(r.text, new RegExp(`${m} not here`)); }
      }));
    }
    if (cached) for (const [url, copy] of globalThis.caches.kept) assert.deepEqual(names(copy.body).filter((m) => !url.includes(`//${m}.`)), [], url);
  } finally { delete globalThis.caches; }
});

test('every read of the bucket is in the folder of the host that asked', async () => {
  for (const m of MUSEUMS) {
    forget(); read.length = 0;
    for (const p of ['/', '/nothing/', `/../${MUSEUMS.find((o) => o !== m)}/site/index.html`, '/%2e%2e/judaism/site/', '//hinduism/site/index.html', '/old/']) await ask(m, p);
    assert.ok(read.length > 0 && read.every((k) => k.startsWith(`${m}/`)), read.join(' '));
  }
});
test('an unknown host, a test host in production and a missing environment get nothing, and no read is made', async () => {
  read.length = 0;
  for (const [host, environment] of [['islam.museum', 'production'], ['egypt.islam.museum', 'production'], ['uat-judaism.islam.museum', 'production'], ['judaism.islam.museum', 'uat'], ['judaism.islam.museum', undefined], ['judaism.islam.museum', 'constructor'], ['x.judaism.islam.museum', 'production']]) {
    const r = await answerForAll(new Request(`https://${host}/`), { ...ENV, ENVIRONMENT: environment });
    assert.equal(r.status, 404); assert.equal(await r.text(), 'Not found\n'); assert.match(r.headers.get('x-robots-tag'), /noindex/);
  }
  assert.equal(read.length, 0);
});
test('each museum is opened to search engines by itself, and a test address never', async () => {
  assert.match((await ask('judaism', '/')).headers.get('x-robots-tag'), /^all$/);
  assert.equal((await ask('judaism', '/')).headers.get('content-signal'), 'ai-train=yes, search=yes, ai-input=yes');
  assert.equal((await ask('hinduism', '/')).headers.get('content-signal'), null);
  for (const m of ['christianity', 'hinduism', 'buddhism']) assert.match((await ask(m, '/')).headers.get('x-robots-tag'), /noindex/);
  const r = await answerForAll(new Request('https://uat-judaism.islam.museum/'), { ...ENV, ENVIRONMENT: 'uat' });
  assert.match(r.headers.get('x-robots-tag'), /noindex/);
});
test('each museum has the open API by itself: the pages of the others do not speak of it, and their MCP address takes no POST', async () => {
  for (const m of MUSEUMS) {
    const r = await ask(m, '/'), post = await ask(m, '/v1/graph/mcp', ENV, { method: 'POST', body: '{}' });
    assert.deepEqual([r.headers.get('link') !== null, post.status], m === 'judaism' ? [true, 200] : [false, 405], m);
  }
  // Until a decision, no museum of ours has it, and the configuration says so for each.
  const text = commonConfig({ environmentName: 'production' });
  for (const m of MUSEUMS) { assert.equal(hosting(m).api, false); assert.ok(text.includes(`${m.toUpperCase()}_API = "none"`)); }
});
test('a museum sees its own key, graph and folder, and no value of another', async () => {
  for (const m of MUSEUMS) {
    const e = envOf(m, ENV);
    assert.deepEqual([e.PREFIX, e.HOST, e.INDEXNOW_KEY, e.GRAPH], [`${m}/`, `${m}.islam.museum`, `key-of-${m}`, ENV[`${m.toUpperCase()}_GRAPH`]]);
    assert.deepEqual(Object.keys(e).sort(), ['API', 'GRAPH', 'HOST', 'INDEXNOW_KEY', 'PREFIX', 'ROBOTS', 'SITE_BUCKET']);
    for (const o of MUSEUMS) assert.equal((await ask(m, `/key-of-${o}.txt`)).status, o === m ? 200 : 404);
  }
});
test('the Worker, the registry and the configuration name the same four museums', () => {
  const slugs = Object.values(REGISTERED).filter((m) => m.order !== undefined).map((m) => m.slug);
  assert.deepEqual([...MUSEUMS], slugs);
  for (const environmentName of ['production', 'uat']) {
    const text = commonConfig({ environmentName, graphs: ['judaism'] });
    assert.deepEqual([...text.matchAll(/pattern = "([^"]+)"/g)].map((x) => x[1]), slugs.map((s) => hosting(s).environments[environmentName].host));
    for (const s of slugs) assert.equal(museumOfHost(hosting(s).environments[environmentName].host, environmentName), s);
    assert.deepEqual([...text.matchAll(/bucket_name = "([^"]+)"/g)].map((x) => x[1]), [BUCKETS[environmentName]]);
    assert.deepEqual([...text.matchAll(/^service = "([^"]+)"/gm)].map((x) => x[1]), [hosting('judaism').environments[environmentName].graphWorker]);
    assert.ok(!/\{\{/.test(text));
  }
  assert.throws(() => commonConfig({ environmentName: 'production', graphs: ['egypt'] }), /no museum/);
});
test('the deploy that is ready today and the engine agree on the names of the Worker and its addresses', () => {
  const today = readFileSync(join(ENGINE, 'common-worker', 'wrangler.toml'), 'utf8');
  assert.ok(!today.includes('uat-'), 'a deploy goes to the real addresses only (S56)');
  for (const s of MUSEUMS) for (const e of [hosting(s).environments.production]) { assert.ok(today.includes(`pattern = "${e.host}"`)); assert.ok(today.includes(`name = "${e.worker}"`)); }
});
