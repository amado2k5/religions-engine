// Both Workers in the real Workers runtime (workerd), started by Wrangler's own test harness from the four
// configuration files that tools/deploy/wrangler-config.mjs writes, as a deploy does, with a local stand-in for the R2 bucket. Nothing here calls Cloudflare.
//
// The graph Worker of each environment runs beside it, behind the binding GRAPH, as a deploy leaves them. Its database
// is a stand-in on this machine (graph-fake.js), asked over HTTP. Nothing here calls Neo4j either.
//
// It proves four things that the tests in Node cannot:
//   1. the runtime starts the Worker as configured (it refuses an entry file that exports anything but handlers);
//   2. the handler gives the same answers there as it gives in Node, where the local server and the other tests
//      run it, so those tests speak for production too;
//   3. the edge cache keeps and gives back a page as the handler expects;
//   4. the binding of the configuration files connects the two Workers, and a visitor gets an honest answer while
//      the graph database is empty, rests, or has no connection.
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { main as writeConfig } from '../../tools/deploy/wrangler-config.mjs';
import { hosting } from '../../tools/lib/config.mjs';
import graphWorker from '../../workers/graph/src/index.js';
import { SAYS } from '../../workers/graph/src/neo4j.js';
import * as S from '../../workers/graph/src/statements.js';
import { forget } from '../../workers/site/src/handler.js';
import worker from '../../workers/site/src/index.js';
import { SLUG } from '../deploy/helpers.js';
import { memoryBucket } from '../deploy/local-host.js';
import { FakeNeo4j } from './graph-fake.js';
import { fixture } from './graph-fixture.js';

// Wrangler asks no question and reports nothing when it runs inside a test.
process.env.WRANGLER_SEND_METRICS = 'false';
process.env.CI ??= 'true';
const { createTestHarness } = await import('wrangler');

const ENVIRONMENTS = hosting(SLUG).environments;
const STAMP = ENVIRONMENTS.production.worker;
/** The written configuration files, by environment and Worker. */
const configs = {};
let configDir;

const KEY = 'abcdef0123456789abcdef0123456789';
const tile = Uint8Array.from({ length: 70000 }, (_, i) => (i * 7) % 251);
const picture = Uint8Array.from({ length: 4096 }, (_, i) => (i * 3) % 256);
const OBJECTS = {
  'testland/site/index.html': '<!doctype html><html lang="en"><head><title>Home</title></head><body>home</body></html>',
  'testland/site/404.html': '<!doctype html><html lang="en"><head><title>Not here</title></head><body>not here</body></html>',
  'testland/site/place/aldham/index.html': '<!doctype html><html lang="en"><head><title>Aldham</title></head><body>aldham</body></html>',
  'testland/site/assets/site.css': 'body { margin: 0; }\n',
  'testland/site/assets/fonts/a.woff2': 'font-bytes',
  'testland/site/data/a.json': '{"a":1}\n',
  'testland/site/robots.txt': 'User-agent: *\nContent-Signal: ai-train=yes, search=yes, ai-input=yes\nAllow: /\n\nSitemap: https://testland.islam.museum/sitemap.xml\n',
  'testland/site/sitemap.xml': '<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></sitemapindex>',
  'testland/site/.well-known/api-catalog': '{"linkset":[]}\n',
  'testland/site/openapi/v1.json': '{"openapi":"3.1.0"}\n',
  'testland/site/api/v1/person/sened.json': '{"id":"person/sened","label":{"en":"Sened"},"record":"https://testland.islam.museum/api/v1/person/sened.json","sources":[],"connections":[],"license":{}}\n',
  'testland/_meta/redirects.json': '{"v":1,"map":{"/place/old-aldham/":"/place/aldham/"}}',
  'testland/_meta/manifest.json': '{"v":1,"files":{}}',
  'testland/media/met/1-960.avif': picture,
  'testland/tiles/testland.pmtiles': tile,
  'other/secret.txt': 'not of this museum',
};

