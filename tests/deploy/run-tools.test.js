// The small tools that a workflow runs around a deploy: which museum a run is about, the list of several museums, and
// the media that no page names any more.
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { main as countriesMain, matrixOf } from '../../tools/deploy/countries.mjs';
import { factsOf, main as factsMain } from '../../tools/deploy/facts.mjs';
import { hiddenMedia, main as hiddenMain, namedIn } from '../../tools/deploy/hidden-media.mjs';
import { MUSEUMS } from '../../tools/lib/config.mjs';
import { MUSEUM, SLUG, fakeS3, makeFixture, siteFiles, testStore } from './helpers.js';

const EIGHT = Object.keys(MUSEUMS).filter((slug) => slug !== SLUG);

async function folder(t) {
  const dir = await mkdtemp(join(tmpdir(), 'museum-run-tools-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

test('the facts of a run: museum.json and the repository must be one museum', async (t) => {
  for (const slug of EIGHT) {
    assert.deepEqual(factsOf(slug, `amado2k5/${slug}-museum`), { country: slug, upper: slug.toUpperCase(), host: `${slug}.islam.museum`, origin: `https://${slug}.islam.museum`, uat_origin: `https://uat-${slug}.islam.museum` });
    // A museum.json that was copied from a sister stops here, before anything is published.
    for (const other of EIGHT.filter((s) => s !== slug)) assert.throws(() => factsOf(slug, `amado2k5/${other}-museum`), /whose repository is/);
    assert.throws(() => factsOf(slug, `somebody/${slug}-museum`), /whose repository is/);
  }
  assert.throws(() => factsOf(SLUG, 'amado2k5/testland-museum'), /the test museum of the engine/);
  for (const slug of ['egypt', 'morocco', 'atlantis']) assert.throws(() => factsOf(slug, `amado2k5/${slug}-museum`), /serves no museum/);

  const dir = await folder(t);
  const base = JSON.parse(await readFile(join(MUSEUM, 'museum.json'), 'utf8'));
  await writeFile(join(dir, 'museum.json'), JSON.stringify({ ...base, country: { slug: 'hinduism', name: 'Hinduism', wikidata: MUSEUMS.hinduism.wikidata } }));
  process.env.MUSEUM_ROOT = dir;
  try {
    const { config } = await import('../../tools/lib/config.mjs');
    assert.equal(typeof config, 'function');
    const output = join(dir, 'output');
    factsMain(['--repository', 'amado2k5/hinduism-museum', '--country', 'hinduism'], { env: { GITHUB_OUTPUT: output }, log: () => {} });
    assert.equal(await readFile(output, 'utf8'), 'country=hinduism\nupper=HINDUISM\nhost=hinduism.islam.museum\norigin=https://hinduism.islam.museum\nuat_origin=https://uat-hinduism.islam.museum\n');
    assert.throws(() => factsMain(['--repository', 'amado2k5/buddhism-museum'], { env: {}, log: () => {} }), /whose repository is amado2k5\/hinduism-museum/);
    assert.throws(() => factsMain(['--repository', 'amado2k5/hinduism-museum', '--country', 'buddhism'], { env: {}, log: () => {} }), /they must agree/);
  } finally {
    process.env.MUSEUM_ROOT = MUSEUM;
  }
});

test('a list of museums becomes a matrix, and one wrong name stops all of it', async (t) => {
  assert.deepEqual(matrixOf('christianity, judaism'), [{ country: 'christianity', upper: 'CHRISTIANITY', repository: 'amado2k5/christianity-museum' }, { country: 'judaism', upper: 'JUDAISM', repository: 'amado2k5/judaism-museum' }]);
  assert.equal(matrixOf(EIGHT.join(',')).length, 4);
  for (const bad of ['egypt', 'christianity,morocco', SLUG, 'Christianity', 'christianity;judaism', '../x', 'constructor', '$(id)']) assert.throws(() => matrixOf(bad), /not a museum of this engine/, bad);
  for (const none of ['', ' , ', undefined]) assert.throws(() => matrixOf(none), /name at least one museum/);
  assert.throws(() => matrixOf('christianity,judaism,christianity'), /named twice: christianity/);
  const output = join(await folder(t), 'output');
  countriesMain(['--countries', 'hinduism'], { env: { GITHUB_OUTPUT: output }, log: () => {} });
  assert.equal(await readFile(output, 'utf8'), 'matrix=[{"country":"hinduism","upper":"HINDUISM","repository":"amado2k5/hinduism-museum"}]\n');
});

test('a media file is found in every way that a page may name it', () => {
  const keys = new Set(['met/1-960.avif', 'met/2-960.avif', 'film/f.mp4', 'a/media/x.webp', 'cards/c.jpg']);
  const found = (text) => [...namedIn(text, keys)];
  for (const text of ['<img src="/media/met/1-960.avif">', '<img srcset="/media/met/0-1.avif 480w, /media/met/1-960.avif 960w">', '"https:\\/\\/x.org\\/media\\/met\\/1-960.avif"', 'url(/media/met/1-960.avif)', '{"p":"met/1-960.avif"}', '?u=%2Fmedia%2Fmet%2F1-960.avif', '../media/met/1-960.avif?v=2', 'https://x.org/media/met/1-960.avif.']) assert.deepEqual(found(text), ['met/1-960.avif'], text);
  assert.deepEqual(found('/media/a/media/x.webp'), ['a/media/x.webp']);
  for (const text of ['', 'met/1-960', '/media/met/11-960.avif', 'xmet/1-960.avif']) assert.deepEqual(found(text), [], text);
});

test('the media that no page names: plain keys and addresses, and nothing is touched', async (t) => {
  const files = siteFiles();
  files['place/aldham/index.html'] = files['place/aldham/index.html'].replace('</h1>', '</h1>\n<img src="/media/met/1-960.avif" alt="">');
  const fx = await makeFixture({ files });
  t.after(fx.remove);
  const h = 'a'.repeat(64);
  const index = join(await folder(t), 'media');
  await mkdir(index);
  await writeFile(join(index, 'packs.json'), JSON.stringify({ v: 1, packs: [{ name: 'pack-0001.tar', sha256: h, bytes: 9, files: 1 }] }));
  await writeFile(join(index, 'files-00.jsonl'), `${JSON.stringify({ k: 'met/9-480.avif', h, n: 1, p: 'pack-0001.tar' })}\n`);
  const manifest = { v: 1, files: { 'met/1-960.avif': { h, n: 1 }, 'met/9-480.avif': { h, n: 1 }, 'hidden/7-960.avif': { h, n: 1 } } };
  const s3 = fakeS3();
  s3.objects.set('religion-museums-test/testland/_meta/media-manifest.json', { bytes: Buffer.from(JSON.stringify(manifest)), etag: '"x"' });
  const lines = [];
  const summary = join(index, 'summary.md');
  const out = join(index, 'out.tsv');
  const makeStore = (target) => testStore(s3, { bucket: target.bucket });
  const result = await hiddenMain(['--environment', 'uat', '--dist', fx.dist, '--index', index, '--min-pages', '1', '--out', out], { env: { GITHUB_STEP_SUMMARY: summary }, log: (line) => lines.push(line), makeStore });
  assert.equal(result.held, 3);
  assert.deepEqual(result.hidden.map((one) => [one.key, one.address, one.listed]), [
    ['testland/media/hidden/7-960.avif', 'https://uat-testland.islam.museum/media/hidden/7-960.avif', false],
    ['testland/media/met/9-480.avif', 'https://uat-testland.islam.museum/media/met/9-480.avif', true],
  ]);
  // Each key and each address stands on a line of its own, ready to be copied.
  for (const one of result.hidden) for (const line of [one.key, one.address]) assert.ok(lines.includes(line), line);
  assert.match(lines[0], /2 of the 3 media files.*Nothing was deleted.*1 of them are still in the media index/);
  assert.match(await readFile(summary, 'utf8'), /\| `testland\/media\/hidden\/7-960\.avif` \| https:\/\/uat-testland/);
  assert.equal((await readFile(out, 'utf8')).split('\n').length, 3);
  // One read of the manifest, and no other request.
  assert.deepEqual(s3.ops.filter((op) => !['get', 'getText', 'read'].includes(op.op)), []);
  assert.equal(s3.objects.size, 1);

  const ask = (options) => hiddenMedia({ slug: SLUG, environmentName: 'production', manifest, dist: fx.dist, minPages: 1, ...options });
  assert.equal((await ask()).hidden[0].address, 'https://testland.islam.museum/media/hidden/7-960.avif');
  assert.deepEqual(await ask({ manifest: null }), { held: 0, hidden: [] });
  // A part of a museum would list living pictures; a build without its number is not trusted either.
  await assert.rejects(ask({ minPages: 1000 }), /fewer than min_pages \(1000\)/);
  await assert.rejects(ask({ minPages: null }), /the number min_pages is not known/);
  await assert.rejects(ask({ manifest: { v: 2, files: {} } }), /not a manifest of version 1/);
  await assert.rejects(ask({ manifest: { v: 1, files: { '../../egypt/site/index.html': { h, n: 1 } } } }), /refusing/);
  await assert.rejects(ask({ dist: index }), /run the build/);
});
