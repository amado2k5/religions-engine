// The smoke test (tools/deploy/smoke.mjs), run against a small built site that the site Worker's own code serves on this
// machine (local-host.js): the same test that a deploy runs against the live host.
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import * as tool from '../../tools/deploy/smoke.mjs';
import { EDGE_SCRIPT_PATH, locsOf, main as smokeMain, sampleOf, sitemapKind, withoutEdgeScript } from '../../tools/deploy/smoke.mjs';
import { MUSEUMS } from '../../tools/lib/config.mjs';
import { IMMUTABLE, PAGE_CSP } from '../../workers/site/src/route.js';
import { MUSEUM, SLUG, bytesOf, makeFixture, sha256, siteFiles as bareFiles, withApi } from './helpers.js';
import { listen } from './local-host.js';

/** The small site with its open API, which the smoke test asks every host for. */
const siteFiles = () => withApi(bareFiles());
const KEY = 'abcdef0123456789abcdef0123456789';
// The tool as this museum uses it, with what the museum of these tests promises.
const PROMISES = JSON.parse(await readFile(join(MUSEUM, 'site/promises.json'), 'utf8'));
const smoke = (options) => tool.smoke({ slug: SLUG, promises: PROMISES, ...options });
const assertOrigin = (origin) => tool.assertOrigin(origin, SLUG);

/** A built site with its media and its media index, and a server on it. */
async function served(t, { serverOptions = {}, ...fixtureOptions } = {}) {
  const fx = await makeFixture({ files: siteFiles(), ...fixtureOptions });
  t.after(fx.remove);
  // The media index, as derived/media/ holds it: `k` is the path under /media/.
  const index = join(fx.root, 'derived-media');
  await mkdir(index);
  await writeFile(join(index, 'packs.json'), '{"v":1,"packs":[]}\n');
  await writeFile(join(index, 'files-01.jsonl'), [
    { k: 'met/1-960.avif', h: sha256(bytesOf(4096, 5)), n: 4096, p: 'pack-0001.tar' },
    { k: 'met/2-960.avif', h: sha256(bytesOf(3000, 6)), n: 3000, p: 'pack-0001.tar' },
  ].map((line) => `${JSON.stringify(line)}\n`).join(''));
  const site = await listen({ dist: fx.dist, media: fx.media, tiles: fx.tiles, ...serverOptions });
  t.after(site.close);
  return { ...fx, index, ...site };
}

const get = (origin, path, init = {}) => fetch(`${origin}${path}`, { redirect: 'manual', ...init });