/** The requests that both runtimes answer. Each is [path, init]. */
const REQUESTS = [
  ['/'], ['/?room=1'], ['/place/aldham/'], ['/place/aldham'], ['/place/aldham?room=1'], ['/place/aldham/index.html'], ['/index.html'],
  ['/place/old-aldham/'], ['/place/old-aldham'], ['/nothing/'], ['/nothing'], ['/assets/nothing.css'], ['/404.html'],
  ['/_meta/manifest.json'], ['/_meta/redirects.json'], ['/../other/secret.txt'], ['/%2e%2e/other/secret.txt'], ['//other/secret.txt'], ['/a%20b/'], ['/.env'],
  ['/robots.txt'], ['/sitemap.xml'], [`/${KEY}.txt`], ['/assets/site.css'], ['/assets/fonts/a.woff2'], ['/data/a.json'],
  ['/media/met/1-960.avif'], ['/media/met/none.avif'], ['/media/'],
  ['/media/met/1-960.avif', { headers: { range: 'bytes=100-299' } }],
  ['/tiles/testland.pmtiles', { headers: { range: 'bytes=0-16383' } }],
  ['/tiles/testland.pmtiles', { headers: { range: 'bytes=-100' } }],
  ['/tiles/testland.pmtiles', { headers: { range: 'bytes=69990-' } }],
  ['/tiles/testland.pmtiles', { headers: { range: 'bytes=70000-' } }],
  ['/tiles/testland.pmtiles', { headers: { range: 'bytes=0-1,5-9' } }],
  ['/tiles/testland.pmtiles', { headers: { range: 'bytes=0-9', 'if-range': '"another"' } }],
  ['/tiles/none.pmtiles', { headers: { range: 'bytes=0-9' } }],
  ['/place/aldham/', { headers: { range: 'bytes=0-9' } }],
  ['/place/aldham/', { headers: { 'if-none-match': '"not-the-etag"' } }],
  ['/', { method: 'HEAD' }], ['/nothing/', { method: 'HEAD' }], ['/assets/fonts/a.woff2', { method: 'HEAD' }],
  ['/', { method: 'POST' }], ['/place/aldham/', { method: 'DELETE' }],
  ['/api/graph/neighbours?id=x'], ['/api/graph/'], ['/api/graph/nothing'], ['/api/graph/health'], ['/api/graph/health', { method: 'POST' }],
  ['/api/v1/person/sened.json'], ['/api/v1/person/nobody.json'], ['/api/v1/person/sened.json', { method: 'OPTIONS' }], ['/api/v1/person/sened.json', { method: 'POST' }], ['/.well-known/api-catalog'], ['/.well-known/none'], ['/openapi/v1.json'],
  ['/v1/graph/'], ['/v1/graph/mcp'], ['/v1/graph/mcp', { method: 'OPTIONS' }], ['/v1/graph/health', { method: 'POST' }], ['/', { method: 'OPTIONS' }],
  ...[{ method: 'tools/list' }, { method: 'none' }, { method: 'tools/call', params: { name: 'get_record', arguments: { slug: 'person/sened' } } }]
    .map((message) => ['/v1/graph/mcp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, ...message }) }]),
];
/** The headers that must be the same in both runtimes. Content-Length is compared where the handler sets it. */
const HEADERS = ['content-type', 'cache-control', 'etag', 'location', 'content-range', 'accept-ranges', 'allow', 'retry-after', 'x-robots-tag', 'content-security-policy', 'x-content-type-options', 'referrer-policy', 'permissions-policy', 'set-cookie', 'link', 'access-control-allow-origin', 'access-control-allow-methods'];

let server;
const handles = {};
/** The stand-in database, as a server on this machine: the graph Workers send their statements to it over HTTP. */
const database = new FakeNeo4j({ statements: S.STATEMENTS, lists: S });
let databaseServer;
let databaseRests = false;

before(async () => {
  configDir = await mkdtemp(join(tmpdir(), 'museum-workerd-'));
  for (const environment of Object.keys(ENVIRONMENTS)) {
    for (const kind of ['site', 'graph']) {
      const out = join(configDir, `${environment}-${kind}.toml`);
      writeConfig(['--country', SLUG, '--environment', environment, '--worker', kind, '--out', out], { log: () => {} });
      (configs[environment] ??= {})[kind] = out;
    }
  }
  databaseServer = createServer(async (req, res) => {
    const parts = [];
    for await (const part of req) parts.push(part);
    // A paused instance: the host answers, and there is no database behind it.
    const answer = databaseRests ? new Response('paused', { status: 503 }) : await database.fetch(`http://127.0.0.1${req.url}`, { method: req.method, headers: req.headers, body: Buffer.concat(parts).toString('utf8') });
    res.writeHead(answer.status, { 'content-type': 'application/json' });
    res.end(await answer.text());
  });
  await new Promise((done) => databaseServer.listen(0, '127.0.0.1', done));
  server = createTestHarness({
    root: new URL('../../', import.meta.url).pathname,
    workers: [
      { configPath: configs.production.site, secrets: { INDEXNOW_KEY: KEY } },
      { configPath: configs.uat.site },
      // Production has the four secrets of its database. UAT has none: a deploy whose secrets did not arrive.
      {
        configPath: configs.production.graph,
        secrets: { NEO4J_URI: `http://127.0.0.1:${databaseServer.address().port}`, NEO4J_USERNAME: database.username, NEO4J_PASSWORD: database.password, NEO4J_DATABASE: database.database },
      },
      { configPath: configs.uat.graph },
    ],
  });
  await server.listen();
  for (const environment of Object.values(ENVIRONMENTS)) {
    const handle = server.getWorker(environment.worker);
    const env = await handle.getEnv();
    for (const [key, value] of Object.entries(OBJECTS)) await env.SITE_BUCKET.put(key, value);
    handles[environment.name] = { handle, env, origin: environment.origin };
  }
}, { timeout: 180_000 });

after(async () => {
  await server?.close();
  if (configDir) await rm(configDir, { recursive: true, force: true });
  databaseServer?.closeAllConnections();
  await new Promise((done) => (databaseServer ? databaseServer.close(done) : done()));
});

const inRuntime = (name, path, init = {}) => handles[name].handle.fetch(`${handles[name].origin}${path}`, { redirect: 'manual', ...init });
const inNode = (name, bucket, path, init = {}) => {
  forget();
  // The graph Worker's own code behind the binding, with the variables of its configuration file and no secret.
  const vars = { MUSEUM: STAMP, ENVIRONMENT: name, HOST: ENVIRONMENTS[name].host, ALLOWED_ORIGINS: 'https://testland.islam.museum,https://uat-testland.islam.museum,localhost', CACHE_SECONDS: '300', PREFIX: 'testland/', SITE_BUCKET: bucket };
  const GRAPH = { fetch: (request) => graphWorker.fetch(request, vars, { waitUntil() {} }) };
  const { prefix: PREFIX, host: HOST, robots: ROBOTS } = ENVIRONMENTS[name];
  const env = { SITE_BUCKET: bucket, GRAPH, PREFIX, HOST, ROBOTS, API: 'open', ...(name === 'production' ? { INDEXNOW_KEY: KEY } : {}) };
  return worker.fetch(new Request(`${handles[name].origin}${path}`, init), env, { waitUntil() {} });
};

test('the runtime starts both Workers from their configuration files', async () => {
  const production = handles.production.env;
  assert.equal(production.ROBOTS, 'allow');
  assert.deepEqual([production.PREFIX, production.HOST], ['testland/', 'testland.islam.museum']);
  assert.deepEqual([handles.uat.env.PREFIX, handles.uat.env.HOST], ['testland/', 'uat-testland.islam.museum']);
  assert.equal(typeof production.SITE_BUCKET.get, 'function');
  assert.equal(typeof production.GRAPH.fetch, 'function', 'the graph service is connected');
  const uat = handles.uat.env;
  assert.notEqual(uat.ROBOTS, 'allow');
  assert.equal(uat.INDEXNOW_KEY, undefined, 'UAT holds no IndexNow key');
  assert.equal(typeof uat.GRAPH.fetch, 'function', 'the graph service of UAT is connected');
  // Each environment has its own bucket.
  await uat.SITE_BUCKET.put('testland/site/only-uat.txt', 'uat');
  assert.equal(await production.SITE_BUCKET.get('testland/site/only-uat.txt'), null);
  await uat.SITE_BUCKET.delete('testland/site/only-uat.txt');
});

for (const name of ['production', 'uat']) {
  test(`${name}: the Workers runtime gives the same answers as Node`, async () => {
    const bucket = memoryBucket(OBJECTS);
    for (const [path, init] of REQUESTS) {
      // The production graph Worker of the runtime has a database; its answers have a test of their own below.
      if (name === 'production' && path === '/api/graph/health' && !init) continue;
      const label = `${init?.method ?? 'GET'} ${path} ${JSON.stringify(init?.headers ?? {})}`;
      const [there, here] = await Promise.all([inRuntime(name, path, init), inNode(name, bucket, path, init)]);
      assert.equal(there.status, here.status, `${label}: status`);
      for (const header of HEADERS) assert.equal(there.headers.get(header), here.headers.get(header), `${label}: ${header}`);
      if (here.headers.get('content-length') !== null) assert.equal(there.headers.get('content-length'), here.headers.get('content-length'), `${label}: content-length`);
      const [thereBody, hereBody] = await Promise.all([there.arrayBuffer(), here.arrayBuffer()]);
      assert.ok(Buffer.from(thereBody).equals(Buffer.from(hereBody)), `${label}: body`);
    }
  });
}

test('production: the answers that a deploy depends on', async () => {
  const page = await inRuntime('production', '/place/aldham/');
  assert.equal(page.status, 200);
  assert.equal(page.headers.get('x-robots-tag'), 'all');
  assert.equal(page.headers.get('cache-control'), 'no-cache');
  const etag = page.headers.get('etag');
  assert.match(etag, /^"[0-9a-f]{32}"$/);
  assert.match(await page.text(), /aldham/);
  const unchanged = await inRuntime('production', '/place/aldham/', { headers: { 'if-none-match': etag } });
  assert.equal(unchanged.status, 304);
  assert.equal(await unchanged.text(), '');
  const key = await inRuntime('production', `/${KEY}.txt`);
  assert.equal(key.status, 200);
  assert.equal(await key.text(), KEY);
  const part = await inRuntime('production', '/tiles/testland.pmtiles', { headers: { range: 'bytes=0-16383' } });
  assert.equal(part.status, 206);
  assert.equal(part.headers.get('content-range'), 'bytes 0-16383/70000');
  assert.ok(Buffer.from(await part.arrayBuffer()).equals(Buffer.from(tile.subarray(0, 16384))));
});

test('the graph service through the binding: no connection, an empty database, a loaded one, a paused one', async () => {
  const ask = async (name, path) => {
    const response = await inRuntime(name, `/api/graph/${path}`);
    assert.match(response.headers.get('content-type'), /^application\/json/);
    return { status: response.status, body: await response.json() };
  };
  // UAT here has no secrets.
  assert.deepEqual(await ask('uat', 'health'), { status: 503, body: { error: { status: 503, message: SAYS.notConfigured } } });
  // Before the first sync.
  const empty = await ask('production', 'health');
  assert.deepEqual([empty.status, empty.body.status, empty.body.environment], [200, 'not-synced', 'production']);
  assert.equal((await ask('production', 'neighbours?id=person/sened')).status, 503);
  // After it. The Worker needs no new deploy: it reads the database that its secrets name.
  // The stamp is the one of this museum: the heartbeat of the Worker writes only under it.
  database.load(fixture(), { stamp: STAMP });
  assert.equal((await ask('production', 'health')).body.status, 'ok');
  const answer = await ask('production', 'neighbours?id=person/sened');
  assert.equal(answer.status, 200);
  assert.equal(answer.body.record.label, 'Sened');
  assert.ok(answer.body.counts.edges > 0);
  // The MCP server through the same binding, with the files of the open API beside the graph.
  const mcp = async (name, args) => (await (await inRuntime('production', '/v1/graph/mcp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) })).json()).result;
  const found = await mcp('find_entity', { query: 'sened' });
  assert.equal(found.isError, false, found.content[0].text);
  assert.equal(found.structuredContent.records[0].record, 'https://testland.islam.museum/api/v1/person/sened.json');
  // Paused: an honest 503, and the pages of the museum are served as before.
  databaseRests = true;
  try {
    assert.deepEqual(await ask('production', 'health'), { status: 503, body: { error: { status: 503, message: SAYS.resting } } });
    assert.equal((await inRuntime('production', '/place/aldham/')).status, 200);
    assert.equal((await mcp('trace_succession', { slug: 'person/teti-ankh' })).isError, true);
    assert.equal((await mcp('get_record', { slug: 'person/sened' })).structuredContent.id, 'person/sened');
  } finally {
    databaseRests = false;
  }
});

test('the daily heartbeat of the graph Worker is a write to the database', async () => {
  const before = database.writes;
  const worker = server.getWorker(ENVIRONMENTS.production.graphWorker);
  await worker.scheduled({ cron: ENVIRONMENTS.production.heartbeatCron });
  assert.equal(database.writes, before + 1);
  assert.ok(database.meta.get('heartbeat')?.at);
});

test('uat: every answer is closed to search engines, and there is no key file', async () => {
  for (const path of ['/', '/place/aldham/', '/assets/site.css', '/media/met/1-960.avif', '/nothing/', '/place/aldham']) {
    const response = await inRuntime('uat', path);
    assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow', path);
    await response.arrayBuffer();
  }
  const robots = await inRuntime('uat', '/robots.txt');
  assert.equal(await robots.text(), 'User-agent: *\nDisallow: /\n');
  assert.equal((await inRuntime('uat', `/${KEY}.txt`)).status, 404);
});

test('the edge keeps a page for a short time, and a feed is always fresh', async () => {
  const { env } = handles.production;
  await env.SITE_BUCKET.put('testland/site/story/edge/index.html', '<!doctype html><html><head><title>Edge</title></head><body>first</body></html>');
  await env.SITE_BUCKET.put('testland/site/llms.txt', 'first\n');
  const first = await inRuntime('production', '/story/edge/');
  assert.match(await first.text(), /first/);
  assert.equal(await (await inRuntime('production', '/llms.txt')).text(), 'first\n');
  // The next deploy changes both objects.
  await env.SITE_BUCKET.put('testland/site/story/edge/index.html', '<!doctype html><html><head><title>Edge</title></head><body>second</body></html>');
  await env.SITE_BUCKET.put('testland/site/llms.txt', 'second\n');
  // The page comes from the edge's copy, with the headers of a page; the query string does not change the copy.
  for (const path of ['/story/edge/', '/story/edge/?room=1']) {
    const kept = await inRuntime('production', path);
    assert.equal(kept.status, 200);
    assert.equal(kept.headers.get('etag'), first.headers.get('etag'));
    assert.equal(kept.headers.get('cache-control'), 'no-cache');
    assert.equal(kept.headers.get('x-robots-tag'), 'all');
    assert.match(await kept.text(), /first/);
  }
  const conditional = await inRuntime('production', '/story/edge/', { headers: { 'if-none-match': first.headers.get('etag') } });
  assert.equal(conditional.status, 304);
  // The feed is read from the bucket every time.
  assert.equal(await (await inRuntime('production', '/llms.txt')).text(), 'second\n');
});

test('a browser that asks only whether its copy changed still fills the edge', async () => {
  const { env } = handles.production;
  const page = (word) => `<!doctype html><html><head><title>Fill</title></head><body>${word} ${'x'.repeat(200_000)}</body></html>`;
  await env.SITE_BUCKET.put('testland/site/story/fill/index.html', page('first'));
  // HEAD reads the label of the file and leaves the edge alone.
  const label = await inRuntime('production', '/story/fill/', { method: 'HEAD' });
  const etag = label.headers.get('etag');
  assert.ok(etag);
  // The edge has no copy; the browser has one. The answer is 304 with no body, and the edge takes the whole page.
  const conditional = await inRuntime('production', '/story/fill/', { headers: { 'if-none-match': etag } });
  assert.equal(conditional.status, 304);
  assert.equal((await conditional.arrayBuffer()).byteLength, 0);
  await env.SITE_BUCKET.put('testland/site/story/fill/index.html', page('second'));
  const kept = await inRuntime('production', '/story/fill/');
  assert.equal(kept.status, 200);
  assert.equal(kept.headers.get('etag'), etag);
  assert.equal(await kept.text(), page('first'));
});

test('no request writes to the log; the one line there is the heartbeat, with no visitor data in it', () => {
  const lines = server.getLogs().filter((entry) => !/^(GET|HEAD|POST|DELETE) /.test(entry.message ?? '')).map((entry) => entry.message);
  // The test above made one scheduled event. Nothing else of this file, and it asked hundreds of times, left a line.
  assert.equal(lines.length, 1, lines.join('\n'));
  const { at, ...line } = JSON.parse(lines[0]);
  assert.deepEqual(line, { event: 'graph-heartbeat', environment: 'production', ok: true });
  assert.equal(at, database.meta.get('heartbeat').at);
});

// The last test of the file, and both requests at once: a body that is too large is refused before it is read, so the runtime closes that connection, and a request
// that came after it could be given the closing one.
test('a message that is too large is refused in both environments as in Node', async () => {
  const init = { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'x'.repeat(70_000) } }) };
  const here = await inNode('production', memoryBucket(OBJECTS), '/v1/graph/mcp', init);
  const want = [here.status, await here.text()];
  assert.equal(want[0], 413);
  const there = await Promise.all(['production', 'uat'].map((name) => inRuntime(name, '/v1/graph/mcp', init)));
  for (const answer of there) assert.deepEqual([answer.status, await answer.text()], want);
});
