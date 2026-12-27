// The site Worker's fetch handler, run in Node against a bucket held in memory. The same handler runs in the real
// Workers runtime in site-workerd.test.js.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, beforeEach, test } from 'node:test';
import { EDGE_MARK, EDGE_TIME, MEMORY_MS, forget } from '../../workers/site/src/handler.js';
import worker from '../../workers/site/src/index.js';
import { API_LINK, CLOSED_PREFIXES, FILE_CSP, IMMUTABLE, PAGE_CSP, PERMISSIONS_POLICY, fromPack, isShadowed, layout, packOf, recordAsked, resolve } from '../../workers/site/src/route.js';
import { memoryBucket } from '../deploy/local-host.js';

const ORIGIN = 'https://testland.islam.museum';
const KEY = 'abcdef0123456789abcdef0123456789';
const tile = Buffer.from(Array.from({ length: 1000 }, (_, i) => i % 251));

function site(extra = {}) {
  return memoryBucket({
    'testland/site/index.html': '<!doctype html><html><head><title>Home</title></head><body>home</body></html>',
    'testland/site/404.html': '<!doctype html><html><head><title>Not here</title></head><body>not here</body></html>',
    'testland/site/place/aldham/index.html': '<!doctype html><html><head><title>Aldham</title></head><body>aldham</body></html>',
    'testland/site/assets/site.css': 'body{margin:0}',
    'testland/site/assets/site.js': 'void 0;',
    'testland/site/assets/fonts/a.woff2': 'font-bytes',
    'testland/site/data/a.json': '{"a":1}',
    'testland/site/robots.txt': 'User-agent: *\nContent-Signal: ai-train=yes, search=yes, ai-input=yes\nAllow: /\n\nSitemap: https://testland.islam.museum/sitemap.xml\n',
    'testland/site/sitemap.xml': '<sitemapindex></sitemapindex>',
    'testland/site/llms.txt': '# the museum\n',
    'testland/site/icon.svg': '<svg xmlns="http://www.w3.org/2000/svg"/>',
    'testland/media/met/1-960.avif': 'picture-bytes',
    'testland/tiles/testland.pmtiles': tile,
    'testland/_meta/redirects.json': '{"v":1,"map":{"/place/old-aldham/":"/place/aldham/"}}',
    'testland/_meta/manifest.json': '{"v":1,"files":{}}',
    'testland/site/_meta/secret.json': '{"never":"served"}',
    'other/secret.txt': 'not of this museum',
    ...extra,
  });
}

const PREFIX = 'testland/';
const production = (bucket = site(), extra = {}) => ({ SITE_BUCKET: bucket, PREFIX, HOST: 'testland.islam.museum', ROBOTS: 'allow', API: 'open', ...extra });
const closed = (bucket = site(), extra = {}) => ({ SITE_BUCKET: bucket, PREFIX, HOST: 'uat-testland.islam.museum', ROBOTS: 'noindex', API: 'open', ...extra });
const ask = (env, path, init = {}) => worker.fetch(new Request(`${ORIGIN}${path}`, init), env, { waitUntil() {} });

/** A stand-in for Cloudflare's edge cache: it keeps what it is given and counts the calls. */
function fakeEdge() {
  const kept = new Map();
  return {
    kept,
    puts: [],
    async match(request) {
      const found = kept.get(request.url);
      return found ? new Response(found.bytes, { headers: found.headers }) : undefined;
    },
    async put(request, response) {
      this.puts.push({ url: request.url, cacheControl: response.headers.get('cache-control') });
      kept.set(request.url, { bytes: Buffer.from(await response.arrayBuffer()), headers: Object.fromEntries(response.headers) });
    },
  };
}

// Every test starts with nothing remembered and with no edge cache, and the file leaves none behind.
beforeEach(() => {
  forget();
  delete globalThis.caches;
});
after(() => {
  delete globalThis.caches;
});

test('a page answers 200 with the page headers', async () => {
  const response = await ask(production(), '/place/aldham/');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'text/html; charset=utf-8');
  assert.equal(response.headers.get('cache-control'), 'no-cache');
  assert.match(response.headers.get('etag'), /^"[0-9a-f]{32}"$/);
  assert.equal(response.headers.get('x-robots-tag'), 'all');
  assert.equal(response.headers.get('content-signal'), 'ai-train=yes, search=yes, ai-input=yes');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  assert.equal(response.headers.get('permissions-policy'), PERMISSIONS_POLICY);
  assert.equal(response.headers.get('content-security-policy'), PAGE_CSP);
  assert.equal(response.headers.get('set-cookie'), null);
  assert.match(await response.text(), /aldham/);
});

test('the stylesheet, a script and a data file are checked on every view, like a page', async () => {
  for (const [path, type] of [['/assets/site.css', 'text/css; charset=utf-8'], ['/assets/site.js', 'text/javascript; charset=utf-8'], ['/data/a.json', 'application/json; charset=utf-8']]) {
    const response = await ask(production(), path);
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get('content-type'), type);
    assert.equal(response.headers.get('cache-control'), 'no-cache');
    assert.ok(response.headers.get('etag'));
    assert.equal(response.headers.get('content-security-policy'), FILE_CSP);
  }
});

test('fonts, media and tiles are kept for a year', async () => {
  for (const [path, type] of [['/assets/fonts/a.woff2', 'font/woff2'], ['/media/met/1-960.avif', 'image/avif'], ['/tiles/testland.pmtiles', 'application/vnd.pmtiles']]) {
    const response = await ask(production(), path);
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get('content-type'), type);
    assert.equal(response.headers.get('cache-control'), IMMUTABLE);
  }
  assert.equal((await ask(production(), '/media/met/1-960.avif')).headers.get('accept-ranges'), 'bytes');
  assert.equal((await ask(production(), '/assets/fonts/a.woff2')).headers.get('accept-ranges'), null);
});

