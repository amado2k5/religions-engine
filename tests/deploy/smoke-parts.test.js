// The parts that the smoke test of a deploy asks for (tools/deploy/smoke-parts.mjs): the atlas with its land, the
// media of every family, the texts, and the graph service. A small whole museum is served on this machine by the
// site Worker's own code; the graph service is the graph Worker's own code over a stand-in database. Then one
// part after the other is taken away, and each time the test must be red and say in words what is missing.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { test } from 'node:test';
import { HEARTBEAT_HOURS, MEDIA_KINDS, PARTS, familyOf, graphQuestion, loadParts, loadPromises, mediaParts, missingPartFiles, parsePromises, partChecks, partFiles } from '../../tools/deploy/smoke-parts.mjs';
import { main as smokeMain, smoke } from '../../tools/deploy/smoke.mjs';
import { handleRequest, heartbeat, forgetRevision } from '../../workers/graph/src/service.js';
import * as S from '../../workers/graph/src/statements.js';
import { FakeNeo4j } from '../workers/graph-fake.js';
import { MUSEUM, bytesOf, makeFixture, sha256, siteFiles, withApi } from './helpers.js';
import { listen, memoryBucket } from './local-host.js';

/** What this museum promises: every part there is. */
const PROMISES = {
  v: 1, families: { place: '/place/' }, search: ['/data/search/al.json'], atlas: { page: '/atlas/', index: '/atlas/index.json' }, media: ['picture', 'model', 'film', 'sound'],
  texts: { index: '/search/text/index.json', word: 'Mountain' }, graph: { record: 'period/second-age' },
};
const NOTHING = { ...PROMISES, atlas: false, media: false, texts: false, graph: false };
const ATLAS_PAGE = PROMISES.atlas.page;
const TEXTS_WORD = PROMISES.texts.word;
const GRAPH_RECORD = PROMISES.graph.record;
const GRAPH_QUESTION = graphQuestion(GRAPH_RECORD);
const box = (brand, size, seed) => Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from(`ftyp${brand}`, 'latin1'), bytesOf(size - 12, seed)]);
const LAND = {
  'limewash.pmtiles': Buffer.concat([Buffer.from('PMTiles\x03', 'latin1'), bytesOf(60_000, 1)]),
  'night.pmtiles': Buffer.concat([Buffer.from('PMTiles\x03', 'latin1'), bytesOf(50_000, 2)]),
};
const MEDIA = {
  'met/1-960.avif': bytesOf(4096, 5), 'met/2-960.avif': bytesOf(3000, 6), 'cards/1-960.avif': bytesOf(2000, 7), 'film/f-320.avif': bytesOf(900, 8),
  'film/f.mp4': box('isom', 80_000, 3), 'sound/s.m4a': box('M4A ', 30_000, 4), 'models/m.glb': Buffer.concat([Buffer.from('glTF', 'latin1'), bytesOf(5000, 9)]),
};
const PACK_OF = (k) => (k.startsWith('met/') ? 'pack-0001.tar' : k.startsWith('cards/') ? 'share-0001.tar' : 'av-0001.tar');
/** The word of the smoke test as the texts file it, and the file that holds it. */
const WORD = TEXTS_WORD.toLowerCase();
const WORD_FILE = `search/text/w/${WORD}.json`;
/** A stand-in for the lookup of the search page (site/scripts/search-text.js), over files of the same kind. */
const searchCode = {
  passageUrl: (hit, per) => `/search/text/p/${Math.floor(hit / per)}.json`,
  textLookup: async (word, index, load) => ({ hits: (await load(`/search/text/w/${word.toLowerCase()}.json`))?.w[word.toLowerCase()] ?? [] }),
};

