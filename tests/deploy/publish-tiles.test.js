// The land under the atlas: the list in git, the tool that brings the archives to the bucket, and the way from the
// bucket through the site Worker to a visitor's map. The bucket is an S3 held in memory.
import assert from 'node:assert/strict';
import { copyFile, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import * as tool from '../../tools/deploy/publish-tiles.mjs';
import { main, makeTilePlan, parseTileList } from '../../tools/deploy/publish-tiles.mjs';
import worker from '../../workers/site/src/index.js';
import { SLUG, bytesOf, fakeS3, jsonOf, sha256, testStore } from './helpers.js';
import { memoryBucket } from './local-host.js';

const B = 'islam-museum-uat';
// The tool as this museum uses it.
const TILES_MANIFEST_KEY = tool.tilesManifestKey(SLUG);
const tileKey = (name) => tool.tileKey(name, SLUG);
const formatTilePlan = (plan, options) => tool.formatTilePlan(plan, { slug: SLUG, ...options });
const tileRefusals = (plan, options) => tool.tileRefusals(plan, { slug: SLUG, ...options });
const publishTiles = (options) => tool.publishTiles({ maxWrites: 100, ...options });
const quiet = { log: () => {} };
const archive = (size, seed) => Buffer.concat([Buffer.from('PMTiles\x03', 'latin1'), bytesOf(size - 8, seed)]);
const LAND = { 'limewash.pmtiles': archive(70_000, 1), 'night.pmtiles': archive(90_000, 2) };

/** The archives in a folder, as the release holds them, and the list of them that the museum has in git. */
async function fixture(t, land = LAND) {
  const root = await mkdtemp(join(tmpdir(), 'museum-tiles-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const release = join(root, 'release');
  await mkdir(release);
  for (const [name, bytes] of Object.entries(land)) await writeFile(join(release, name), bytes);
  const list = { v: 1, archives: Object.entries(land).map(([name, bytes]) => ({ name, sha256: sha256(bytes), bytes: bytes.length })) };
  const file = join(root, 'tiles.json');
  await writeFile(file, JSON.stringify(list));
  const downloads = [];
  const download = async (a, to) => {
    downloads.push(a.name);
    await copyFile(join(release, a.name), to);
  };
  return { root, release, file, archives: parseTileList(list), download, downloads };
}

test('a list with a mistake is refused', () => {
  const good = { name: 'land.pmtiles', sha256: 'a'.repeat(64), bytes: 10 };
  assert.deepEqual(parseTileList({ v: 1, archives: [good] }), [good]);
  for (const value of [null, {}, { v: 2, archives: [good] }, { v: 1, archives: [] }, { v: 1, archives: 'x' }]) assert.throws(() => parseTileList(value), /is not \{"v":1/, JSON.stringify(value));
  for (const change of [{ sha256: 'xyz' }, { bytes: 0 }, { bytes: 1.5 }]) assert.throws(() => parseTileList({ v: 1, archives: [{ ...good, ...change }] }), /an archive is/, JSON.stringify(change));
  for (const name of ['../site/index.html', 'a/b.pmtiles', 'Land.pmtiles', 'land.mbtiles', '.pmtiles', 'land.pmtiles/', '', null]) assert.throws(() => parseTileList({ v: 1, archives: [{ ...good, name }] }), /refusing/, String(name));
  assert.throws(() => parseTileList({ v: 1, archives: [good, good] }), /names land\.pmtiles twice/);
  assert.equal(tileKey('limewash.pmtiles'), 'testland/tiles/limewash.pmtiles');
});

test('the first run uploads both archives, checked, and saves the manifest last; the second run writes nothing', async (t) => {
  const fx = await fixture(t);
  const s3 = fakeS3();
  const plan = makeTilePlan({ archives: fx.archives });
  assert.equal(plan.classA, 3);
  const result = await publishTiles({ store: testStore(s3), archives: fx.archives, download: fx.download, ...quiet });
  assert.equal(result.published, true);
  assert.deepEqual(s3.ops.filter((op) => op.op === 'put').map((op) => op.key), ['testland/tiles/limewash.pmtiles', 'testland/tiles/night.pmtiles', TILES_MANIFEST_KEY]);
  assert.equal(s3.classA, plan.classA);
  for (const [name, bytes] of Object.entries(LAND)) {
    const kept = s3.objects.get(`${B}/testland/tiles/${name}`);
    assert.ok(kept.bytes.equals(bytes), name);
    assert.equal(kept.contentType, 'application/vnd.pmtiles');
    assert.deepEqual(jsonOf(s3, TILES_MANIFEST_KEY).files[name], { h: sha256(bytes), n: bytes.length });
  }
  s3.ops.length = 0;
  fx.downloads.length = 0;
  await publishTiles({ store: testStore(s3), archives: fx.archives, download: fx.download, ...quiet });
  assert.deepEqual(fx.downloads, []);
  assert.deepEqual(s3.ops.map((op) => op.op), ['get']);
});

test('through the site Worker: the type of an archive, its first part, its last part, and a year in the browser', async (t) => {
  const fx = await fixture(t);
  const s3 = fakeS3();
  await publishTiles({ store: testStore(s3), archives: fx.archives, download: fx.download, ...quiet });
  const bucket = memoryBucket(new Map([...s3.objects].map(([key, value]) => [key.slice(B.length + 1), value.bytes])));
  const ask = (path, range) => worker.fetch(new Request(`https://uat-testland.islam.museum${path}`, { headers: { range } }), { SITE_BUCKET: bucket, PREFIX: 'testland/', HOST: 'uat-testland.islam.museum', ROBOTS: 'noindex' }, { waitUntil() {} });
  for (const [name, bytes] of Object.entries(LAND)) {
    const first = await ask(`/tiles/${name}`, 'bytes=0-16383');
    assert.equal(first.status, 206);
    assert.equal(first.headers.get('content-type'), 'application/vnd.pmtiles');
    assert.equal(first.headers.get('content-range'), `bytes 0-16383/${bytes.length}`);
    assert.match(first.headers.get('cache-control'), /max-age=31536000, immutable/);
    assert.ok(Buffer.from(await first.arrayBuffer()).equals(bytes.subarray(0, 16384)));
    const last = await ask(`/tiles/${name}`, `bytes=${bytes.length - 500}-${bytes.length - 1}`);
    assert.equal(last.status, 206);
    assert.ok(Buffer.from(await last.arrayBuffer()).equals(bytes.subarray(-500)));
  }
});

test('an archive with other bytes under the same name is refused: it needs a new name', async (t) => {
  const old = await fixture(t);
  const s3 = fakeS3();
  await publishTiles({ store: testStore(s3), archives: old.archives, download: old.download, ...quiet });
  const next = await fixture(t, { ...LAND, 'night.pmtiles': archive(90_000, 9) });
  const lines = [];
  const plan = await publishTiles({ store: testStore(s3), archives: next.archives, download: next.download, planOnly: true, log: (line) => lines.push(line) });
  assert.equal(plan.refused.length, 1);
  assert.match(lines.join('\n'), /night\.pmtiles +0\.09 MB +CHANGED under the same name[^]*A real run would be REFUSED: night\.pmtiles is in the bucket with other bytes/);
  s3.ops.length = 0;
  await assert.rejects(publishTiles({ store: testStore(s3), archives: next.archives, download: next.download, ...quiet }), /refused: night\.pmtiles .* give the new archive a new name/);
  assert.deepEqual(s3.ops.map((op) => op.op), ['get']);
  // With a new name it is uploaded, and the old archive stays for the pages that still ask for it.
  const named = await fixture(t, { 'limewash.pmtiles': LAND['limewash.pmtiles'], 'night-2.pmtiles': archive(90_000, 9) });
  const result = await publishTiles({ store: testStore(s3), archives: named.archives, download: named.download, ...quiet });
  assert.deepEqual(named.downloads, ['night-2.pmtiles']);
  assert.deepEqual(result.plan.extra, ['night.pmtiles']);
  assert.ok(s3.objects.has(`${B}/testland/tiles/night.pmtiles`) && s3.objects.has(`${B}/testland/tiles/night-2.pmtiles`));
  assert.deepEqual(tileRefusals(result.plan, { maxWrites: 100 }), []);
});

test('a release asset that is not the one of the list is not uploaded', async (t) => {
  for (const bytes of [LAND['night.pmtiles'].subarray(0, 50_000), archive(90_000, 4)]) {
    const fx = await fixture(t);
    await writeFile(join(fx.release, 'night.pmtiles'), bytes);
    const s3 = fakeS3();
    await assert.rejects(publishTiles({ store: testStore(s3), archives: fx.archives, download: fx.download, ...quiet }), /night\.pmtiles in the release is not the archive that the list describes.*1 of 2 archives were uploaded/);
    assert.ok(!s3.objects.has(`${B}/testland/tiles/night.pmtiles`));
    // The archive that arrived is recorded; the next run sends only the other one.
    assert.deepEqual(Object.keys(jsonOf(s3, TILES_MANIFEST_KEY).files), ['limewash.pmtiles']);
    await writeFile(join(fx.release, 'night.pmtiles'), LAND['night.pmtiles']);
    fx.downloads.length = 0;
    await publishTiles({ store: testStore(s3), archives: fx.archives, download: fx.download, ...quiet });
    assert.deepEqual(fx.downloads, ['night.pmtiles']);
    assert.equal(Object.keys(jsonOf(s3, TILES_MANIFEST_KEY).files).length, 2);
  }
});

test('the check before a deploy, and a plan: nothing is downloaded and nothing is written', async (t) => {
  const fx = await fixture(t);
  const s3 = fakeS3();
  const run = (options) => publishTiles({ store: testStore(s3), archives: fx.archives, download: fx.download, environmentName: 'uat', ...quiet, ...options });
  await assert.rejects(run({ requireComplete: true }), /limewash\.pmtiles is missing; night\.pmtiles is missing\).*run the Media workflow for uat first/);
  await run({ planOnly: true });
  assert.ok(s3.ops.every((op) => op.op === 'get') && s3.objects.size === 0 && fx.downloads.length === 0);
  await run({});
  s3.ops.length = 0;
  await run({ requireComplete: true });
  assert.deepEqual(s3.ops.map((op) => op.op), ['get']);
  // The archive changed in the list and not in the bucket: the check says so too.
  const next = await fixture(t, { ...LAND, 'night.pmtiles': archive(90_000, 9) });
  await assert.rejects(run({ archives: next.archives, requireComplete: true }), /night\.pmtiles is in the bucket with other bytes/);
  assert.match(formatTilePlan(makeTilePlan({ archives: fx.archives }), { environmentName: 'uat', bucket: B }).join('\n'), /to upload: 2 of 2 archives, 0\.15 MB\n {2}Class A operations: 3 \(about/);
});

test('the write budget: a plan names it, a run over it or without a number stops, and nothing is written', async (t) => {
  const fx = await fixture(t);
  const s3 = fakeS3();
  const lines = [];
  const run = (options) => publishTiles({ store: testStore(s3), archives: fx.archives, download: fx.download, log: (line) => lines.push(line), ...options });
  const plan = await run({ planOnly: true, maxWrites: 2 });
  assert.deepEqual(plan.refused, ['this upload needs 3 Class A operations, more than max_writes (2): if that number is expected, start again with max_writes of at least 3']);
  assert.match(lines.join('\n'), /A real run would be REFUSED: this upload needs 3 Class A operations/);
  await assert.rejects(run({ maxWrites: 2 }), /refused: this upload needs 3 Class A operations/);
  await assert.rejects(run({ maxWrites: null }), /the number max_writes is not known for testland/);
  assert.ok(s3.objects.size === 0 && fx.downloads.length === 0);
  // The check before a deploy writes nothing, so it needs no number; a plan within the number says so.
  await assert.rejects(run({ requireComplete: true, maxWrites: null }), /not complete in the bucket/);
  lines.length = 0;
  assert.deepEqual((await run({ planOnly: true, maxWrites: 3 })).refused, []);
  assert.match(lines.join('\n'), /A real run would pass every guard/);
  // On the command line: --max-writes, else floors.max_writes of museum.json.
  const cli = (...argv) => main(['--environment', 'uat', '--list', fx.file, ...argv], { env: {}, log: () => {}, makeStore: () => testStore(s3), download: fx.download });
  await assert.rejects(cli('--max-writes', '2'), /more than max_writes \(2\)/);
  assert.equal(s3.objects.size, 0);
  assert.equal((await cli('--max-writes', '3')).published, true);
});

test('the command line goes to the bucket of the environment, and leaves no file behind', async (t) => {
  const fx = await fixture(t);
  const s3 = fakeS3();
  const makeStore = (target) => testStore(s3, { bucket: target.bucket });
  const result = await main(['--environment', 'production', '--list', fx.file], { env: {}, log: () => {}, makeStore, download: fx.download });
  assert.equal(result.published, true);
  assert.deepEqual([...s3.objects.keys()].sort(), ['islam-museum-search/testland/_meta/tiles-manifest.json', 'islam-museum-search/testland/tiles/limewash.pmtiles', 'islam-museum-search/testland/tiles/night.pmtiles']);
  for (const argv of [[], ['--environment', 'staging'], ['--environment', 'uat', '--delete']]) await assert.rejects(main(argv, { env: {}, log: () => {}, makeStore, download: fx.download }), (error) => error.usage === true, argv.join(' '));
  const work = await mkdtemp(join(tmpdir(), 'museum-tiles-work-'));
  t.after(() => rm(work, { recursive: true, force: true }));
  await publishTiles({ store: testStore(fakeS3()), archives: fx.archives, download: fx.download, workDir: work, ...quiet });
  assert.deepEqual(await readdir(work), []);
});

// ---- A museum without a land ----
const NOTHING = 'This museum has no land under its map: derived/tiles/tiles.json is not in the commit, and site/promises.json says "atlas": false. Nothing to do.';

/** Runs the command line inside a made-up museum. `promises` is the text of its site/promises.json, or null; `list` that of its list. */
async function inMuseum(t, { promises, list = null, argv = [] }) {
  const root = await mkdtemp(join(tmpdir(), 'museum-tiles-none-'));
  await mkdir(join(root, 'site'));
  await mkdir(join(root, 'derived', 'tiles'), { recursive: true });
  if (promises !== null) await writeFile(join(root, 'site', 'promises.json'), promises);
  if (list) await copyFile(list, join(root, 'derived', 'tiles', 'tiles.json'));
  const s3 = fakeS3();
  const seen = { stores: 0, said: [], s3 };
  const summary = join(root, 'summary.md');
  const [before, museum] = [process.cwd(), process.env.MUSEUM_ROOT];
  delete process.env.MUSEUM_ROOT;
  process.chdir(root);
  try {
    seen.result = await main(['--environment', 'uat', '--country', SLUG, ...argv], { env: { GITHUB_STEP_SUMMARY: summary }, log: (line) => seen.said.push(line), makeStore: (target) => { seen.stores += 1; return testStore(s3, { bucket: target.bucket }); }, download: () => assert.fail('nothing is downloaded') });
  } catch (error) { seen.error = error; } finally {
    process.chdir(before);
    if (museum !== undefined) process.env.MUSEUM_ROOT = museum;
  }
  seen.summary = await readFile(summary, 'utf8').catch(() => '');
  await rm(root, { recursive: true, force: true });
  return seen;
}

test('no list, and the museum promises no atlas: one line, no store, and the run ends well', async (t) => {
  // As media.yml calls it, with the path of the list, and with no number of writes.
  for (const argv of [[], ['--list', 'derived/tiles/tiles.json'], ['--plan-only']]) {
    const got = await inMuseum(t, { promises: '{ "v": 1, "atlas": false }', argv });
    assert.equal(got.error, undefined);
    assert.deepEqual([got.result, got.said, got.stores, got.s3.ops], [{ published: false, plan: null, refused: [] }, [NOTHING], 0, []], argv.join(' '));
    assert.ok(got.summary.includes(NOTHING));
  }
});

test('no list, and the check before a deploy: it passes for a museum that promises no atlas', async (t) => {
  const got = await inMuseum(t, { promises: '{ "v": 1, "atlas": false }', argv: ['--require-complete'] });
  assert.equal(got.error, undefined);
  assert.deepEqual([got.result.published, got.said, got.stores], [false, [NOTHING], 0]);
});

test('no list, and an atlas is promised, or nobody knows: the run stops and says why', async (t) => {
  const why = async (promises, argv) => { const got = await inMuseum(t, { promises, argv }); assert.equal(got.stores, 0); return got.error?.message ?? 'no error'; };
  assert.match(await why('{ "v": 1, "atlas": { "page": "/map/", "index": "/map/index.json" } }'), /derived\/tiles\/tiles\.json is not in the commit, and site\/promises\.json promises an atlas/);
  assert.match(await why(null), /site\/promises\.json is not in the commit/);
  for (const text of ['{ "v": 1 }', '{ "atlas": null }', '{ "atlas": 0 }', 'null']) assert.match(await why(text), /does not say "atlas": false/, text);
  assert.match(await why('{'), /cannot be read as JSON/);
  // Another list that is not there is a slip, whatever the museum promises.
  assert.match(await why('{ "atlas": false }', ['--list', 'derived/tiles/tile.json', '--plan-only']), /tile\.json cannot be read as JSON \(ENOENT\)/);
});

test('the list is there and the promise is false: the archives are asked for as ever', async (t) => {
  const fx = await fixture(t);
  const got = await inMuseum(t, { promises: '{ "atlas": false }', list: fx.file, argv: ['--require-complete'] });
  assert.equal(got.stores, 1);
  assert.match(got.error.message, /limewash\.pmtiles is missing/);
});