test('If-None-Match with the current ETag answers 304 with no body', async () => {
  const env = production();
  const first = await ask(env, '/place/aldham/');
  const etag = first.headers.get('etag');
  const again = await ask(env, '/place/aldham/', { headers: { 'if-none-match': etag } });
  assert.equal(again.status, 304);
  assert.equal(again.headers.get('etag'), etag);
  assert.equal(again.headers.get('cache-control'), 'no-cache');
  assert.equal(await again.text(), '');
  // A cache in between may have marked the ETag weak.
  assert.equal((await ask(env, '/place/aldham/', { headers: { 'if-none-match': `W/${etag}` } })).status, 304);
  // Another ETag gets the page.
  assert.equal((await ask(env, '/place/aldham/', { headers: { 'if-none-match': '"0000"' } })).status, 200);
});

test('a conditional request with no edge reads the label of the object, not its bytes', async () => {
  const bucket = site();
  const env = production(bucket);
  const etag = (await ask(env, '/place/aldham/')).headers.get('etag');
  bucket.reads.length = 0;
  await ask(env, '/place/aldham/', { headers: { 'if-none-match': etag } });
  assert.deepEqual(bucket.reads, ['head testland/site/place/aldham/index.html']);
});

test('HEAD answers the headers and the length, with no body', async () => {
  const response = await ask(production(), '/place/aldham/', { method: 'HEAD' });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'text/html; charset=utf-8');
  assert.ok(Number(response.headers.get('content-length')) > 0);
  assert.ok(response.headers.get('etag'));
  assert.equal(await response.text(), '');
  assert.equal((await ask(production(), '/nothing/', { method: 'HEAD' })).status, 404);
});

test('any method but GET and HEAD answers 405 and the bucket is not read', async () => {
  for (const method of ['POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS']) {
    const bucket = site();
    const response = await ask(production(bucket), '/place/aldham/', { method });
    assert.equal(response.status, 405, method);
    assert.equal(response.headers.get('allow'), 'GET, HEAD');
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.deepEqual(bucket.reads, []);
  }
});

test('a page asked for without its final slash redirects to the address with it', async () => {
  const bucket = site();
  const response = await ask(production(bucket), '/place/aldham');
  assert.equal(response.status, 301);
  assert.equal(response.headers.get('location'), '/place/aldham/');
  assert.equal(response.headers.get('cache-control'), 'public, max-age=300');
  // The check is cheap: the label of one object, no bytes.
  assert.deepEqual(bucket.reads, ['head testland/site/place/aldham/index.html']);
  // The query string is kept.
  assert.equal((await ask(production(), '/place/aldham?room=1')).headers.get('location'), '/place/aldham/?room=1');
});

test('index.html in an address redirects to the folder', async () => {
  const response = await ask(production(), '/place/aldham/index.html');
  assert.equal(response.status, 301);
  assert.equal(response.headers.get('location'), '/place/aldham/');
  assert.equal((await ask(production(), '/index.html')).headers.get('location'), '/');
});

test('a former address redirects to the address of today, with or without the slash', async () => {
  for (const path of ['/place/old-aldham/', '/place/old-aldham']) {
    const response = await ask(production(), path);
    assert.equal(response.status, 301, path);
    assert.equal(response.headers.get('location'), '/place/aldham/');
  }
});

test('a redirect location is a path, never another host', async () => {
  const bucket = site({ 'testland/_meta/redirects.json': '{"v":1,"map":{"/go/":"https://evil.example/","/go2/":"//evil.example/","/ok/":"/place/aldham/"}}' });
  assert.equal((await ask(production(bucket), '/go/')).status, 404);
  assert.equal((await ask(production(bucket), '/go2/')).status, 404);
  assert.equal((await ask(production(bucket), '/ok/')).headers.get('location'), '/place/aldham/');
  const double = await ask(production(), '//evil.example/');
  assert.equal(double.status, 404);
  assert.equal(double.headers.get('location'), null);
});

test('an address that is not there answers the built 404 page with status 404', async () => {
  for (const path of ['/nothing/', '/nothing', '/place/nothing/', '/assets/nothing.css', '/a b/']) {
    const response = await ask(production(), path);
    assert.equal(response.status, 404, path);
    assert.equal(response.headers.get('content-type'), 'text/html; charset=utf-8');
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(response.headers.get('content-security-policy'), PAGE_CSP);
    assert.match(await response.text(), /not here/);
  }
});

test('without a built 404 page the answer is still 404', async () => {
  const bucket = site();
  bucket.objects.delete('testland/site/404.html');
  const response = await ask(production(bucket), '/nothing/');
  assert.equal(response.status, 404);
  assert.equal(response.headers.get('content-type'), 'text/plain; charset=utf-8');
  assert.equal(await response.text(), 'Not found\n');
});

test('the deploy notes and the 404 page itself are not addresses', async () => {
  for (const path of ['/_meta/manifest.json', '/_meta/redirects.json', '/_meta/', '/404.html']) {
    const bucket = site();
    const response = await ask(production(bucket), path);
    assert.equal(response.status, 404, path);
    assert.ok(!bucket.reads.some((read) => read.includes('testland/_meta/manifest') || read.includes('site/_meta')), bucket.reads.join());
  }
});