/** The files of a small whole museum: the site of the other tests, an atlas and texts. */
function wholeSite() {
  const page = (title, body) => `<!doctype html>\n<html lang="en"><head><title>${title}</title></head><body>${body}</body></html>\n`;
  return {
    ...withApi(siteFiles(), ['place/aldham', GRAPH_RECORD]),
    [`${ATLAS_PAGE.slice(1)}index.html`]: page('The atlas', '<div id="atlas" data-index="/atlas/index.json" data-tiles-light="/tiles/limewash.pmtiles" data-tiles-dark="/tiles/night.pmtiles"></div>'),
    'atlas/index.json': JSON.stringify({ v: 2, points: 2, top: '/atlas/top.json', files: [{ id: 'plain', file: '/atlas/plain.json', n: 1 }] }),
    'atlas/top.json': '[[1.5,2.5,"place/aldham","Aldham","s",1,60,""]]',
    'atlas/plain.json': '[[3.5,4.5,"place/lindham","Lindham","s",1,60,""]]',
    'search/text/index.json': JSON.stringify({ v: 1, n: 2, per: 16, pages: 2, avg: 6, len: [6, 6], page: [0, 1] }),
    [WORD_FILE]: JSON.stringify({ v: 1, w: { [WORD]: [1] } }),
    'search/text/p/0.json': JSON.stringify({ v: 1, p: [['/place/lindham/', 'Lindham', 'Lindham', '', 'Lindham stands on the left bank of its river.'], ['/place/aldham/#the-mountains', 'Aldham', 'Aldham', 'The mountains', 'A mountain stands over the plain here.']] }),
  };
}

