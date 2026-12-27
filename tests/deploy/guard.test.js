// The guards that keep the deploy tools inside the folder of one museum, whatever they are asked: every museum of the
// engine against every other, against the museums with an engine of their own, and against the root of the bucket.
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { isMain, parseArgs, wholeNumber } from '../../tools/deploy/lib/args.mjs';
import { BUCKETS, environment, hosting, museumOf, numberOf } from '../../tools/deploy/lib/environments.mjs';
import { FOLDERS, TEST_MUSEUM, assertBucket, assertKey } from '../../tools/deploy/lib/guard.mjs';
import { createS3 } from '../../tools/deploy/lib/s3.mjs';
import { createStore } from '../../tools/deploy/lib/store.mjs';
import { mediaKey, publishMedia } from '../../tools/deploy/publish-media.mjs';
import { publishTiles, tileKey } from '../../tools/deploy/publish-tiles.mjs';
import { keyOf, keysOf, publish } from '../../tools/deploy/publish.mjs';
import { CLOSED_PREFIXES, MUSEUMS } from '../../tools/lib/config.mjs';
import { MUSEUM, SLUG, TEST_ENDPOINT, fakeS3, makeFixture, testStore } from './helpers.js';

/** The eight museums that the engine serves. */
const EIGHT = Object.keys(MUSEUMS).filter((slug) => slug !== SLUG);
/** Plain, whole keys of a museum: what a folder of it really holds. */
const PLAIN = ['site/index.html', 'site/assets/site.css', 'site/.well-known/security.txt', 'media/met/1-960.avif', 'tiles/land.pmtiles', '_meta/manifest.json', '_meta/redirects.json', '_meta/deploys/20261224T101500Z-04944d0.json'];

const OUTSIDE = [
  'site/index.html', 'testland', 'testland/', 'Testland/site/index.html', 'testlandish/site/x', 'school/index.html', 'search/index.json',
  '/testland/site/index.html', 'testland/../school/index.html', 'testland/site/../../school/x', 'testland/./site/x', 'testland//site/x',
  'testland/site/', 'testland/site/a b.html', 'testland/site/%2e%2e/x', 'testland/site/.env', 'testland/site/a\\b', 'testland/site/a?b',
  'testland/site/a\nb', '', null, undefined, 7, `testland/site/${'a'.repeat(1000)}`, 'testland/other/x.json', 'testland/x.json',
  'testland/site', 'testland/_meta/.hidden', 'testland/media/.well-known/../x',
];

test('a key outside the folder of the museum is refused', () => {
  for (const key of OUTSIDE) assert.throws(() => assertKey(key, SLUG), /refusing to touch/, JSON.stringify(key));
});

test('a plain key inside the folder passes, for every museum', () => {
  assert.equal(EIGHT.length, 4);
  assert.deepEqual([...FOLDERS], ['site', 'media', 'tiles', '_meta']);
  for (const slug of [...EIGHT, SLUG]) for (const rest of PLAIN) assert.equal(assertKey(`${slug}/${rest}`, slug), `${slug}/${rest}`);
});

test('no museum may touch the folder of another, a closed folder, or the root of the bucket', () => {
  assert.deepEqual([...CLOSED_PREFIXES], ['egypt/', 'morocco/', 'turkey/', 'iraq/', 'syria/', 'indonesia/', 'pakistan/', 'yemen/', 'sudan/', 'algeria/']);
  for (const slug of EIGHT) {
    const others = [...EIGHT.filter((other) => other !== slug).map((other) => `${other}/`), `${SLUG}/`, ...CLOSED_PREFIXES, ''];
    assert.equal(others.length, 15);
    for (const folder of others) {
      for (const rest of PLAIN) {
        assert.throws(() => assertKey(`${folder}${rest}`, slug), /refusing to touch/, `${slug} -> ${folder}${rest}`);
        assert.throws(() => assertKey(`${slug}/site/../../${folder}${rest}`, slug), /refusing to touch/);
      }
    }
  }
});