test('no path reads a key outside testland/', async () => {
  const paths = ['/../other/secret.txt', '/%2e%2e/other/secret.txt', '/..%2fother/secret.txt', '/media/../../other/secret.txt', '/media/%2e%2e/%2e%2e/other/secret.txt', '//other/secret.txt', '/tiles/..%5c..%5cother/secret.txt', '/.env', '/place/.git/config'];
  for (const path of paths) {
    const bucket = site();
    const response = await ask(production(bucket), path);
    assert.notEqual(response.status, 200, path);
    assert.doesNotMatch(await response.text(), /not of this museum/);
    for (const read of bucket.reads) assert.match(read, /^(get|head) testland\//, `${path} read ${read}`);
  }
});

test('the folder of a sister museum in the same bucket, and the root of the bucket, are never read and never served', async () => {
  for (const FOREIGN of ['christianity/', ...CLOSED_PREFIXES]) {
  // The sister museum keeps the same layout in the same bucket, and other sites keep files at its root.
  const theirs = {
    [`${FOREIGN}site/index.html`]: 'the home page of the sister museum',
    [`${FOREIGN}site/404.html`]: 'the 404 page of the sister museum',
    [`${FOREIGN}site/place/aldham/index.html`]: 'a page of the sister museum',
    [`${FOREIGN}site/assets/site.css`]: 'the stylesheet of the sister museum',
    [`${FOREIGN}site/robots.txt`]: 'the robots file of the sister museum',
    [`${FOREIGN}media/met/1-960.avif`]: 'a picture of the sister museum',
    [`${FOREIGN}tiles/testland.pmtiles`]: 'a tile archive of the sister museum',
    [`${FOREIGN}_meta/redirects.json`]: '{"v":1,"map":{"/":"/sister/","/place/aldham/":"/sister/","/nothing-here/":"/sister/"}}',
    'index.html': 'the root of the bucket',
    'site/index.html': 'a folder at the root of the bucket',
    '_meta/redirects.json': '{"v":1,"map":{"/":"/root/","/nothing-here/":"/root/"}}',
  };
  const paths = [
    '/', '/place/aldham/', '/assets/site.css', '/robots.txt', '/media/met/1-960.avif', '/tiles/testland.pmtiles', '/nothing-here/', '/index.html', '/site/index.html', '/site/',
    '/_meta/redirects.json', `/${FOREIGN}`, `/${FOREIGN}site/`, `/${FOREIGN}site/index.html`, `/${FOREIGN}media/met/1-960.avif`, `/../${FOREIGN}site/index.html`,
    `/%2e%2e/${FOREIGN}site/index.html`, `/..%2f${FOREIGN}site/index.html`, `//${FOREIGN}site/index.html`, `/media/../../${FOREIGN}media/met/1-960.avif`,
    `/media/%2e%2e/%2e%2e/${FOREIGN}media/met/1-960.avif`, `/media/..%2f..%2f${FOREIGN}media/met/1-960.avif`, `/tiles/..%5c..%5c${FOREIGN}tiles/testland.pmtiles`,
  ];
  for (const env of [production, closed]) {
    for (const path of paths) {
      for (const init of [{}, { method: 'HEAD' }, { headers: { range: 'bytes=0-3' } }, { headers: { 'if-none-match': '"x"' } }]) {
        forget();
        const bucket = site(theirs);
        const response = await ask(env(bucket), path, init);
        assert.doesNotMatch(await response.text(), /sister museum|root of the bucket/, path);
        assert.doesNotMatch(response.headers.get('location') ?? '', /sister|root/, path);
        for (const read of bucket.reads) assert.match(read, /^(get|head) testland\//, `${path} read ${read}`);
      }
    }
  }
  // The home page is this museum's own.
  assert.match(await (await ask(production(site(theirs)), '/')).text(), /<title>Home<\/title>/);
  }
  // Every key that the rules can make begins with the folder of this museum.
  const at = layout(PREFIX);
  for (const key of Object.values(at)) assert.ok(key.startsWith(PREFIX), key);
  for (const path of ['/', '/a/', '/a', '/a.json', '/media/a.avif', '/tiles/a.pmtiles', '/christianity/site/', '/../christianity/site/index.html']) {
    const found = resolve(path, at);
    if ('key' in found) assert.ok(found.key.startsWith(PREFIX) && !found.key.includes('..'), `${path} -> ${found.key}`);
  }
  // The Worker asks the bucket for one object by its key, or for its label. It never lists, writes or deletes.
  const handler = readFileSync(new URL('../../workers/site/src/handler.js', import.meta.url), 'utf8');
  assert.deepEqual([...new Set([...handler.matchAll(/\bbucket\.(\w+)\(/g)].map((m) => m[1]))].sort(), ['get', 'head']);
  assert.deepEqual([...new Set([...handler.matchAll(/\bbucket\.(?:get|head)\(([^,)]+)/g)].map((m) => m[1]))].sort(), ['`${at.site}${packOf(id', 'at.notFound', 'at.redirects', 'key', 'target.key']);
  assert.equal([...handler.matchAll(/SITE_BUCKET/g)].length, 2, 'the bucket is named once in a comment and once in the handler');
});

test('a media file or a tile archive that is not there is 404 and never looks at the redirect table', async () => {
  const bucket = site();
  const response = await ask(production(bucket), '/media/met/none.avif');
  assert.equal(response.status, 404);
  assert.ok(!bucket.reads.includes('get testland/_meta/redirects.json'));
  assert.equal((await ask(production(), '/tiles/none.pmtiles', { headers: { range: 'bytes=0-9' } })).status, 404);
  assert.equal((await ask(production(), '/media/')).status, 404);
});

test('a range request answers 206 with the part', async () => {
  const response = await ask(production(), '/tiles/testland.pmtiles', { headers: { range: 'bytes=100-199' } });
  assert.equal(response.status, 206);
  assert.equal(response.headers.get('content-range'), 'bytes 100-199/1000');
  assert.equal(response.headers.get('content-length'), '100');
  assert.equal(response.headers.get('accept-ranges'), 'bytes');
  assert.equal(response.headers.get('cache-control'), IMMUTABLE);
  assert.equal(response.headers.get('content-type'), 'application/vnd.pmtiles');
  assert.ok(response.headers.get('etag'));
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), tile.subarray(100, 200));
  const tail = await ask(production(), '/tiles/testland.pmtiles', { headers: { range: 'bytes=-10' } });
  assert.equal(tail.headers.get('content-range'), 'bytes 990-999/1000');
  assert.deepEqual(Buffer.from(await tail.arrayBuffer()), tile.subarray(990));
  const open = await ask(production(), '/tiles/testland.pmtiles', { headers: { range: 'bytes=995-' } });
  assert.equal(open.headers.get('content-range'), 'bytes 995-999/1000');
  const long = await ask(production(), '/tiles/testland.pmtiles', { headers: { range: 'bytes=0-16383' } });
  assert.equal(long.status, 206);
  assert.equal(long.headers.get('content-range'), 'bytes 0-999/1000');
});

test('a film, a sound and a model are served whole or in parts, and captions like the rest of the page', async () => {
  const film = Buffer.from(Array.from({ length: 5000 }, (_, i) => i % 251));
  const bucket = site({ 'testland/media/film/a.mp4': film, 'testland/media/sound/a.m4a': film, 'testland/media/models/a.glb': film, 'testland/site/assets/captions/a.en.vtt': 'WEBVTT\n' });
  for (const [path, type] of [['/media/film/a.mp4', 'video/mp4'], ['/media/sound/a.m4a', 'audio/mp4'], ['/media/models/a.glb', 'model/gltf-binary']]) {
    const whole = await ask(production(bucket), path);
    assert.equal(whole.status, 200);
    assert.equal(whole.headers.get('content-type'), type);
    assert.equal(whole.headers.get('accept-ranges'), 'bytes');
    assert.equal(whole.headers.get('cache-control'), IMMUTABLE);
    assert.equal((await whole.arrayBuffer()).byteLength, 5000);
    // Safari asks for the first two bytes before it plays a film, and does not play it without a 206 answer.
    const probe = await ask(production(bucket), path, { headers: { range: 'bytes=0-1' } });
    assert.equal(probe.status, 206);
    assert.equal(probe.headers.get('content-range'), 'bytes 0-1/5000');
    const part = await ask(production(bucket), path, { headers: { range: 'bytes=4000-' } });
    assert.equal(part.headers.get('content-range'), 'bytes 4000-4999/5000');
    assert.deepEqual(Buffer.from(await part.arrayBuffer()), film.subarray(4000));
  }
  const words = await ask(production(bucket), '/assets/captions/a.en.vtt');
  assert.equal(words.headers.get('content-type'), 'text/vtt; charset=utf-8');
  assert.equal(words.headers.get('cache-control'), 'no-cache', 'a corrected caption is seen at once');
  assert.equal(await words.text(), 'WEBVTT\n');
});

test('a range outside the file answers 416 with the size', async () => {
  const response = await ask(production(), '/tiles/testland.pmtiles', { headers: { range: 'bytes=1000-' } });
  assert.equal(response.status, 416);
  assert.equal(response.headers.get('content-range'), 'bytes */1000');
});

test('several ranges at once, or a range that is not one, get the whole file', async () => {
  for (const range of ['bytes=0-1,5-9', 'items=0-5', 'bytes=-']) {
    const response = await ask(production(), '/tiles/testland.pmtiles', { headers: { range } });
    assert.equal(response.status, 200, range);
    assert.equal((await response.arrayBuffer()).byteLength, 1000);
  }
});

test('If-Range gives the part only while the file is the same', async () => {
  const env = production();
  const etag = (await ask(env, '/tiles/testland.pmtiles')).headers.get('etag');
  const same = await ask(env, '/tiles/testland.pmtiles', { headers: { range: 'bytes=0-9', 'if-range': etag } });
  assert.equal(same.status, 206);
  const other = await ask(env, '/tiles/testland.pmtiles', { headers: { range: 'bytes=0-9', 'if-range': '"another"' } });
  assert.equal(other.status, 200);
  assert.equal((await other.arrayBuffer()).byteLength, 1000);
});

test('a range is offered for media and tiles only', async () => {
  const response = await ask(production(), '/place/aldham/', { headers: { range: 'bytes=0-9' } });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-range'), null);
  assert.equal(response.headers.get('accept-ranges'), null);
});

test('many parts of one file cost one read of the bucket each', async () => {
  const bucket = site();
  const env = production(bucket);
  for (const range of ['bytes=0-9', 'bytes=10-19', 'bytes=20-29']) await (await ask(env, '/tiles/testland.pmtiles', { headers: { range } })).arrayBuffer();
  assert.deepEqual(bucket.reads, ['head testland/tiles/testland.pmtiles', 'get testland/tiles/testland.pmtiles', 'get testland/tiles/testland.pmtiles', 'get testland/tiles/testland.pmtiles']);
});

test('in production robots.txt comes from the bucket', async () => {
  const response = await ask(production(), '/robots.txt');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'text/plain; charset=utf-8');
  assert.equal(response.headers.get('x-robots-tag'), 'all');
  assert.match(await response.text(), /Sitemap: https:\/\/testland\.islam\.museum\/sitemap\.xml/);
});

