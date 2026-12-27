// The two halves of the engine, joined: the generator builds Testland, the local server answers it with the code of the
// site Worker, and the smoke test of a deploy asks for everything that Testland promises (fixture/site/promises.json).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { main as smoke } from '../tools/deploy/smoke.mjs';
import { listen } from '../tools/dev/serve.mjs';

const ENGINE = join(import.meta.dirname, '..');
const FIXTURE = join(ENGINE, 'fixture');

test('the smoke test of a deploy passes on the build of Testland', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'testland-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const [dist, media] = [join(root, 'dist'), join(root, 'media')];
  execFileSync(process.execPath, [join(ENGINE, 'bin', 'museum.ts'), 'build', '--out', dist], { env: { ...process.env, MUSEUM_ROOT: FIXTURE }, stdio: 'pipe' });
  // Each data file says its licence in words too, and a licence that asks to share alike stands in the name of its file.
  const files = JSON.parse(readFileSync(join(dist, 'data', 'index.json'), 'utf8')).files;
  const words = readFileSync(join(dist, 'data', 'LICENCES.txt'), 'utf8');
  for (const f of files) assert.ok(words.includes(`${f.file.slice(6)}: ${f.licence}\n${f.credit.map((c) => `  credit: ${c.name}, ${c.licence}`).join('')}`), f.file);
  assert.ok(files.some((f) => f.file === '/data/object.cc-by-sa-4.0.jsonl.gz' && f.licence === 'CC BY-SA 4.0'));
  // The media index of Testland names files that do not exist. The preview cards are the ones that a page names.
  const index = join(FIXTURE, 'derived', 'media');
  const cards = readdirSync(index).filter((f) => /^files-.*\.jsonl$/.test(f)).flatMap((f) => readFileSync(join(index, f), 'utf8').trim().split('\n').map((l) => JSON.parse(l).k)).filter((k) => k.startsWith('cards/'));
  assert.ok(cards.length > 0);
  for (const key of cards) { mkdirSync(dirname(join(media, key)), { recursive: true }); copyFileSync(join(dist, 'share.jpg'), join(media, key)); }
  const { origin, close } = await listen({ slug: 'testland', dist, media });
  t.after(close);
  const lines = [];
  const code = await smoke(['--country', 'testland', '--origin', origin, '--dist', dist, '--promises', join(FIXTURE, 'site', 'promises.json')], { env: {}, log: (line) => lines.push(line) });
  assert.deepEqual(lines.filter((l) => l.startsWith('FAIL')), []);
  assert.equal(code, 0, lines.join('\n'));
  assert.ok(lines.some((l) => l.startsWith('ok    the texts: a search for "walk" finds passages')));
});