test('a closed folder is refused by name, even when it is asked for as the museum', () => {
  for (const closed of CLOSED_PREFIXES) {
    const slug = closed.slice(0, -1);
    assert.throws(() => assertKey(`${closed}site/index.html`, slug), new RegExp(`the folder ${closed} belongs to a museum with an engine of its own`));
    assert.throws(() => assertKey(`${closed}site/index.html`, 'christianity'), new RegExp(`the folder ${closed} belongs to a museum with an engine of its own`));
    assert.throws(() => hosting(slug), /serves no museum|sister museum/);
    assert.throws(() => museumOf(slug, tmpdir()), Error);
    assert.throws(() => keysOf(slug), Error);
    assert.throws(() => testStore(fakeS3(), { slug }), Error);
  }
  for (const slug of [undefined, null, '', 'atlantis', '../egypt', '__proto__', 'constructor']) {
    assert.throws(() => assertKey('christianity/site/index.html', slug), Error, String(slug));
    assert.throws(() => assertKey(`${slug}/site/index.html`, slug), Error, String(slug));
    assert.throws(() => hosting(slug), /serves no museum/, String(slug));
  }
});

/** What sits in the bucket of the tests before a tool runs: a file of every museum, and one at the root. */
function sharedBucket() {
  const s3 = fakeS3();
  const theirs = [...EIGHT.map((slug) => `${slug}/`), ...CLOSED_PREFIXES].flatMap((folder) => [`${folder}site/index.html`, `${folder}_meta/manifest.json`, `${folder}media/met/1-960.avif`]).concat('index.html');
  for (const key of theirs) s3.objects.set(`religion-museums-test/${key}`, { bytes: Buffer.from(`bytes of ${key}`), contentType: 'text/plain', cacheControl: null, etag: '"x"' });
  return { s3, theirs };
}

test('the store of a museum makes no request for a key of another: not a read, a write or a delete', async () => {
  const { s3, theirs } = sharedBucket();
  for (const slug of EIGHT) {
    const store = testStore(s3, { slug });
    for (const key of [...theirs.filter((key) => !key.startsWith(`${slug}/`)), ...OUTSIDE.filter((key) => typeof key === 'string')]) {
      await assert.rejects(store.readJson(key), /refusing to touch/, key);
      await assert.rejects(store.writeJson(key, {}), /refusing to touch/, key);
      await assert.rejects(store.uploadFile(key, { file: '/nowhere', size: 1, sha256: 'x' }, { contentType: 'text/plain' }), /refusing to touch/, key);
      await assert.rejects(store.remove(key), /refusing to touch/, key);
    }
  }
  assert.deepEqual(s3.ops, []);
  for (const key of theirs) assert.equal(s3.objects.get(`religion-museums-test/${key}`).bytes.toString(), `bytes of ${key}`, key);
});

test('the three publishers and their deletes stay inside the folder of the museum that the store was made for', async (t) => {
  const fx = await makeFixture();
  t.after(fx.remove);
  const quiet = { log: () => {}, pause: async () => {}, sameKeySpacingMs: 0 };
  for (const slug of EIGHT) {
    assert.equal(keyOf('index.html', slug), `${slug}/site/index.html`);
    assert.equal(mediaKey('met/1-960.avif', slug), `${slug}/media/met/1-960.avif`);
    assert.equal(tileKey('land.pmtiles', slug), `${slug}/tiles/land.pmtiles`);
    const { s3, theirs } = sharedBucket();
    const before = theirs.filter((key) => !key.startsWith(`${slug}/`));
    // The manifest in the bucket is this museum's: it has a page that the build no longer has, so the run deletes too.
    s3.objects.set(`religion-museums-test/${slug}/_meta/manifest.json`, { bytes: Buffer.from(JSON.stringify({ v: 1, deploy: 'd1', files: { 'gone/index.html': { h: 'a'.repeat(64), n: 1 } } })), etag: '"x"' });
    await publish({ store: testStore(s3, { slug }), dir: fx.dist, maxWrites: 1000, minPages: 1, allowDeletes: true, ...quiet });
    const index = { packs: new Map(), files: new Map() };
    await publishMedia({ store: testStore(s3, { slug }), index, download: async () => assert.fail('nothing to download'), whyNot: () => undefined, maxWrites: 10, ...quiet });
    await assert.rejects(publishTiles({ store: testStore(s3, { slug }), archives: [{ name: '../../egypt/tiles/x.pmtiles', sha256: 'a'.repeat(64), bytes: 1 }], download: async () => {}, log: () => {} }), /refusing/);
    assert.ok(s3.ops.some((op) => op.op === 'delete' && op.key === `${slug}/site/gone/index.html`));
    for (const op of s3.ops) assert.ok(op.key.startsWith(`${slug}/`), `${slug}: ${op.op} ${op.key}`);
    for (const key of before) assert.equal(s3.objects.get(`religion-museums-test/${key}`).bytes.toString(), `bytes of ${key}`, key);
  }
});