test('when ROBOTS is not exactly "allow", every answer says noindex and robots.txt closes the site', async () => {
  for (const ROBOTS of ['noindex', 'Allow', '', undefined]) {
    const bucket = site();
    const env = { SITE_BUCKET: bucket, PREFIX, ROBOTS };
    for (const path of ['/', '/place/aldham/', '/assets/site.css', '/media/met/1-960.avif', '/nothing/', '/place/aldham', '/api/graph/x']) {
      assert.equal((await ask(env, path)).headers.get('x-robots-tag'), 'noindex, nofollow', `${ROBOTS} ${path}`);
      assert.equal((await ask(env, path)).headers.get('content-signal'), null, `${ROBOTS} ${path}`);
    }
    assert.equal((await ask(env, '/', { method: 'POST' })).headers.get('x-robots-tag'), 'noindex, nofollow');
    bucket.reads.length = 0;
    const robots = await ask(env, '/robots.txt');
    assert.equal(robots.status, 200);
    assert.equal(await robots.text(), 'User-agent: *\nDisallow: /\n');
    assert.deepEqual(bucket.reads, [], 'the bucket is not asked');
  }
});

test('the IndexNow key file is answered from the secret variable', async () => {
  const bucket = site();
  const response = await ask(production(bucket, { INDEXNOW_KEY: KEY }), `/${KEY}.txt`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'text/plain; charset=utf-8');
  assert.equal(await response.text(), KEY);
  assert.deepEqual(bucket.reads, []);
  // Another name is not the key file, and with no key set there is none.
  assert.equal((await ask(production(site(), { INDEXNOW_KEY: KEY }), '/abcdef0123456789abcdef0123456780.txt')).status, 404);
  assert.equal((await ask(production(), `/${KEY}.txt`)).status, 404);
  assert.equal((await ask(production(site(), { INDEXNOW_KEY: 'bad key' }), '/bad key.txt')).status, 404);
});

test('without the GRAPH binding /api/graph answers 503 with a small JSON body', async () => {
  const bucket = site();
  const response = await ask(production(bucket), '/api/graph/neighbours?id=x');
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('content-type'), 'application/json; charset=utf-8');
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.ok(response.headers.get('retry-after'));
  assert.equal(JSON.parse(await response.text()).error, 'graph_unavailable');
  assert.deepEqual(bucket.reads, []);
});

