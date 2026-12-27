// The rules of the common Worker, tried on small made-up museums. The real files are tried by tools/check-live.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeHandler, museumOf, MUSEUMS } from '../src/handler.js';

const store = {}, files = {};
for (const m of MUSEUMS) {
  files[m] = ['/index.html', '/404.html', '/about/index.html', `/only-${m}/index.html`, '/assets/site.css', '/sound.ogg'];
  for (const f of files[m]) store[`/${m}${f}`] = f === '/sound.ogg' ? '0123456789' : `${m} ${f}`;
}
const asked = [];
const ASSETS = { fetch: async (r) => { const p = new URL(r.url).pathname; asked.push(p); return p in store ? new Response(store[p], { headers: { etag: '"x"' } }) : new Response('', { status: 404 }); } };
const handle = makeHandler({ files, version: { id: 'v' }, scriptHashes: ["'sha256-abc'"] });
const get = (u, init, stage = 'production') => handle(new Request(u, init), { ASSETS, STAGE: stage });
const at = (m, p, init) => get(`https://${m}.islam.museum${p}`, init);

test('each host answers with its own museum only', async () => {
  for (const m of MUSEUMS) {
    assert.equal(await (await at(m, '/')).text(), `${m} /index.html`);
    for (const other of MUSEUMS.filter((o) => o !== m)) {
      for (const p of [`/only-${other}/`, `/${other}/index.html`, `/../${other}/index.html`, `/..%2F${other}/index.html`, `/%2e%2e/${other}/`, `//${other}/index.html`, `/..%5C${other}/index.html`]) {
        const r = await at(m, p);
        assert.equal(r.status, 404, `${m}${p}`);
        assert.equal(await r.text(), `${m} /404.html`);
      }
    }
  }
});
test('every question to the store begins with the folder of the host', async () => {
  asked.length = 0;
  await at('judaism', '/'); await at('judaism', '/nothing'); await at('judaism', '/../hinduism/');
  assert.ok(asked.length === 3 && asked.every((p) => p.startsWith('/judaism/')), asked.join(' '));
});
test('an unknown host, a former test host and a missing stage get nothing', async () => {
  for (const [u, stage] of [['https://islam.museum/', 'production'], ['https://uat-judaism.islam.museum/', 'production'], ['https://judaism.islam.museum/', 'test'],
    ['https://judaism.islam.museum.example.org/', 'production'], ['https://egypt.islam.museum/', 'production'], ['https://judaism.islam.museum/', undefined], ['https://judaism.islam.museum/', 'constructor']]) {
    const r = await handle(new Request(u), { ASSETS, STAGE: stage });
    assert.equal(r.status, 404, u); assert.equal(await r.text(), 'Not found\n');
  }
  assert.equal(museumOf('JUDAISM.islam.museum', 'production'), null);
});
test('an address without its last slash is led to the page, inside the same host', async () => {
  const r = await at('buddhism', '/about?x=1');
  assert.equal(r.status, 301); assert.equal(r.headers.get('location'), '/about/?x=1');
});
test('http is led to https', async () => {
  const r = await get('http://judaism.islam.museum/about/');
  assert.equal(r.status, 301); assert.equal(r.headers.get('location'), 'https://judaism.islam.museum/about/');
});
test('nothing can be written', async () => { assert.equal((await at('judaism', '/', { method: 'POST', body: 'x' })).status, 405); });
test('every robot and AI agent is let in, and an address without a page is not kept', async () => {
  for (const p of ['/', '/assets/site.css', '/robots.txt', '/sitemap.xml']) {
    const h = (await at('hinduism', p)).headers;
    assert.equal(h.get('x-robots-tag'), 'all', p); assert.equal(h.get('content-signal'), 'ai-train=yes, search=yes, ai-input=yes', p);
  }
  assert.equal((await at('hinduism', '/nothing')).headers.get('x-robots-tag'), 'noindex');
  const robots = await (await at('hinduism', '/robots.txt')).text();
  assert.match(robots, /^Allow: \/$/m); assert.match(robots, /^Content-Signal: ai-train=yes, search=yes, ai-input=yes$/m);
  assert.match(robots, /^Sitemap: https:\/\/hinduism\.islam\.museum\/sitemap\.xml$/m); assert.doesNotMatch(robots, /Disallow/);
});
test('the sitemap names every page of its museum and none of another', async () => {
  const r = await at('judaism', '/sitemap.xml'); assert.match(r.headers.get('content-type'), /application\/xml/);
  const at_ = [...(await r.text()).matchAll(/<loc>([^<]+)</g)].map((x) => x[1]);
  assert.deepEqual(at_, ['/', '/about/', '/only-judaism/'].map((p) => `https://judaism.islam.museum${p}`));
});
test('the version names the museum and the stage', async () => { assert.deepEqual(await (await at('judaism', '/version.json')).json(), { museum: 'judaism', stage: 'production', id: 'v' }); });
test('sound can be asked for in parts', async () => {
  const part = async (range) => { const r = await at('judaism', '/sound.ogg', { headers: { range } }); return [r.status, r.headers.get('content-range'), await r.text()]; };
  assert.deepEqual(await part('bytes=2-4'), [206, 'bytes 2-4/10', '234']);
  assert.deepEqual(await part('bytes=7-'), [206, 'bytes 7-9/10', '789']);
  assert.deepEqual(await part('bytes=-3'), [206, 'bytes 7-9/10', '789']);
  assert.deepEqual(await part('bytes=20-'), [416, 'bytes */10', '']);
});
test('a store that does not answer gives 503, not another page', async () => {
  const r = await handle(new Request('https://judaism.islam.museum/'), { STAGE: 'production', ASSETS: { fetch: async () => new Response('', { status: 500 }) } });
  assert.equal(r.status, 503);
});
// A museum in its built form: its own robots.txt and sitemap, former addresses, and pictures in the bucket.
const bucket = { 'judaism/media/met/1-960.avif': '0123456789', 'hinduism/media/met/2-960.avif': 'other' };
const looked = [];
const MEDIA = {
  head: async (k) => { looked.push(k); return k in bucket ? { size: bucket[k].length, httpEtag: '"m"' } : null; },
  get: async (k, o = {}) => { looked.push(k); if (!(k in bucket)) return null; const t = bucket[k]; const same = o.onlyIf?.get?.('if-none-match') === '"m"'; return { size: t.length, httpEtag: '"m"', body: same ? undefined : o.range ? t.slice(o.range.offset, o.range.offset + o.range.length) : t }; },
};
const own = makeHandler({ files: { ...files, judaism: [...files.judaism, '/robots.txt', '/sitemap.xml'] }, version: { id: 'v' }, scriptHashes: ["'sha256-abc'"], built: ['judaism'], redirects: { judaism: { '/passage/': '/texts/' } } });
const ownAt = (m, p, init, env = {}) => own(new Request(`https://${m}.islam.museum${p}`, init), { ASSETS, STAGE: 'production', MEDIA, ...env });
test('a built museum has the strict policy and its own files, and the others stay as they were', async () => {
  store['/judaism/robots.txt'] = 'own robots';
  const page = await ownAt('judaism', '/');
  assert.equal(page.status, 200); assert.match(page.headers.get('content-security-policy'), /script-src 'self';/); assert.doesNotMatch(page.headers.get('content-security-policy'), /script-src[^;]*sha256|style-src[^;]*unsafe/);
  assert.equal(page.headers.get('x-robots-tag'), 'all'); assert.equal(page.headers.get('content-signal'), 'ai-train=yes, search=yes, ai-input=yes');
  assert.equal(await (await ownAt('judaism', '/robots.txt')).text(), 'own robots');
  assert.match((await ownAt('hinduism', '/')).headers.get('content-security-policy'), /sha256-abc/);
  const lost = await ownAt('judaism', '/nothing/'); assert.equal(lost.status, 404); assert.match(lost.headers.get('x-robots-tag'), /noindex/);
});
test('a former address leads to the new one, in its own museum only', async () => {
  for (const p of ['/passage/?x=1', '/passage?x=1']) { const r = await ownAt('judaism', p); assert.equal(r.status, 301); assert.equal(r.headers.get('location'), '/texts/?x=1'); }
  assert.equal((await ownAt('hinduism', '/passage/')).status, 404);
});
test('a picture comes from the folder of its museum, whole, in parts, or not again', async () => {
  looked.length = 0;
  const r = await ownAt('judaism', '/media/met/1-960.avif');
  assert.equal(await r.text(), '0123456789'); assert.equal(r.headers.get('content-type'), 'image/avif'); assert.match(r.headers.get('cache-control'), /immutable/);
  const part = await ownAt('judaism', '/media/met/1-960.avif', { headers: { range: 'bytes=2-4' } });
  assert.deepEqual([part.status, await part.text(), part.headers.get('content-range')], [206, '234', 'bytes 2-4/10']);
  assert.equal((await ownAt('judaism', '/media/met/1-960.avif', { headers: { range: 'bytes=20-' } })).status, 416);
  assert.equal((await ownAt('judaism', '/media/met/1-960.avif', { headers: { 'if-none-match': '"m"' } })).status, 304);
  assert.equal(await (await ownAt('judaism', '/media/met/1-960.avif', { method: 'HEAD' })).text(), '');
  for (const p of ['/media/met/2-960.avif', '/media/', '/media/../../hinduism/media/met/2-960.avif', '/media/..%2F..%2Fhinduism/media/met/2-960.avif', '/media//x']) assert.equal((await ownAt('judaism', p)).status, 404, p);
  assert.equal((await ownAt('hinduism', '/media/met/2-960.avif')).status, 404, 'a museum with its first pages asks no bucket');
  assert.ok(looked.every((k) => k.startsWith('judaism/media/')), looked.join(' '));
  assert.equal((await ownAt('judaism', '/media/met/1-960.avif', {}, { MEDIA: { get: async () => { throw new Error('x'); } } })).status, 503);
});
test('the settings name exactly our four real hosts, our own bucket, and no other Worker', () => {
  const t = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');
  const hosts = [...t.matchAll(/pattern = "([^"]+)"/g)].map((x) => x[1]).sort();
  assert.deepEqual(hosts, MUSEUMS.map((m) => `${m}.islam.museum`).sort());
  assert.ok(!/kv_namespaces|services/.test(t));
  assert.deepEqual([...t.matchAll(/bucket_name = "([^"]+)"/g)].map((x) => x[1]), ['religion-museums']);
  const sites = JSON.parse(readFileSync(new URL('../sites.json', import.meta.url), 'utf8'));
  for (const m of MUSEUMS) assert.ok(['prototype', 'dist'].includes(sites[m]), m);
  assert.deepEqual([...t.matchAll(/^name = "([^"]+)"/gm)].map((x) => x[1]), ['religion-museums-none', 'religion-museums']);
});
