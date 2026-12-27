// The local server shows a build through the code of the site Worker: a page, the 404 page and a folder address.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { memoryBucket } from '../tools/dev/bucket.mjs';
import { listen } from '../tools/dev/serve.mjs';
import { MUSEUMS } from '../tools/lib/config.mjs';

function build(t) {
  const dist = mkdtempSync(join(tmpdir(), 'serve-'));
  t.after(() => rmSync(dist, { recursive: true, force: true }));
  mkdirSync(join(dist, 'place', 'a'), { recursive: true });
  mkdirSync(join(dist, '_meta'));
  writeFileSync(join(dist, 'index.html'), '<title>Home</title>');
  writeFileSync(join(dist, 'place', 'a', 'index.html'), '<title>Place</title>');
  writeFileSync(join(dist, '404.html'), '<title>Nothing here</title>');
  writeFileSync(join(dist, '_meta', 'redirects.json'), '{}');
  return dist;
}

test('the local server answers as the site Worker does, for the museum of this process', async (t) => {
  const dist = build(t);
  for (const robots of ['allow', 'noindex']) {
    const { origin, close } = await listen({ dist, robots });
    try {
      const get = async (path) => { const r = await fetch(origin + path); return [r.status, await r.text()]; };
      assert.deepEqual(await get('/'), [200, '<title>Home</title>']);
      assert.deepEqual(await get('/place/a/'), [200, '<title>Place</title>']);
      assert.deepEqual(await get('/no-such-page/'), [404, '<title>Nothing here</title>']);
      assert.equal((await get('/_meta/redirects.json'))[0], 404, 'the notes of the build are no part of the site');
    } finally {
      await close();
    }
  }
});

test('the local server gives the Worker the folder and the host of the museum it is asked for', async () => {
  for (const slug of Object.keys(MUSEUMS)) {
    const bucket = memoryBucket({ [`${slug}/site/index.html`]: `<title>${slug}</title>` });
    const { origin, close } = await listen({ slug, bucket });
    try {
      assert.equal(await (await fetch(`${origin}/`)).text(), `<title>${slug}</title>`);
      assert.ok(bucket.reads.length > 0 && bucket.reads.every((r) => r.split(' ')[1].startsWith(`${slug}/`)), bucket.reads.join(', '));
    } finally {
      await close();
    }
  }
  await assert.rejects(listen({ slug: 'egypt', bucket: memoryBucket() }), /serves no museum/);
});

test('"museum serve" answers for the test museum', async (t) => {
  const dist = build(t);
  const child = spawn(process.execPath, [join(import.meta.dirname, '..', 'bin', 'museum.ts'), 'serve', '--dist', dist, '--port', '0'],
    { env: { ...process.env, MUSEUM_ROOT: join(import.meta.dirname, '..', 'fixture') }, stdio: ['ignore', 'pipe', 'pipe'] });
  t.after(() => child.kill());
  const origin = await new Promise((done, fail) => {
    let said = '';
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (d) => { said += d; const m = /is at (http:\/\/127\.0\.0\.1:\d+)\//.exec(said); if (m) done(m[1]); });
    child.on('exit', () => fail(new Error(`the server stopped: ${said}`)));
  });
  const answer = await fetch(`${origin}/place/a/`);
  assert.deepEqual([answer.status, await answer.text()], [200, '<title>Place</title>']);
});