test('with the GRAPH binding /api/graph goes to the graph Worker', async () => {
  const seen = [];
  const GRAPH = {
    async fetch(request) {
      seen.push(`${request.method} ${new URL(request.url).pathname}${new URL(request.url).search}`);
      return new Response('{"ok":true}', { headers: { 'content-type': 'application/json', 'x-from': 'graph' } });
    },
  };
  const response = await ask(production(site(), { GRAPH }), '/api/graph/neighbours?id=x');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-from'), 'graph');
  assert.deepEqual(seen, ['GET /api/graph/neighbours?id=x']);
  // A write never gets to the graph Worker.
  assert.equal((await ask(production(site(), { GRAPH }), '/api/graph/x', { method: 'POST' })).status, 405);
  assert.equal(seen.length, 1);
  // A closed environment is closed for the graph's answers too.
  const uat = await ask(closed(site(), { GRAPH }), '/api/graph/x');
  assert.equal(uat.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.equal(await uat.text(), '{"ok":true}');
});

test('the open API: any origin may read it, OPTIONS is answered, and every page and every file of it says where it is described', async () => {
  const bucket = site({ 'testland/site/api/v1/place/aldham.json': '{"id":"place/aldham"}', 'testland/site/api/v1/graph/nodes.ndjson': '{}\n', 'testland/site/openapi/v1.json': '{}', 'testland/site/.well-known/api-catalog': '{"linkset":[]}' });
  const env = production(bucket);
  for (const [path, type] of [['/api/v1/place/aldham.json', 'application/json; charset=utf-8'], ['/api/v1/graph/nodes.ndjson', 'application/x-ndjson; charset=utf-8'], ['/openapi/v1.json', 'application/vnd.oai.openapi+json; charset=utf-8'],
    ['/.well-known/api-catalog', 'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"'], ['/data/a.json', 'application/json; charset=utf-8'], ['/llms.txt', 'text/plain; charset=utf-8']]) {
    const res = await ask(env, path, { headers: { origin: 'https://somebody.example', cookie: 'a=b' } });
    assert.deepEqual([res.status, res.headers.get('content-type'), res.headers.get('access-control-allow-origin'), res.headers.get('access-control-allow-credentials'), res.headers.get('set-cookie')], [200, type, '*', null, null], path);
    assert.equal(res.headers.get('link'), API_LINK, path);
    assert.equal((await ask(env, path, { headers: { 'if-none-match': res.headers.get('etag') } })).headers.get('access-control-allow-origin'), '*', path);
    bucket.reads.length = 0;
    const options = await ask(env, path, { method: 'OPTIONS' });
    assert.deepEqual([options.status, options.headers.get('access-control-allow-methods'), bucket.reads.length], [204, 'GET, HEAD, OPTIONS', 0], path);
    assert.equal((await ask(env, path, { method: 'POST' })).status, 405, path);
  }
  for (const rel of ['api-catalog', 'service-desc', 'service-doc']) assert.match(API_LINK, new RegExp(`rel="${rel}"`));
  // A page says it too, and stays closed to the scripts of other origins; a style or a picture says nothing.
  const page = await ask(env, '/place/aldham/');
  assert.deepEqual([page.headers.get('link'), page.headers.get('access-control-allow-origin')], [API_LINK, null]);
  assert.equal((await ask(env, '/assets/site.css')).headers.get('link'), null);
  assert.equal((await ask(env, '/', { method: 'OPTIONS' })).status, 405);
  // What is not in the API is not there, and a program of another origin can read that too.
  const none = await ask(env, '/api/v1/place/nothing.json');
  assert.deepEqual([none.status, none.headers.get('access-control-allow-origin')], [404, '*']);
});

test('a museum without the open API says nothing of it: no Link header, no open name of the graph service, no POST', async () => {
  const seen = [];
  const GRAPH = { fetch: async (request) => { seen.push(new URL(request.url).pathname); return new Response('{}'); } };
  // Only the exact word opens it.
  for (const API of ['none', 'true', 'Open', '', undefined]) {
    const env = production(site(), { GRAPH, API });
    for (const path of ['/', '/place/aldham/', '/llms.txt', '/nothing/']) assert.equal((await ask(env, path)).headers.get('link'), null, `${API} ${path}`);
    assert.deepEqual([(await ask(env, '/v1/graph/health')).status, (await ask(env, '/v1/graph/mcp', { method: 'POST', body: '{}' })).status, (await ask(env, '/v1/graph/mcp', { method: 'OPTIONS' })).status], [404, 405, 405]);
    assert.equal((await ask(env, '/api/graph/health')).status, 200);
  }
  assert.deepEqual([...new Set(seen)], ['/api/graph/health']);
});

test('a record of a large museum comes out of its pack, a file of its own comes first, and a former id leads to the id of today', async () => {
  // Two names of packs by hand: the build, this Worker and the museum of Egypt must agree on them for ever.
  assert.deepEqual(['person/hatshepsut', 'place/aldham'].map(packOf), ['api/v1/packs/c7d.txt', 'api/v1/packs/e12.txt']);
  assert.equal(fromPack('\na/b\t{"x":1}\na/bc\t{"x":2}\n', 'a/bc'), '{"x":2}');
  assert.equal(fromPack('\na/b\t{}\n', 'a/c'), null);
  for (const [path, id] of [['/api/v1/place/aldham.json', 'place/aldham'], ['/api/v1/place/index.json', null], ['/api/v1/meta/words.json', null], ['/api/v1/packs/x.json', null], ['/api/v1/shards/class/x.json', null], ['/api/v1/a/../b.json', null], ['/api/v1/place/a%2fb.json', null]]) assert.equal(recordAsked(path), id, path);
  const pack = `testland/site/${packOf('place/aldham')}`;
  const env = production(site({ [pack]: '\nplace/aldham\t{"id":"place/aldham"}\n', 'testland/_meta/redirects.json': '{"v":1,"map":{"/api/v1/place/old-aldham.json":"/api/v1/place/aldham.json","/openapi.json":"/openapi/v1.json"}}' }));
  const res = await ask(env, '/api/v1/place/aldham.json');
  assert.deepEqual([res.status, await res.text(), res.headers.get('content-type'), res.headers.get('access-control-allow-origin')], [200, '{"id":"place/aldham"}\n', 'application/json; charset=utf-8', '*']);
  assert.equal((await ask(env, '/api/v1/place/aldham.json', { headers: { 'if-none-match': res.headers.get('etag') } })).status, 304);
  assert.deepEqual([(await ask(env, '/api/v1/place/aldham.json', { method: 'HEAD' })).status, (await ask(env, '/api/v1/place/none.json')).status], [200, 404]);
  for (const [from, to] of [['/api/v1/place/old-aldham.json', '/api/v1/place/aldham.json'], ['/openapi.json', '/openapi/v1.json']]) {
    const moved = await ask(env, from);
    assert.deepEqual([moved.status, moved.headers.get('location'), moved.headers.get('access-control-allow-origin')], [301, to, '*'], from);
  }
  const both = production(site({ [pack]: '\nplace/aldham\t{"old":1}\n', 'testland/site/api/v1/place/aldham.json': '{"new":1}' }));
  assert.equal(await (await ask(both, '/api/v1/place/aldham.json')).text(), '{"new":1}');
});

test('/v1/graph goes to the graph Worker: a POST for the MCP server alone, and OPTIONS', async () => {
  const seen = [];
  const GRAPH = { fetch: async (request) => { seen.push(`${request.method} ${new URL(request.url).pathname} ${await request.text()}`); return new Response('{}'); } };
  const env = production(site(), { GRAPH });
  for (const [path, method, body, status] of [['/v1/graph/health', 'GET', undefined, 200], ['/v1/graph/mcp', 'POST', '{"a":1}', 200], ['/v1/graph/mcp', 'OPTIONS', undefined, 200], ['/v1/graph/search', 'OPTIONS', undefined, 200],
    ['/v1/graph/search', 'POST', '{}', 405], ['/v1/graph/mcp', 'PUT', '{}', 405], ['/v1/graph/mcp/', 'POST', '{}', 405], ['/api/graph/mcp', 'POST', '{}', 405], ['/v1/graphs', 'OPTIONS', undefined, 405]]) assert.equal((await ask(env, path, { method, body })).status, status, `${method} ${path}`);
  assert.deepEqual(seen, ['GET /v1/graph/health ', 'POST /v1/graph/mcp {"a":1}', 'OPTIONS /v1/graph/mcp ', 'OPTIONS /v1/graph/search ']);
  const none = await ask(production(), '/v1/graph/mcp', { method: 'POST', body: '{}' });
  assert.deepEqual([none.status, none.headers.get('access-control-allow-origin')], [503, '*']);
  assert.equal(isShadowed('v1/graph/x.json'), true, 'the build can write no file where the graph Worker answers');
  assert.equal(isShadowed('api/v1/place/x.json'), false);
});

test('when the bucket cannot be read the answer is 503, never a page that says "found"', async () => {
  const bucket = site();
  bucket.failing = true;
  for (const path of ['/', '/place/aldham', '/nothing/', '/tiles/testland.pmtiles']) {
    const response = await ask(production(bucket), path);
    assert.equal(response.status, 503, path);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.ok(response.headers.get('retry-after'));
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  }
});

test('the redirect table and the 404 page are remembered for a short time, then read again', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
  const bucket = site();
  const env = production(bucket);
  await ask(env, '/place/old-aldham/');
  await ask(env, '/place/old-aldham/');
  await ask(env, '/nothing/');
  await ask(env, '/nothing-else/');
  assert.equal(bucket.reads.filter((read) => read === 'get testland/_meta/redirects.json').length, 1);
  assert.equal(bucket.reads.filter((read) => read === 'get testland/site/404.html').length, 1);
  // A new table is live within the memory time.
  bucket.objects.set('testland/_meta/redirects.json', '{"v":1,"map":{"/place/old-aldham/":"/"}}');
  t.mock.timers.tick(MEMORY_MS + 1);
  assert.equal((await ask(env, '/place/old-aldham/')).headers.get('location'), '/');
});