test('the local server serves the built site as the Worker does', async (t) => {
  const site = await served(t);
  // It listens on this machine only.
  assert.equal(site.server.address().address, '127.0.0.1');

  // A page.
  const page = await get(site.origin, '/place/aldham/');
  assert.equal(page.status, 200);
  assert.equal(page.headers.get('content-type'), 'text/html; charset=utf-8');
  assert.equal(page.headers.get('cache-control'), 'no-cache');
  assert.equal(page.headers.get('x-robots-tag'), 'all');
  assert.equal(page.headers.get('content-security-policy'), PAGE_CSP);
  assert.equal(page.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(page.headers.get('set-cookie'), null);
  const etag = page.headers.get('etag');
  assert.match(await page.text(), /A city on the plain/);
  assert.equal((await get(site.origin, '/place/aldham/', { headers: { 'if-none-match': etag } })).status, 304);

  // The 404 page, with status 404.
  const missing = await get(site.origin, '/place/nowhere/');
  assert.equal(missing.status, 404);
  assert.equal(missing.headers.get('content-type'), 'text/html; charset=utf-8');
  assert.match(await missing.text(), /This address is not in the museum/);

  // A redirect to the address with a final slash, and a redirect of a former address.
  const bare = await get(site.origin, '/place/aldham');
  assert.equal(bare.status, 301);
  assert.equal(bare.headers.get('location'), '/place/aldham/');
  const former = await get(site.origin, '/place/old-aldham/');
  assert.equal(former.status, 301);
  assert.equal(former.headers.get('location'), '/place/aldham/');

  // A font.
  const font = await get(site.origin, '/assets/fonts/test-regular.woff2');
  assert.equal(font.status, 200);
  assert.equal(font.headers.get('content-type'), 'font/woff2');
  assert.equal(font.headers.get('cache-control'), IMMUTABLE);
  assert.ok(Buffer.from(await font.arrayBuffer()).equals(bytesOf(2048, 3)));

  // A media file, whole and in part.
  const whole = await get(site.origin, '/media/met/1-960.avif');
  assert.equal(whole.status, 200);
  assert.equal(whole.headers.get('content-type'), 'image/avif');
  assert.equal(whole.headers.get('cache-control'), IMMUTABLE);
  assert.equal(whole.headers.get('accept-ranges'), 'bytes');
  assert.ok(Buffer.from(await whole.arrayBuffer()).equals(bytesOf(4096, 5)));
  const part = await get(site.origin, '/media/met/1-960.avif', { headers: { range: 'bytes=100-299' } });
  assert.equal(part.status, 206);
  assert.equal(part.headers.get('content-range'), 'bytes 100-299/4096');
  assert.equal(part.headers.get('content-length'), '200');
  assert.ok(Buffer.from(await part.arrayBuffer()).equals(bytesOf(4096, 5).subarray(100, 300)));
  // A tile archive is read in parts: the first 16 KiB, the tail, and a range outside the file.
  const tiles = bytesOf(70000, 7);
  const first = await get(site.origin, '/tiles/testland.pmtiles', { headers: { range: 'bytes=0-16383' } });
  assert.equal(first.status, 206);
  assert.equal(first.headers.get('content-range'), 'bytes 0-16383/70000');
  assert.ok(Buffer.from(await first.arrayBuffer()).equals(tiles.subarray(0, 16384)));
  const tail = await get(site.origin, '/tiles/testland.pmtiles', { headers: { range: 'bytes=-100' } });
  assert.equal(tail.headers.get('content-range'), 'bytes 69900-69999/70000');
  assert.ok(Buffer.from(await tail.arrayBuffer()).equals(tiles.subarray(69900)));
  const outside = await get(site.origin, '/tiles/testland.pmtiles', { headers: { range: 'bytes=70000-' } });
  assert.equal(outside.status, 416);
  assert.equal(outside.headers.get('content-range'), 'bytes */70000');

  // What is never served, and what is not a read.
  assert.equal((await get(site.origin, '/_meta/manifest.json')).status, 404);
  assert.equal((await get(site.origin, '/_meta/build.json')).status, 404);
  assert.equal((await get(site.origin, '/', { method: 'POST' })).status, 405);
  assert.equal((await get(site.origin, '/api/graph/x')).status, 503);
  const head = await get(site.origin, '/', { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
});

test('the smoke test passes against the local server', async (t) => {
  // The home page names its preview card, and the card is there.
  const files = siteFiles();
  files['index.html'] = files['index.html'].replace('</head>', '<meta property="og:image" content="https://testland.islam.museum/share.jpg"></head>');
  files['share.jpg'] = bytesOf(900, 8);
  const site = await served(t, { serverOptions: { indexNowKey: KEY }, files });
  const lines = [];
  const code = await smokeMain(['--origin', site.origin, '--dist', site.dist, '--media-index', site.index, '--marker', 'The museum of Testland'], { env: { INDEXNOW_KEY: KEY }, log: (line) => lines.push(line) });
  const text = lines.join('\n');
  assert.equal(code, 0, text);
  assert.doesNotMatch(text, /FAIL/);
  assert.match(text, /all \d+ smoke-test checks passed/);
  // The checks that the task names are among them.
  for (const name of [
    '/ answers 200 with a page', 'X-Robots-Tag is "all"', 'pages carry an ETag', '/robots.txt allows every crawler', '/robots.txt names the sitemap',
    '/sitemap.xml answers 200 as XML and parses', '/llms.txt answers 200 as text and is not empty', 'an unknown address answers 404, not 200',
    '/person/anna-walker redirects (301) to /person/anna-walker/', 'the former address /place/old-aldham/ redirects (301) to /place/aldham/',
    'the family "place" has a page under /place/', 'the family "story" has a page under /story/', 'the 404 answer is the 404 page of this build',
    'the search: /data/search/al.json answers', '/assets/site.css is the stylesheet of this build', 'the other stylesheets and scripts (1) are those of this build',
    '/media/met/1-960.avif answers 200 and is kept for a year', 'a range request for /media/met/1-960.avif answers 206 with the part',
    '/place/aldham/ is the page of this build', 'the preview card /share.jpg answers 200 as a JPEG', 'the IndexNow key file answers with the key', 'the home page contains "The museum of Testland"',
  ]) assert.ok(text.includes(`ok    ${name}`), `missing check: ${name}\n${text}`);
  // The key is never printed.
  assert.doesNotMatch(text, new RegExp(KEY));
});

test('the smoke test fails when the preview card of a page is not there', async (t) => {
  const files = siteFiles();
  files['index.html'] = files['index.html'].replace('</head>', '<meta property="og:image" content="https://testland.islam.museum/media/share/met/9.jpg"></head>');
  const site = await served(t, { files });
  const { checks } = await smoke({ origin: site.origin, dist: site.dist });
  assert.deepEqual(checks.filter((c) => !c.ok).map((c) => c.name), ['the preview card /media/share/met/9.jpg answers 200 as a JPEG']);
});

test('the smoke test passes with no build at hand: the pages come from the live sitemap', async (t) => {
  const site = await served(t);
  const { ok, checks } = await smoke({ origin: site.origin });
  assert.deepEqual(checks.filter((c) => !c.ok), []);
  assert.equal(ok, true);
  assert.ok(checks.some((c) => c.name === '/place/aldham/ answers 200 with a page and the page headers'));
});

test('a closed environment passes only as a closed environment', async (t) => {
  const site = await served(t, { serverOptions: { robots: 'noindex' } });
  const closed = await smoke({ origin: site.origin, robots: 'noindex', dist: site.dist });
  assert.deepEqual(closed.checks.filter((c) => !c.ok), []);
  assert.ok(closed.checks.some((c) => c.name === '/robots.txt closes the whole site'));
  assert.ok(closed.checks.some((c) => c.name === 'X-Robots-Tag is "noindex, nofollow"'));
  // The same host tested as production fails: UAT can never pass for production.
  const asProduction = await smoke({ origin: site.origin, robots: 'allow', dist: site.dist });
  assert.equal(asProduction.ok, false);
  const failed = asProduction.checks.filter((c) => !c.ok).map((c) => c.name);
  assert.ok(failed.includes('X-Robots-Tag is "all"'));
  assert.ok(failed.includes('/robots.txt allows every crawler'));
});

test('the smoke test fails when the live site is not the build', async (t) => {
  const site = await served(t);
  // Another build of the same site, with one page changed: the server still serves the first build.
  const files = siteFiles();
  files['place/aldham/index.html'] = files['place/aldham/index.html'].replace('plain', 'plain of the Souss');
  const next = await makeFixture({ files });
  t.after(next.remove);
  const lines = [];
  const code = await smokeMain(['--origin', site.origin, '--dist', next.dist], { env: {}, log: (line) => lines.push(line) });
  assert.equal(code, 1);
  const failures = lines.filter((line) => line.startsWith('FAIL'));
  assert.equal(failures.length, 1, lines.join('\n'));
  assert.match(failures[0], /\/place\/aldham\/ is the page of this build/);
  assert.match(lines.at(-1), /::error::1 of \d+ smoke-test checks failed/);
});

test('the smoke test names every stylesheet and script that is old, and says when only the edge is old', async (t) => {
  const files = { ...siteFiles(), 'assets/atlas.css': '.atlas{color:red}', 'assets/atlas.js': 'void "new";', 'assets/vendor/map.js': 'void 0;' };
  const site = await served(t, { files });
  assert.ok((await smoke({ origin: site.origin, dist: site.dist })).checks.some((c) => c.ok && /^the other stylesheets and scripts \(\d+\) are those of this build$/.test(c.name)));
  // The edge gives an old copy of three files to GET. HEAD is answered from the bucket.
  const old = new Set(['/assets/site.css', '/assets/atlas.css', '/assets/atlas.js']);
  const oldEdge = async (url, init) => {
    const response = await fetch(url, init);
    if (!old.has(new URL(url).pathname) || init?.method === 'HEAD') return response;
    await response.body?.cancel();
    const headers = new Headers(response.headers);
    headers.set('etag', 'W/"0123456789abcdef0123456789abcdef"');
    headers.delete('content-length');
    return new Response('old', { status: 200, headers });
  };
  const failed = (await smoke({ origin: site.origin, dist: site.dist, fetch: oldEdge })).checks.filter((c) => !c.ok && / of this build$/.test(c.name));
  assert.deepEqual(failed.map((c) => c.detail), [
    'the edge still gives an old copy; the bucket holds another file',
    '/assets/atlas.js: the edge still gives an old copy; the bucket holds another file; /assets/site.css: the edge still gives an old copy; the bucket holds another file',
  ]);
  // A file of the bucket itself that is not of the build is said to be that; a missing one is named too.
  const next = await makeFixture({ files: { ...files, 'assets/atlas.js': 'void "newer";', 'assets/more.js': 'void 1;' } });
  t.after(next.remove);
  const wrong = (await smoke({ origin: site.origin, dist: next.dist })).checks.filter((c) => !c.ok);
  assert.deepEqual(wrong.map((c) => c.detail), ['/assets/atlas.js: the file in the bucket differs from the built one; /assets/more.js: HTTP 404']);
});

/**
 * The edge of the islam.museum zone, as it was measured on the live zone in December 2026: it adds one script tag
 * to the <head> of every HTML answer, before the first <link>, <style> or <script>, and the answer leaves without
 * its ETag. Every other answer passes unchanged. `also` changes the page once more (for the tests that must fail).
 */
function zoneEdge({ tag = true, also = (html) => html } = {}) {
  return async (url, init) => {
    const response = await fetch(url, init);
    if (!(response.headers.get('content-type') ?? '').startsWith('text/html') || init?.method === 'HEAD' || response.status === 304) return response;
    const origin = new URL(url).origin;
    const script = `<script type="module" async fetchpriority="low" src="${origin}${EDGE_SCRIPT_PATH}" data-packs="mcp-server-client" data-mcp-url="/v1/graph/mcp"></script>`;
    const html = await response.text();
    const at = html.search(/<(link|style|script)\b|<\/head>/);
    const changed = also(tag && at >= 0 ? `${html.slice(0, at)}${script}${html.slice(at)}` : html);
    const headers = new Headers(response.headers);
    headers.delete('etag');
    headers.delete('content-length');
    return new Response(changed, { status: response.status, headers });
  };
}

test('the smoke test passes behind the edge of the zone, which adds one script tag to a page and removes its ETag', async (t) => {
  const site = await served(t, { serverOptions: { indexNowKey: KEY } });
  const lines = [];
  const code = await smokeMain(['--origin', site.origin, '--dist', site.dist, '--media-index', site.index], { env: { INDEXNOW_KEY: KEY }, log: (line) => lines.push(line), fetch: zoneEdge() });
  const text = lines.join('\n');
  assert.equal(code, 0, text);
  assert.doesNotMatch(text, /FAIL/);
  // The pages are still proved to be the pages of the build, and the stylesheet still proves the ETag and the 304.
  for (const name of [
    'pages carry an ETag, or the zone\'s edge changed the page', '/ is the page of this build', '/place/aldham/ is the page of this build',
    '/place/aldham/ answers 200 with a page and the page headers', '/assets/site.css is the stylesheet of this build', '/assets/site.css carries an ETag',
    'a stylesheet that did not change answers 304 to If-None-Match',
  ]) assert.ok(text.includes(`ok    ${name}`), `missing check: ${name}\n${text}`);
  // What the zone does is said, not hidden.
  const notes = lines.filter((line) => line.startsWith('note  '));
  assert.equal(notes.length, 1, text);
  assert.match(notes[0], /added its script tag \(\/\.webmcp\/bridge\.js\) to \d+ of the pages tested, and those pages have no ETag/);
  // Without the edge there is nothing to say.
  const plain = await smoke({ origin: site.origin, dist: site.dist });
  assert.equal(plain.ok, true);
  assert.deepEqual(plain.notes, []);
});

test('behind the edge of the zone, any other change of a page still fails', async (t) => {
  const site = await served(t);
  const failuresOf = async (edge, dist = site.dist) => (await smoke({ origin: site.origin, dist, fetch: edge })).checks.filter((c) => !c.ok).map((c) => c.name);
  // The tag and one more byte: not the page of the build.
  const more = await failuresOf(zoneEdge({ also: (html) => html.replace('</body>', ' </body>') }));
  assert.ok(more.includes('/ is the page of this build'), more.join('\n'));
  assert.ok(more.includes('/place/aldham/ is the page of this build'));
  // Two tags: not what the edge does.
  const twice = await failuresOf(zoneEdge({ also: (html) => html.replace(/(<script type="module"[^>]*><\/script>)/, '$1$1') }));
  assert.ok(twice.includes('/ is the page of this build'), twice.join('\n'));
  assert.ok(twice.includes('pages carry an ETag, or the zone\'s edge changed the page'));
  // A script of another host in place of the zone's own: refused.
  const foreign = await failuresOf(zoneEdge({ also: (html) => html.replace(`${site.origin}${EDGE_SCRIPT_PATH}`, `https://example.org${EDGE_SCRIPT_PATH}`) }));
  assert.ok(foreign.includes('/ is the page of this build'), foreign.join('\n'));
  assert.ok(foreign.includes('pages carry an ETag, or the zone\'s edge changed the page'));
  // The ETag is gone and the tag is not there: something else removed it.
  const bare = await failuresOf(zoneEdge({ tag: false }));
  assert.deepEqual(bare.filter((name) => !name.endsWith('answers 200 with a page and the page headers')), ['pages carry an ETag, or the zone\'s edge changed the page']);
  assert.ok(bare.includes('/place/aldham/ answers 200 with a page and the page headers'));
  // An older build behind the edge is still an older build.
  const files = siteFiles();
  files['place/aldham/index.html'] = files['place/aldham/index.html'].replace('plain', 'plain of the Souss');
  const next = await makeFixture({ files });
  t.after(next.remove);
  assert.deepEqual(await failuresOf(zoneEdge(), next.dist), ['/place/aldham/ is the page of this build']);
});

test('the script tag of the zone\'s edge is removed exactly, and nothing else is', () => {
  const origin = 'https://testland.islam.museum';
  // The tag as the zone writes it: read on the live zone, with the name of this host.
  const tag = '<script type="module" async fetchpriority="low" src="https://testland.islam.museum/.webmcp/bridge.js" data-packs="mcp-server-client" data-mcp-url="/v1/graph/mcp"></script>';
  const page = '<!doctype html>\n<html lang="ar"><head><title>المغرب ⵍⵎⵖⵔⵉⴱ 𐤌</title>\n<link rel="stylesheet" href="/assets/site.css"></head><body><script src="/assets/site.js"></script></body></html>\n';
  const built = new TextEncoder().encode(page);
  const live = new TextEncoder().encode(page.replace('<link', `${tag}<link`));
  const cleaned = withoutEdgeScript(live, origin);
  assert.equal(cleaned.count, 1);
  assert.deepEqual(cleaned.bytes, built);
  assert.equal(live.length - built.length, Buffer.byteLength(tag));
  // A page with no such tag comes back as it is.
  assert.deepEqual(withoutEdgeScript(built, origin), { bytes: built, count: 0 });
  // The script of another host, or another script of this host, is not the edge's tag.
  for (const other of [
    tag.replace('https://testland.islam.museum', 'https://example.org'),
    tag.replace('/.webmcp/bridge.js', '/.webmcp/other.js'),
    tag.replace('/.webmcp/bridge.js', '/assets/.webmcp/bridge.js'),
    '<script>/* /.webmcp/bridge.js */</script>',
  ]) assert.equal(withoutEdgeScript(new TextEncoder().encode(page.replace('<link', `${other}<link`)), origin).count, 0, other);
  // The same tag with an address of this host only ("/.webmcp/bridge.js") is the edge's too.
  assert.equal(withoutEdgeScript(new TextEncoder().encode(tag.replace('https://testland.islam.museum', '')), origin).count, 1);
});

test('the smoke test fails on a site with a missing part, and says which', async (t) => {
  const files = siteFiles();
  delete files['llms.txt'];
  delete files['404.html'];
  files['robots.txt'] = 'User-agent: *\nDisallow: /\n';
  const site = await served(t, { files, media: {} });
  const { ok, checks } = await smoke({ origin: site.origin, mediaIndex: site.index });
  assert.equal(ok, false);
  const failed = checks.filter((c) => !c.ok).map((c) => c.name);
  assert.ok(failed.includes('/llms.txt answers 200 as text and is not empty'), failed.join('\n'));
  assert.ok(failed.includes('/robots.txt allows every crawler'));
  assert.ok(failed.includes('/robots.txt names the sitemap'));
  assert.ok(failed.includes('/media/met/1-960.avif answers 200 and is kept for a year'));
  assert.ok(failed.includes('a range request for /media/met/1-960.avif answers 206 with the part'));
  assert.match(checks.find((c) => c.name.startsWith('/media/met/1-960.avif')).detail, /run the Media workflow/);
});

test('a host that does not answer yet is asked again until the wait is over', async (t) => {
  const site = await served(t);
  let calls = 0;
  const flaky = (url, init) => {
    calls += 1;
    if (calls <= 2) return Promise.reject(Object.assign(new TypeError('fetch failed'), { cause: { code: 'ENOTFOUND' } }));
    return fetch(url, init);
  };
  let clock = 0;
  const pauses = [];
  const patient = await smoke({ origin: site.origin, waitSeconds: 60, fetch: flaky, now: () => clock, pause: async (ms) => { pauses.push(ms); clock += ms; } });
  assert.equal(patient.ok, true);
  assert.equal(patient.rounds, 3);
  assert.deepEqual(pauses, [15000, 15000]);
  // With no wait, the first failure is final.
  const down = await smoke({ origin: site.origin, fetch: () => Promise.reject(Object.assign(new TypeError('fetch failed'), { cause: { code: 'ENOTFOUND' } })) });
  assert.equal(down.ok, false);
  assert.deepEqual(down.checks.map((c) => c.name), ['the host answers']);
  assert.match(down.checks[0].detail, /ENOTFOUND/);
});

test('the smoke test asks only the museum\'s hosts or this machine', async () => {
  for (const origin of ['https://testland.islam.museum', 'https://uat-testland.islam.museum', 'http://127.0.0.1:4321', 'http://localhost:8787']) assert.equal(assertOrigin(origin), origin);
  for (const origin of ['https://islam.museum', 'https://example.org', 'http://testland.islam.museum', 'https://testland.islam.museum/', 'https://testland.islam.museum.evil.example', 'https://127.0.0.1:4321', 'http://10.0.0.5:80', 'file:///etc/passwd', 'nonsense']) {
    assert.throws(() => assertOrigin(origin), (error) => error.usage === true, origin);
  }
  let asked = 0;
  await assert.rejects(smoke({ origin: 'https://example.org', fetch: () => { asked += 1; } }), /refusing to test/);
  await assert.rejects(smokeMain(['--origin', 'https://example.org'], { env: {}, log: () => {}, fetch: () => { asked += 1; } }), /refusing to test/);
  await assert.rejects(smokeMain([], { env: {}, log: () => {} }), /give --environment or --origin, one of the two/);
  await assert.rejects(smokeMain(['--origin', 'http://127.0.0.1:1', '--robots', 'maybe'], { env: {}, log: () => {} }), /--robots is "allow" or "noindex"/);
  assert.equal(asked, 0);
});

test('the small parsers of the smoke test', () => {
  assert.deepEqual(sampleOf([1, 2, 3], 5), [1, 2, 3]);
  assert.deepEqual(sampleOf(Array.from({ length: 100 }, (_, i) => i), 4), [0, 25, 50, 75]);
  assert.deepEqual(sampleOf([], 4), []);
  assert.equal(sitemapKind('<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="x"><sitemap><loc>a</loc></sitemap></sitemapindex>\n'), 'index');
  assert.equal(sitemapKind('<urlset xmlns="x"><url><loc>a</loc></url></urlset>'), 'urlset');
  assert.equal(sitemapKind('<urlset xmlns="x"><url><loc>a</loc></url>'), null);
  assert.equal(sitemapKind('<!doctype html><html></html>'), null);
  assert.deepEqual(locsOf('<urlset><url><loc> https://testland.islam.museum/a/ </loc></url><url><loc>https://testland.islam.museum/b/?x=1&amp;y=2</loc></url></urlset>'), ['https://testland.islam.museum/a/', 'https://testland.islam.museum/b/?x=1&y=2']);
});

test('one page of each family is asked for, and a family with no page is a broken promise', async (t) => {
  const site = await served(t);
  // The sample is one page, and still every family has its page in the test.
  const { checks } = await smoke({ origin: site.origin, dist: site.dist, sample: 1 });
  for (const address of ['/person/anna-walker/', '/story/the-road/']) assert.ok(checks.some((c) => c.ok && c.name === `${address} is the page of this build`), address);
  assert.ok(checks.some((c) => c.ok && /^\/place\/[a-z]+\/ is the page of this build$/.test(c.name)));
  const more = await smoke({ origin: site.origin, dist: site.dist, promises: { ...PROMISES, families: { ...PROMISES.families, coin: '/coin/' } } });
  assert.deepEqual(more.checks.filter((c) => !c.ok).map((c) => [c.name, c.detail]), [['the family "coin" has a page under /coin/', 'the build has none']]);
});

test('a 404 page of another build, and a build with no stylesheet, make the test red', async (t) => {
  const site = await served(t);
  const next = await makeFixture({ files: { ...siteFiles(), '404.html': siteFiles()['404.html'].replace('Nothing', 'No thing') } });
  t.after(next.remove);
  assert.deepEqual((await smoke({ origin: site.origin, dist: next.dist })).checks.filter((c) => !c.ok).map((c) => c.name), ['the 404 answer is the 404 page of this build']);
  const files = siteFiles();
  delete files['assets/site.css'];
  const bare = await served(t, { files });
  assert.ok((await smoke({ origin: bare.origin, dist: bare.dist })).checks.some((c) => !c.ok && c.name === 'the build has a stylesheet'));
});

test('--environment names the live host, and its ROBOTS setting cannot be contradicted', async () => {
  const asked = new Set();
  const nobody = async (url) => { asked.add(new URL(url).origin); throw new TypeError('fetch failed'); };
  const run = (...argv) => smokeMain(argv, { env: {}, log: () => {}, fetch: nobody });
  assert.equal(await run('--environment', 'production'), 1);
  assert.equal(await run('--environment', 'uat'), 1);
  assert.deepEqual([...asked], ['https://testland.islam.museum', 'https://uat-testland.islam.museum']);
  await assert.rejects(run('--environment', 'uat', '--robots', 'allow'), (error) => error.usage === true && /uat runs with "noindex"/.test(error.message));
  await assert.rejects(run('--environment', 'uat', '--origin', 'http://127.0.0.1:1'), /one of the two/);
  await assert.rejects(run('--environment', 'uat', '--country', 'christianity'), /they must agree/);
  await assert.rejects(run('--environment', 'uat', '--promises', '/nowhere/promises.json'), /the museum must say what it promises its visitors/);
  // No museum may be tested as another: the hosts of a sister are refused.
  for (const slug of Object.keys(MUSEUMS)) {
    for (const other of ['christianity', 'judaism', 'egypt', 'morocco'].filter((name) => name !== slug)) assert.throws(() => tool.assertOrigin(`https://${other}.islam.museum`, slug), /refusing to test/, `${slug} ${other}`);
  }
});