test('the test museum has no place in a real bucket', async () => {
  assert.equal(TEST_MUSEUM, SLUG);
  const real = (send) => createS3({ endpoint: TEST_ENDPOINT, bucket: 'religion-museums-test', accessKeyId: 'test-access-key-id', secretAccessKey: 'test-secret-access-key', ...(send ? { fetch: send } : {}) });
  let asked = 0;
  // A client with the network of this machine, and one with a `fetch` that does not say that it is memory.
  for (const client of [real(), real(async () => { asked += 1; return new Response(null); })]) {
    assert.throws(() => createStore(client, { slug: SLUG }), /refusing to publish testland: the test museum has no place in a real bucket/);
    assert.equal(createStore(client, { slug: 'christianity' }).slug, 'christianity');
  }
  assert.equal(asked, 0);
  assert.equal(testStore(fakeS3()).slug, SLUG);
});

test('only the two shared buckets are accepted', () => {
  assert.deepEqual([...BUCKETS].sort(), ['religion-museums', 'religion-museums-test']);
  for (const bucket of BUCKETS) assert.equal(assertBucket(bucket), bucket);
  for (const bucket of ['islam-museum', 'religion-museums-2', 'religion-museums-test/', 'ISLAM-MUSEUM-UAT', '', undefined, null]) assert.throws(() => assertBucket(bucket), /refusing the bucket/, String(bucket));
  assert.throws(() => testStore(fakeS3(), { bucket: 'islam-museum' }), /refusing the bucket/);
});

test('an environment is production or uat, by exact name', () => {
  assert.equal(environment('production', SLUG).bucket, 'religion-museums');
  assert.equal(environment('uat', SLUG).bucket, 'religion-museums-test');
  for (const name of ['prod', 'Production', '', 'toString', '__proto__', 'constructor']) assert.throws(() => environment(name, SLUG), /unknown environment/, name);
});

test('the museum of a run: museum.json, or --country, and the two must agree', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'museum-none-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  // Inside a museum (MUSEUM_ROOT names the fixture).
  assert.deepEqual([museumOf().slug, museumOf().config.country.name], [SLUG, 'Testland']);
  assert.equal(museumOf(SLUG).slug, SLUG);
  assert.throws(() => museumOf('christianity'), (error) => error.usage === true && /--country says "christianity", and .*museum\.json is the museum "testland": they must agree/.test(error.message));
  // From the engine, for a museum that is not at hand.
  delete process.env.MUSEUM_ROOT;
  try {
    assert.deepEqual(museumOf('christianity', dir), { slug: 'christianity', root: null, config: null });
    assert.throws(() => museumOf(undefined, dir), (error) => error.usage === true && /which museum\?/.test(error.message));
    assert.throws(() => museumOf('atlantis', dir), /serves no museum/);
    // The folder that the tool stands in counts too, from the folder upward.
    assert.equal(museumOf(undefined, join(MUSEUM, 'site')).slug, SLUG);
    assert.throws(() => museumOf('christianity', join(MUSEUM, 'site')), /they must agree/);
    // A museum.json that is no museum of the engine is refused.
    await writeFile(join(dir, 'museum.json'), JSON.stringify({ country: { slug: 'egypt', name: 'Egypt', wikidata: 'Q79', iso: 'EG' } }));
    assert.throws(() => museumOf(undefined, dir), /serves no museum/);
  } finally {
    process.env.MUSEUM_ROOT = MUSEUM;
  }
});