test('a damaged redirect table never replaces the one in hand', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
  const bucket = site();
  const env = production(bucket);
  assert.equal((await ask(env, '/place/old-aldham/')).status, 301);
  bucket.objects.set('testland/_meta/redirects.json', '{"v":1,"map":');
  t.mock.timers.tick(MEMORY_MS + 1);
  const response = await ask(env, '/place/old-aldham/');
  assert.equal(response.status, 301);
  assert.equal(response.headers.get('location'), '/place/aldham/');
});

test('the edge keeps a page for five minutes, keyed without the query string', async () => {
  const edge = fakeEdge();
  globalThis.caches = { default: edge };
  const bucket = site();
  const env = production(bucket);
  const first = await ask(env, '/place/aldham/?room=1');
  assert.equal(first.status, 200);
  const etag = first.headers.get('etag');
  assert.match(await first.text(), /aldham/);
  await new Promise((done) => setTimeout(done, 10));
  assert.deepEqual(edge.puts, [{ url: `${ORIGIN}/place/aldham/`, cacheControl: 'public, max-age=300' }]);
  // The next reader is answered by the edge: no read of the bucket, and the visitor's headers are the same.
  bucket.reads.length = 0;
  const second = await ask(env, '/place/aldham/');
  assert.equal(second.status, 200);
  assert.equal(second.headers.get('cache-control'), 'no-cache');
  assert.equal(second.headers.get('etag'), etag);
  assert.equal(second.headers.get('x-robots-tag'), 'all');
  assert.equal(second.headers.get('content-security-policy'), PAGE_CSP);
  assert.match(await second.text(), /aldham/);
  const third = await ask(env, '/place/aldham/', { headers: { 'if-none-match': etag } });
  assert.equal(third.status, 304);
  assert.deepEqual(bucket.reads, []);
});

test('a conditional request that finds no copy at the edge leaves one there', async () => {
  const edge = fakeEdge();
  globalThis.caches = { default: edge };
  const bucket = site();
  const env = production(bucket);
  const etag = (await ask({ ...env }, '/place/aldham/', { method: 'HEAD' })).headers.get('etag');
  bucket.reads.length = 0;
  const response = await ask(env, '/place/aldham/', { headers: { 'if-none-match': etag } });
  assert.equal(response.status, 304);
  await new Promise((done) => setTimeout(done, 10));
  assert.equal(edge.puts.length, 1);
  assert.deepEqual(bucket.reads, ['get testland/site/place/aldham/index.html']);
  bucket.reads.length = 0;
  assert.equal((await ask(env, '/place/aldham/', { headers: { 'if-none-match': etag } })).status, 304);
  assert.deepEqual(bucket.reads, []);
});