/** The graph Worker's own code on this machine, over a stand-in database. */
async function graphService(t, { secrets = true } = {}) {
  const fake = new FakeNeo4j({ statements: S.STATEMENTS, lists: S });
  // The name of the museum is the stamp that the sync below writes: the Worker answers only from its own database.
  const uri = 'neo4j+s://graph.local.test';
  const env = { MUSEUM: 'smoke-parts', ENVIRONMENT: 'test', ALLOWED_ORIGINS: 'localhost', CACHE_SECONDS: '0', PREFIX: 'testland/', SITE_BUCKET: memoryBucket(Object.fromEntries(Object.entries(wholeSite()).map(([path, body]) => [`testland/site/${path}`, body]))), ...(secrets ? { NEO4J_URI: uri, NEO4J_USERNAME: fake.username, NEO4J_PASSWORD: fake.password, NEO4J_DATABASE: fake.database } : {}) };
  const server = createServer(async (req, res) => {
    forgetRevision();
    const answer = await handleRequest(new Request(`http://127.0.0.1${req.url}`, { method: req.method, headers: req.headers, ...(req.method === 'POST' ? { body: Readable.toWeb(req), duplex: 'half' } : {}) }), env, {}, { fetch: fake.fetch, cache: null });
    res.writeHead(answer.status, Object.fromEntries(answer.headers));
    res.end(Buffer.from(await answer.arrayBuffer()));
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  t.after(() => new Promise((done) => server.close(done)));
  // Three invented records around the record of the fixed question.
  const load = async () => {
    const record = (id, kind, label, rel = []) => ({ id, kind, label, imp: 1, src: [{ id: 'source/test-notes' }], prov: { by: 'test/fixture', v: 1 }, rel });
    fake.load([
      record(GRAPH_RECORD, 'chapter', 'The Second Age', [['follows', 'period/first-age'], ['rose_in', 'area/upper-plain']]),
      record('period/first-age', 'chapter', 'The First Age'), record('area/upper-plain', 'area', 'The Upper Plain'),
    ], { stamp: 'smoke-parts' });
  };
  return { fake, env, load, origin: `http://127.0.0.1:${server.address().port}`, beat: (now) => heartbeat(env, { fetch: fake.fetch, now }) };
}

/** The small whole museum on a server, with its lists. `without` leaves files out of the build, the media or the land. */
async function museum(t, { without = [], graph = null, build = wholeSite(), promises = PROMISES } = {}) {
  const left = (files) => Object.fromEntries(Object.entries(files).filter(([path]) => !without.includes(path)));
  const fx = await makeFixture({ files: left(build), media: left(MEDIA), tiles: left(LAND) });
  t.after(fx.remove);
  const index = join(fx.root, 'derived-media');
  await mkdir(index);
  const lines = Object.entries(MEDIA).map(([k, bytes]) => `${JSON.stringify({ k, h: sha256(bytes), n: bytes.length, p: PACK_OF(k) })}\n`);
  await writeFile(join(index, 'files-00.jsonl'), lines.slice(0, 3).join(''));
  await writeFile(join(index, 'files-av00.jsonl'), lines.slice(3).join(''));
  // The index of the media always has its list of packs (tools/media/pack.ts writes both), and a deploy looks for it.
  const packs = [...new Set(Object.keys(MEDIA).map(PACK_OF))].sort().map((name) => ({ name, sha256: sha256(Buffer.from(name)), bytes: 1024 }));
  await writeFile(join(index, 'packs.json'), `${JSON.stringify({ v: 1, packs })}\n`);
  const tiles = join(fx.root, 'tiles.json');
  await writeFile(tiles, JSON.stringify({ v: 1, archives: Object.entries(LAND).map(([name, bytes]) => ({ name, sha256: sha256(bytes), bytes: bytes.length })) }));
  const site = await listen({ dist: fx.dist, media: fx.media, tiles: fx.tiles, graph });
  t.after(site.close);
  const promised = join(fx.root, 'promises.json');
  await writeFile(promised, JSON.stringify(promises));
  const summary = join(fx.root, 'summary.md');
  const run = async (options = []) => {
    const out = [];
    const code = await smokeMain(['--origin', site.origin, '--dist', fx.dist, '--media-index', index, '--tiles', tiles, '--promises', promised, ...options], { env: { GITHUB_STEP_SUMMARY: summary }, log: (line) => out.push(line), searchCode });
    return { code, text: out.join('\n'), failures: out.filter((line) => line.startsWith('FAIL')), warnings: out.filter((line) => line.startsWith('::warning::')), summary: existsSync(summary) ? await readFile(summary, 'utf8') : '' };
  };
  return { ...fx, index, tilesList: tiles, origin: site.origin, run };
}

test('a whole museum passes, with every part asked for', async (t) => {
  const graph = await graphService(t);
  await graph.load();
  await graph.beat();
  const site = await museum(t, { graph: graph.origin });
  const { code, text, warnings, summary } = await site.run();
  assert.equal(code, 0, text);
  assert.deepEqual(warnings, []);
  for (const name of [
    'the atlas: its page answers and names the land under it', 'the atlas: its index /atlas/index.json answers and lists places', 'the atlas: its index is the one of this build',
    'the atlas: the points of /atlas/top.json', 'the atlas: the points of /atlas/plain.json',
    'the land under the atlas: the first part of /tiles/limewash.pmtiles', 'the land under the atlas: the last part of /tiles/night.pmtiles',
    'a picture of the family "pack": /media/met/2-960.avif', 'a picture of the family "share": /media/cards/1-960.avif', 'a picture of the family "av": /media/film/f-320.avif',
    'a 3D model: /media/models/m.glb', 'a film: the first part of /media/film/f.mp4', 'a film: the last part of /media/film/f.mp4', 'a sound: the first part of /media/sound/s.m4a',
    'the texts: their index /search/text/index.json answers', `the texts: a search for "${TEXTS_WORD}" finds passages`, 'the texts: the passage found is in /search/text/p/0.json and its page answers',
    'the open API: the Link header of a page names it', 'the open API: the head of a page names it', 'the open API: /api/v1/index.json answers', 'the open API: /.well-known/api-catalog is open to every origin', 'the open API: /openapi/v1.json is the one of this build',
    'the open API: place/aldham has its sources and its terms', 'the MCP server: initialize is answered', 'the MCP server: tools/list names its tools, and each only reads', `the MCP server: get_record gives ${GRAPH_RECORD}`, `the MCP server: a tool that asks the graph answers for ${GRAPH_RECORD}`,
    'the graph service: /api/graph/health is answered by the graph Worker', `the graph service: a fixed question is answered (${GRAPH_QUESTION})`,
  ]) assert.ok(text.includes(`ok    ${name}`), `missing check: ${name}\n${text}`);
  assert.match(summary, /Passed: all \d+ checks\./);
});

test('one missing part makes the test red, and the sentence says what is missing', async (t) => {
  const graph = await graphService(t);
  await graph.load();
  await graph.beat();
  const cases = [
    [['night.pmtiles'], /the land under the atlas: the first part of \/tiles\/night\.pmtiles {2}\(it is not in the bucket: run the workflow "Media"/, 2],
    [[`${ATLAS_PAGE.slice(1)}index.html`], /the atlas: its page answers and names the land under it {2}\(HTTP 404\)/, 1],
    [['atlas/index.json'], /its index \/atlas\/index\.json answers and lists places {2}\(HTTP 404, not a JSON file: the atlas would show no place\)/, 1],
    [['atlas/plain.json'], /the points of \/atlas\/plain\.json {2}\(HTTP 404/, 1],
    [['cards/1-960.avif'], /a picture of the family "share": \/media\/cards\/1-960\.avif {2}\(it is not in the bucket: run the workflow "Media"/, 1, 'media-sample'],
    [['models/m.glb'], /a 3D model: \/media\/models\/m\.glb {2}\(it is not in the bucket/, 1, 'media-sample'],
    [['film/f.mp4'], /a film: the first part of \/media\/film\/f\.mp4 {2}\(it is not in the bucket/, 2, 'media-sample'],
    [['.well-known/api-catalog'], /the open API: \/\.well-known\/api-catalog answers {2}\(HTTP 404/, 1],
    [['api/v1/index.json'], /the open API: \/api\/v1\/index\.json answers {2}\(HTTP 404/, 1],
    [['api/v1/place/aldham.json'], /the open API: \/api\/v1\/place\/aldham\.json answers {2}\(HTTP 404/, 1],
    [['data/search/al.json'], /the search: \/data\/search\/al\.json answers {2}\(HTTP 404: the search would find nothing\)/, 1],
    [['search/text/index.json'], /the texts: their index .* the search in the texts would find nothing/, 1],
    [[WORD_FILE], /the texts: a search for "Mountain" finds passages {2}\(no passage was found/, 1],
    [['search/text/p/0.json'], /the texts: the passage found is in \/search\/text\/p\/0\.json/, 1],
  ];
  for (const [without, pattern, count, also] of cases) {
    const site = await museum(t, { without, graph: graph.origin });
    const { code, text, failures, summary } = await site.run();
    assert.equal(code, 1, `${without} is missing and the test passed\n${text}`);
    const own = also === 'media-sample' ? failures.filter((line) => !/^FAIL {2}(\/media\/|a range request for \/media\/)/.test(line)) : failures;
    assert.equal(own.length, count, `${without}:\n${failures.join('\n')}`);
    assert.match(own.join('\n'), pattern);
    assert.match(summary, /\*\*Failed: \d+ of \d+ checks\.\*\*/);
  }
});

test('the smoke test asks no longer when the index of the texts answers and only the word is missing, and it waits while a file of the build is still on its way', async (t) => {
  const word = { ...PROMISES, atlas: false, media: false, graph: false, texts: { ...PROMISES.texts, word: 'Zebrafish' } };
  const site = await museum(t, { promises: word });
  const asked = async (options) => { let paused = 0; let clock = 0; const got = await smoke({ slug: 'testland', promises: word, origin: site.origin, dist: site.dist, mediaIndex: site.index, tilesList: site.tilesList, waitSeconds: 60, searchCode, now: () => clock, pause: async (ms) => { paused++; clock += ms; }, ...options }); return { ...got, paused }; };
  const { ok, paused, checks } = await asked({});
  assert.equal(ok, false);
  assert.equal(paused, 0, 'no second round');
  assert.match(checks.filter((c) => !c.ok).map((c) => c.detail).join(), /no text of this build holds the word: write another one into site\/promises\.json/);
  // The file of a word that the build has, and the host does not give yet.
  const late = await asked({ promises: { ...word, texts: PROMISES.texts }, fetch: (url, init) => (String(url).includes(`/${WORD_FILE}`) ? new Response('', { status: 404 }) : fetch(url, init)) });
  assert.equal(late.ok, false);
  assert.ok(late.paused > 1, 'it asks again');
});

test('a file that is there and is not the right one is red too', async (t) => {
  const graph = await graphService(t);
  await graph.load();
  const site = await museum(t, { graph: graph.origin });
  // The land is another archive; the model has other bytes; the film is not a film.
  await writeFile(join(site.tiles, 'limewash.pmtiles'), LAND['night.pmtiles']);
  await writeFile(join(site.media, 'models/m.glb'), Buffer.concat([Buffer.from('glTF', 'latin1'), bytesOf(5000, 1)]));
  await writeFile(join(site.media, 'film/f.mp4'), bytesOf(80_000, 1));
  const { failures } = await site.run();
  const text = failures.join('\n');
  assert.match(text, /the first part of \/tiles\/limewash\.pmtiles {2}\(content-range bytes 0-16383\/50008 \(the file of the list has 60008 bytes\)/);
  assert.match(text, /a 3D model: .*its bytes are not the ones that the media index gives/);
  assert.match(text, /a film: the first part of .*the file does not begin as a file of its kind does/);
});

test('an empty or a resting database is a warning; a graph Worker with no connection, or none, is red', async (t) => {
  // Empty: the site passes, and the warning names the workflow to start.
  const empty = await graphService(t);
  const first = await (await museum(t, { graph: empty.origin })).run();
  assert.equal(first.code, 0, first.text);
  assert.equal(first.warnings.length, 1);
  assert.match(first.warnings[0], /THE GRAPH DATABASE IS EMPTY.*every other page is complete\. Start the workflow "Neo4j sync" on main/);
  assert.match(first.summary, /> \[!WARNING\]\n> THE GRAPH DATABASE IS EMPTY/);
  // Paused: no answer, an answer with no result, or an error of the database.
  for (const failure of [{ kind: 'network', code: 'ENOTFOUND' }, { kind: 'status', status: 503 }, { kind: 'status', status: 404 }, { kind: 'neo4j', code: 'Neo.TransientError.General.DatabaseUnavailable', message: 'x', status: 503 }]) {
    const paused = await graphService(t);
    await paused.load();
    for (let i = 0; i < 4; i++) paused.fake.failures.push(failure);
    const run = await (await museum(t, { graph: paused.origin })).run();
    assert.equal(run.code, 0, run.text);
    assert.equal(run.warnings.length, 1, run.text);
    assert.match(run.warnings[0], /THE GRAPH DATABASE IS RESTING \("The graph database [^"]+"\).*press the resume button/);
  }
  // A sync is at work, or one broke off.
  const loading = await graphService(t);
  await loading.load();
  loading.fake.meta.set('sync', { ...loading.fake.meta.get('sync'), loading: 'f'.repeat(16) });
  const during = await (await museum(t, { graph: loading.origin })).run();
  assert.equal(during.code, 0, during.text);
  assert.match(during.warnings.join(), /THE GRAPH DATABASE IS BEING LOADED.*start it again on main/);
  // The graph Worker did not get its secrets.
  const bare = await graphService(t, { secrets: false });
  const unset = await (await museum(t, { graph: bare.origin })).run();
  assert.equal(unset.code, 1);
  assert.match(unset.failures.join('\n'), /one of the secrets NEO4J_URI, NEO4J_USERNAME, NEO4J_PASSWORD, NEO4J_DATABASE is missing from it/);
  // The secrets are of another instance.
  const wrong = await graphService(t);
  wrong.env.NEO4J_PASSWORD = 'another';
  const refused = await (await museum(t, { graph: wrong.origin })).run();
  assert.equal(refused.code, 1);
  assert.match(refused.failures.join('\n'), /the database refused the name or the password/);
  assert.doesNotMatch(refused.text, /another/);
  // The database is another museum's: the deploy is red, not a warning.
  const foreign = await graphService(t);
  await foreign.load();
  foreign.fake.meta.set('sync', { ...foreign.fake.meta.get('sync'), stamp: 'another-museum' });
  const elsewhere = await (await museum(t, { graph: foreign.origin })).run();
  assert.equal(elsewhere.code, 1);
  assert.match(elsewhere.failures.join('\n'), /the database carries the stamp of another museum/);
  assert.equal(elsewhere.warnings.length, 0, 'a wrong database is never taken for a resting one');
  assert.doesNotMatch(elsewhere.text, /another-museum|graph\.local\.test/);
  // The site Worker has no binding.
  const none = await (await museum(t)).run();
  assert.equal(none.code, 1);
  assert.match(none.failures.join('\n'), /the site Worker has no binding to the graph Worker/);
});

test('an old heartbeat is a warning', async (t) => {
  const graph = await graphService(t);
  await graph.load();
  await graph.beat(() => Date.now() - (HEARTBEAT_HOURS + 1) * 3_600_000);
  const { code, warnings } = await (await museum(t, { graph: graph.origin })).run();
  assert.equal(code, 0);
  assert.match(warnings.join('\n'), /The last heartbeat of the graph database is of .*Keep the graph database awake/);
});

test('a part that the museum does not have is not asked for; nothing else is ever passed over', async (t) => {
  const site = await museum(t, { without: ['night.pmtiles', 'models/m.glb'], promises: NOTHING });
  const { code, text } = await site.run();
  assert.equal(code, 0, text);
  assert.doesNotMatch(text, /the atlas:|the texts:|the graph service:|a film:/);
  const calls = [];
  const none = await partChecks({ promises: { ...NOTHING, search: [] }, get: async (path) => { calls.push(path); }, ...(await loadParts({ promises: NOTHING, tilesList: '/nowhere', mediaIndex: '/nowhere' })) });
  assert.deepEqual([none.checks, none.warnings, calls], [[], [], []]);
  // A file that a page shows is asked for whatever the promises say: a museum cannot unpromise a broken page.
  const broken = await (await museum(t, { without: ['film/f.mp4'], promises: NOTHING })).run();
  assert.equal(broken.code, 1);
  assert.match(broken.text, /FAIL {2}\/media\/film\/f\.mp4/);
  // A museum that promises pictures only is asked for pictures only.
  const pictures = await museum(t, { without: ['models/m.glb'], promises: { ...NOTHING, media: ['picture'] } });
  const run = await pictures.run();
  assert.match(run.text, /ok {4}a picture of the family "pack"/);
  assert.doesNotMatch(run.text, /a film:|a 3D model:/);
  assert.equal(familyOf('pack-0007.tar'), 'pack');
  assert.equal(familyOf('share-0001.tar'), 'share');
});

test('the promises of a museum: every part is named, and a mistake is an error that names it', async () => {
  const parse = (value) => parsePromises(JSON.stringify(value));
  assert.deepEqual(parse(PROMISES), PROMISES);
  assert.deepEqual(parse({ ...NOTHING, about: 'a note' }).atlas, false);
  assert.deepEqual([...PARTS], ['families', 'search', 'atlas', 'media', 'texts', 'graph']);
  assert.deepEqual([...MEDIA_KINDS], ['picture', 'model', 'film', 'sound']);
  // A part that is left out is not the same as a part that is not there.
  for (const part of PARTS) {
    const { [part]: _, ...rest } = PROMISES;
    assert.throws(() => parse(rest), new RegExp(`the part "${part}" is not named`));
  }
  for (const part of ['families', 'search']) assert.throws(() => parse({ ...PROMISES, [part]: false }), new RegExp(`every museum has the part "${part}"`));
  for (const [change, says] of [
    [{ v: 2 }, /must be \{"v":1/], [{ films: [] }, /"films" is no part/], [{ families: {} }, /at least one family/], [{ families: { place: '/place' } }, /families\.place must end with a slash/],
    [{ families: { place: '/' } }, /not the home page/], [{ families: { place: 'https://example.org/' } }, /must be an address of the museum/], [{ search: [] }, /"search" must list/],
    [{ search: ['/search/'] }, /search\[0\] must be a \.json file/], [{ atlas: true }, /"atlas" must be/], [{ atlas: { page: '/atlas/' } }, /atlas\.index must be an address/], [{ media: ['films'] }, /"media" must list kinds/],
    [{ media: [] }, /"media" must list kinds/], [{ texts: { index: '/a.json', word: ' ' } }, /texts\.word/], [{ graph: { record: 'x' } }, /"graph" must be/], [{ graph: null }, /"graph" must be/],
  ]) assert.throws(() => parse({ ...PROMISES, ...change }), says, JSON.stringify(change));
  assert.throws(() => parsePromises('{'), /is not JSON/);
  await assert.rejects(loadPromises('/nowhere/promises.json'), /the museum must say what it promises its visitors/);
  // The promises of the fixture museum are whole.
  assert.equal((await loadPromises(join(MUSEUM, 'site/promises.json'))).v, 1);
});

test('before a deploy publishes, a file that the smoke test will read and that is not there is named, with what writes it', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'museum-part-files-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const index = join(dir, 'derived', 'media');
  const list = join(dir, 'derived', 'tiles', 'tiles.json');
  const promised = join(dir, 'promises.json');
  await writeFile(promised, JSON.stringify(PROMISES));
  const every = ['--files-only', '--promises', promised, '--media-index', index, '--tiles', list];
  const run = async (argv, env = {}) => {
    const lines = [];
    const code = await smokeMain(argv, { env, log: (line) => lines.push(line), fetch: async () => assert.fail('a host was asked') });
    return { code, lines };
  };
  const summary = join(dir, 'summary.md');
  const none = await run(every, { GITHUB_STEP_SUMMARY: summary });
  assert.equal(none.code, 1);
  assert.deepEqual(none.lines, [
    `::error::The list of the tile archives is not in the commit (${list} is missing), and the smoke test reads it for the part "atlas". The maps step of the museum writes it: run it, commit what it wrote, then start this workflow again.`,
    `::error::The index of the media packs is not in the commit (${join(index, 'packs.json')} is missing), and the smoke test reads it for the part "media". tools/media/pack.ts writes it: run it, commit what it wrote, then start this workflow again.`,
  ]);
  assert.match(await readFile(summary, 'utf8'), /\*\*Nothing was published\.\*\* The list of the tile archives is not in the commit \(.*tiles\.json is missing\).* The index of the media packs is not in the commit \(.*packs\.json is missing\)/);
  // The smoke test itself says the same words, should it ever be started without the files: not a bare ENOENT.
  await assert.rejects(loadParts({ promises: PROMISES, tilesList: list, mediaIndex: index }), /^Error: The list of the tile archives is not in the commit .* The index of the media packs is not in the commit/);
  // The folder of the index alone is not the index.
  await mkdir(index, { recursive: true });
  await writeFile(join(index, 'files-00.jsonl'), '');
  assert.equal((await run(every)).lines.length, 2);
  await writeFile(join(index, 'packs.json'), '{"v":1,"packs":[]}\n');
  const half = await run(every);
  assert.deepEqual([half.code, half.lines.length], [1, 1]);
  assert.match(half.lines[0], /^::error::The list of the tile archives/);
  await mkdir(join(dir, 'derived', 'tiles'), { recursive: true });
  await writeFile(list, '{"v":1,"archives":[]}\n');
  assert.deepEqual(await run(every), { code: 0, lines: ['The commit holds every file that the smoke test reads.'] });
  assert.deepEqual(missingPartFiles({ promises: PROMISES, tilesList: list, mediaIndex: index }), []);
  assert.deepEqual(partFiles({ promises: PROMISES, tilesList: 'a', mediaIndex: 'b' }).map((f) => [f.part, f.file]), [['atlas', 'a'], ['media', join('b', 'packs.json')]]);
  // A part that the museum does not have needs no file, and a museum without promises stops the deploy here.
  await writeFile(promised, JSON.stringify(NOTHING));
  assert.equal((await run(['--files-only', '--promises', promised, '--media-index', '/nowhere', '--tiles', '/nowhere'])).code, 0);
  await assert.rejects(run(['--files-only', '--promises', join(dir, 'none.json')]), /must say what it promises/);
  await assert.rejects(run(['--files-only', '--origin', 'http://127.0.0.1:1']), (error) => error.usage === true && /--files-only asks no host/.test(error.message));
});

const SEARCH_CODE = new URL('../../site/scripts/search-text.js', import.meta.url);

test('the search page has the two functions that the smoke test runs', async () => {
  const real = await import(SEARCH_CODE.href);
  for (const name of Object.keys(searchCode)) assert.equal(typeof real[name], 'function', name);
});

test('an index that lacks a kind of media is found', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'museum-index-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(join(dir, 'files-00.jsonl'), `${JSON.stringify({ k: 'met/1-960.avif', h: 'a'.repeat(64), n: 1, p: 'pack-0001.tar' })}\n`);
  const few = await mediaParts(dir);
  const { checks } = await partChecks({ promises: { ...NOTHING, search: [], media: [...MEDIA_KINDS] }, get: async () => new Response('x', { headers: { 'content-type': 'image/avif' } }), media: few });
  assert.deepEqual(checks.filter((c) => !c.ok && c.name.startsWith('media:')).map((c) => c.name), ['media: the index lists a 3D model', 'media: the index lists a film', 'media: the index lists a sound']);
});