test('a number of the museum comes from the command line or from its floors, and is never guessed', async (t) => {
  const museum = museumOf();
  assert.equal(numberOf(7, 'min_pages', museum), 7);
  assert.equal(numberOf(0, 'min_pages', museum), 0);
  assert.equal(numberOf(undefined, 'min_pages', museum), 5);
  assert.equal(numberOf(undefined, 'min_pages', { slug: 'christianity', config: null }), null);
  assert.equal(numberOf(undefined, 'unheard_of', museum), null);
  for (const value of ['5', -1, 1.5]) assert.throws(() => numberOf(undefined, 'min_pages', { slug: 'x', config: { floors: { min_pages: value } } }), /floors\.min_pages must be a whole number/);
  // A run without its number stops, and says which number and where it belongs.
  const fx = await makeFixture();
  t.after(fx.remove);
  const s3 = fakeS3();
  const run = (options) => publish({ store: testStore(s3), dir: fx.dist, log: () => {}, ...options });
  await assert.rejects(run({ minPages: 1 }), /refused: the number max_writes is not known for testland: give --max-writes, or write "floors": \{ "max_writes": … \} in its museum\.json/);
  await assert.rejects(run({ maxWrites: 100 }), /refused: the number min_pages is not known for testland/);
  const lines = [];
  const plan = await run({ planOnly: true, log: (line) => lines.push(line) });
  assert.equal(plan.refused.length, 2);
  assert.match(lines.join('\n'), /A real run would be REFUSED: the number min_pages is not known for testland.*this build has 5 pages/);
  await assert.rejects(publishMedia({ store: testStore(s3), index: { packs: new Map([['pack-0001.tar', { name: 'pack-0001.tar', sha256: 'a'.repeat(64), bytes: 1 }]]), files: new Map([['a.avif', { h: 'a'.repeat(64), n: 1, p: 'pack-0001.tar' }]]) }, download: async () => assert.fail('no download'), whyNot: () => undefined, log: () => {} }), /the number max_writes is not known for testland/);
  assert.equal(s3.objects.size, 0);
});

test('a command line with a mistake is refused', () => {
  const spec = { values: ['dist', 'max-writes'], flags: ['plan-only'] };
  assert.deepEqual(parseArgs(['--dist', 'out', '--plan-only'], spec), { dist: 'out', 'plan-only': true });
  assert.deepEqual(parseArgs([], spec), {});
  for (const argv of [['--unknown'], ['--dist'], ['--dist', '--plan-only'], ['stray'], ['--dist', 'a', '--dist', 'b'], ['--plan-only', 'true']]) {
    assert.throws(() => parseArgs(argv, spec), (error) => error.usage === true, argv.join(' '));
  }
  assert.equal(wholeNumber('20000', 'max-writes', { fallback: 1 }), 20000);
  assert.equal(wholeNumber(undefined, 'max-writes', { fallback: 7 }), 7);
  assert.equal(wholeNumber('', 'max-writes', { fallback: 7 }), 7);
  for (const value of ['-1', '1.5', 'ten', '1e3', ' 5']) assert.throws(() => wholeNumber(value, 'max-writes', { fallback: 1 }), /whole number/, value);
  assert.throws(() => wholeNumber('0', 'concurrency', { fallback: 1, min: 1 }), /at least 1/);
  assert.equal(isMain('file:///nowhere/else.mjs'), false);
});