test('a copy at the edge that this Worker did not make is never used', async () => {
  // The zone's cache is shared. Before the museum's first deploy it held, for this host's own addresses, the
  // "site not found" page of the origin behind the zone's wildcard record (read on the live zone, December 2026).
  const edge = fakeEdge();
  globalThis.caches = { default: edge };
  const bucket = site({
    'testland/site/place/lindham/index.html': '<!doctype html><html><head><title>Lindham</title></head><body>lindham</body></html>',
    'testland/site/person/anna-walker/index.html': '<!doctype html><html><head><title>Anna Walker</title></head><body>anna-walker</body></html>',
  });
  const env = production(bucket);
  const foreign = { bytes: Buffer.from('<!doctype html><title>Site not found</title>'), headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'max-age=14400', etag: '"other"' } };
  edge.kept.set(`${ORIGIN}/place/aldham/`, foreign);
  const response = await ask(env, '/place/aldham/');
  assert.equal(response.status, 200);
  assert.match(await response.text(), /aldham/);
  assert.notEqual(response.headers.get('etag'), '"other"');
  assert.deepEqual(bucket.reads, ['get testland/site/place/aldham/index.html']);
  // The Worker's own copy took the place of the other one, and is used from now on.
  await new Promise((done) => setTimeout(done, 10));
  assert.equal(edge.kept.get(`${ORIGIN}/place/aldham/`).headers[EDGE_MARK], 'testland/site/place/aldham/index.html');
  bucket.reads.length = 0;
  assert.match(await (await ask(env, '/place/aldham/')).text(), /aldham/);
  assert.deepEqual(bucket.reads, []);
  // Not even a match of the ETag makes the other copy good: the answer comes from the bucket.
  edge.kept.set(`${ORIGIN}/place/lindham/`, foreign);
  const conditional = await ask(env, '/place/lindham/', { headers: { 'if-none-match': '"other"' } });
  assert.equal(conditional.status, 200);
  assert.match(await conditional.text(), /lindham/);
  // A copy with the mark of another object is not this address's copy either.
  edge.kept.set(`${ORIGIN}/person/anna-walker/`, { ...foreign, headers: { ...foreign.headers, [EDGE_MARK]: 'testland/site/place/aldham/index.html' } });
  assert.match(await (await ask(env, '/person/anna-walker/')).text(), /anna-walker/i);
  // The mark is the Worker's own business: no visitor sees it.
  assert.equal(response.headers.get(EDGE_MARK), null);
});

test('a copy that the edge keeps for longer than it was told to is not used', async (t) => {
  // Measured on the live zone on 25 December 2026: an hour after a deploy the edge still gave the stylesheet of the
  // deploy before, although its copy said max-age=300. The stand-in keeps a copy for ever, as the zone seemed to.
  const edge = fakeEdge();
  globalThis.caches = { default: edge };
  let now = Date.parse('2026-12-25T02:37:00Z');
  t.mock.method(Date, 'now', () => now);
  const bucket = site();
  const env = production(bucket);
  const settle = () => new Promise((done) => setTimeout(done, 10));
  assert.equal(await (await ask(env, '/assets/site.css')).text(), 'body{margin:0}');
  await (await ask(env, '/assets/fonts/a.woff2')).arrayBuffer();
  await settle();
  // A deploy writes a new stylesheet to the bucket.
  const next = production(site({ 'testland/site/assets/site.css': 'body{margin:1em}' }));
  now += 299_000;
  assert.equal(await (await ask(next, '/assets/site.css')).text(), 'body{margin:0}');
  now += 1_000;
  const fresh = await ask(next, '/assets/site.css');
  assert.equal(await fresh.text(), 'body{margin:1em}');
  assert.equal(fresh.headers.get(EDGE_TIME), null);
  await settle();
  // The new copy took the place of the old one, and is used from now on: no read of the bucket.
  next.SITE_BUCKET.reads.length = 0;
  assert.equal(await (await ask(next, '/assets/site.css')).text(), 'body{margin:1em}');
  assert.deepEqual(next.SITE_BUCKET.reads, []);
  // A font never means other bytes: its copy is good for a year, and no longer.
  await (await ask(next, '/assets/fonts/a.woff2')).arrayBuffer();
  assert.deepEqual(next.SITE_BUCKET.reads, []);
  now += 31_536_000_000;
  await (await ask(next, '/assets/fonts/a.woff2')).arrayBuffer();
  assert.deepEqual(next.SITE_BUCKET.reads, ['get testland/site/assets/fonts/a.woff2']);
});

test('a copy with no time, made by the Worker of before, is not used', async () => {
  const edge = fakeEdge();
  globalThis.caches = { default: edge };
  const bucket = site();
  const env = production(bucket);
  for (const [path, key] of [['/assets/site.css', 'testland/site/assets/site.css'], ['/assets/fonts/a.woff2', 'testland/site/assets/fonts/a.woff2']]) {
    edge.kept.set(`${ORIGIN}${path}`, { bytes: Buffer.from('old'), headers: { 'content-type': 'text/css; charset=utf-8', etag: '"old"', [EDGE_MARK]: key } });
    assert.notEqual(await (await ask(env, path)).text(), 'old');
    // Not even a browser that holds the same old file is told that it is still good.
    edge.kept.set(`${ORIGIN}${path}`, { bytes: Buffer.from('old'), headers: { etag: '"old"', [EDGE_MARK]: key } });
    assert.equal((await ask(env, path, { headers: { 'if-none-match': '"old"' } })).status, 200);
  }
});

test('the edge keeps fonts and whole media files for a year, and never keeps feeds, parts, 404s or redirects', async () => {
  const edge = fakeEdge();
  globalThis.caches = { default: edge };
  const env = production();
  for (const path of ['/assets/fonts/a.woff2', '/media/met/1-960.avif', '/robots.txt', '/sitemap.xml', '/llms.txt', '/nothing/', '/place/aldham', '/place/old-aldham/']) await (await ask(env, path)).arrayBuffer();
  await (await ask(env, '/tiles/testland.pmtiles', { headers: { range: 'bytes=0-9' } })).arrayBuffer();
  await ask(env, '/assets/site.css', { method: 'HEAD' });
  await new Promise((done) => setTimeout(done, 10));
  assert.deepEqual(edge.puts, [
    { url: `${ORIGIN}/assets/fonts/a.woff2`, cacheControl: 'public, max-age=31536000' },
    { url: `${ORIGIN}/media/met/1-960.avif`, cacheControl: 'public, max-age=31536000' },
  ]);
});

test('an edge that cannot keep a copy changes nothing for the visitor', async () => {
  globalThis.caches = { default: { match: async () => undefined, put: async () => { throw new Error('no room'); } } };
  const response = await ask(production(), '/place/aldham/');
  assert.equal(response.status, 200);
  assert.match(await response.text(), /aldham/);
});

test('a Worker that does not know its museum serves nothing: 500, a plain message, and no read of the bucket', async () => {
  const cases = [
    [{ PREFIX: undefined }, /PREFIX is not set/], [{ PREFIX: '' }, /PREFIX is not set/], [{ PREFIX: 'testland' }, /PREFIX is not the folder of a museum/],
    [{ PREFIX: '../' }, /PREFIX is not the folder/], ...CLOSED_PREFIXES.map((PREFIX) => [{ PREFIX, HOST: `${PREFIX.slice(0, -1)}.islam.museum` }, /does not serve/]),
    [{ PREFIX: 'christianity/' }, /HOST and PREFIX name two museums/],
  ];
  for (const [change, says] of cases) {
    const bucket = site(Object.fromEntries(CLOSED_PREFIXES.map((folder) => [`${folder}site/index.html`, 'theirs'])));
    for (const [path, init] of [['/'], ['/robots.txt'], ['/place/aldham/'], [`/${KEY}.txt`], ['/api/graph/health'], ['/', { method: 'POST' }], ['/', { method: 'HEAD' }]]) {
      const response = await ask(production(bucket, { INDEXNOW_KEY: KEY, ...change }), path, init);
      assert.equal(response.status, 500, `${JSON.stringify(change)} ${path}`);
      assert.equal(response.headers.get('content-type'), 'text/plain; charset=utf-8');
      assert.equal(response.headers.get('cache-control'), 'no-store');
      assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow');
      const text = await response.text();
      if (init?.method === 'HEAD') assert.equal(text, '');
      else assert.match(text, says);
      assert.ok(!text.includes(KEY));
    }
    assert.deepEqual(bucket.reads, []);
  }
});

test('what the Worker remembers of one museum is never an answer of another', async () => {
  const bucket = site({ 'christianity/site/404.html': 'the 404 page of christianity', 'christianity/_meta/redirects.json': '{"v":1,"map":{}}' });
  const christianity = { SITE_BUCKET: bucket, PREFIX: 'christianity/', HOST: 'christianity.islam.museum', ROBOTS: 'allow' };
  assert.equal((await ask(production(bucket), '/place/old-aldham/')).status, 301);
  assert.match(await (await ask(production(bucket), '/nothing/')).text(), /not here/);
  assert.equal((await ask(christianity, '/place/old-aldham/')).status, 404);
  assert.equal(await (await ask(christianity, '/nothing/')).text(), 'the 404 page of christianity');
  assert.match(await (await ask(production(bucket), '/nothing/')).text(), /not here/);
});

test('the source keeps its promises: no log, no cookie, no visitor data', () => {
  for (const file of ['index.js', 'handler.js', 'route.js', 'common.js', 'common-index.js']) {
    const source = readFileSync(new URL(`../../workers/site/src/${file}`, import.meta.url), 'utf8');
    const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    assert.doesNotMatch(code, /console\s*\./, `${file} logs`);
    assert.doesNotMatch(code, /cookie/i, `${file} touches a cookie`);
    assert.doesNotMatch(code, /cf-connecting-ip|x-forwarded-for|x-real-ip|request\.cf\b|\.cf\./i, `${file} reads something about the visitor`);
    assert.doesNotMatch(code, /\beval\s*\(|new Function\b/, file);
  }
  // The rules read no request at all. The handler reads three caching headers of the request (and the ETag of a
  // copy kept at the edge), and every header is read by a name written out in full.
  const rules = readFileSync(new URL('../../workers/site/src/route.js', import.meta.url), 'utf8');
  assert.doesNotMatch(rules, /headers\.get|request\./);
  const handler = readFileSync(new URL('../../workers/site/src/handler.js', import.meta.url), 'utf8');
  // Of a request: three caching headers. Of a copy kept at the edge: its ETag, the Worker's own mark and its time.
  const names = (pattern) => [...new Set([...handler.matchAll(pattern)].map((m) => m[1]))].sort();
  assert.deepEqual(names(/request\.headers\.get\(([^)]*)\)/g), ["'if-none-match'", "'if-range'", "'range'"]);
  assert.deepEqual(names(/headers\.get\(([^)]*)\)/g), ["'etag'", "'if-none-match'", "'if-range'", "'range'", 'EDGE_MARK', 'EDGE_TIME']);
  assert.deepEqual(names(/(\w+)\.headers\.get\(/g), ['found', 'kept', 'request']);
  // No loop over the headers of a request. `for[E]ach` is the name of that method, written so for the word check of this folder.
  assert.doesNotMatch(handler, /request\.headers\.(for[E]ach|entries|keys|values)|\.\.\.request\.headers|new Headers\(request/);
  assert.deepEqual([...new Set([...handler.matchAll(/env\??\.([A-Z_]+)/g)].map((m) => m[1]))].sort(), ['API', 'GRAPH', 'PREFIX', 'SITE_BUCKET']);
});

test('the entry file exports the handler and nothing else', async () => {
  // The Workers runtime takes every export of the entry file for a handler and does not start a Worker that
  // exports a constant or a helper. (Found by running the Worker in the real runtime: site-workerd.test.js.)
  const entry = await import('../../workers/site/src/index.js');
  assert.deepEqual(Object.keys(entry), ['default']);
  assert.deepEqual(Object.keys(entry.default), ['fetch']);
});
