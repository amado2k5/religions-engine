// islam.museum's cleanup must spare the folder of a museum. Two short copies of its script are in fixtures/.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { LAUNCH } from '../../tools/check/launch.ts';
import { CLEANUP, assertProtected, main, protectedFolderCheck, protectedFolders, sharesBuckets } from '../../tools/deploy/protected-folder.mjs';

const read = (name) => readFileSync(new URL(`fixtures/${name}`, import.meta.url), 'utf8');
const WITH = read('r2-cleanup-with.txt');
const WITHOUT = read('r2-cleanup-without.txt');
const serve = (text, status = 200) => { const asked = []; return { asked, pause: async () => {}, fetch: async (url, init) => { asked.push([url, init.headers['user-agent']]); return new Response(text, { status }); } }; };

test('the list is read from the script, without its comments', () => {
  assert.deepEqual(protectedFolders(WITH), ['_r2-sync', 'games', 'christianity', 'judaism', 'hinduism']);
  assert.deepEqual(protectedFolders(WITHOUT), ['_r2-sync', 'games', 'judaism', 'hinduism']);
});

test('a museum on the list passes; one that is not, or only in a comment or in another list, does not', async () => {
  const good = serve(WITH);
  assert.equal(await assertProtected('christianity', good), 'christianity');
  assert.deepEqual(good.asked, [[CLEANUP, 'islam.museum research (https://islam.museum)']]);
  await assert.rejects(assertProtected('christianity', serve(WITHOUT)), /the folder christianity\/ is not on the list SEPARATE/);
  await assert.rejects(assertProtected('buddhism', serve(WITH)), /the folder buddhism\/ is not on the list/);
  await assert.rejects(assertProtected('egypt', serve(WITH)), /serves no museum/);
});

test('it fails closed: no answer, another answer, or a script without a plain list', async () => {
  const gone = serve('not found', 404);
  await assert.rejects(assertProtected('christianity', gone), /could not be read \(.*HTTP 404.*it is not known whether the folder christianity\/ is safe/);
  assert.equal(gone.asked.length, 3);
  await assert.rejects(assertProtected('christianity', { fetch: async () => { throw new TypeError('fetch failed'); }, pause: async () => {} }), /could not be read \(.*fetch failed/);
  for (const text of ['', '<html>', "const KEEP = new Set(['christianity']);", `${WITH}\n${WITH}`, "// const SEPARATE = new Set(['christianity']);"]) await assert.rejects(assertProtected('christianity', serve(text)), /was not found/, text.slice(0, 30));
  for (const text of ["const SEPARATE = new Set([...MORE, 'christianity']);", 'const SEPARATE = new Set([]);']) await assert.rejects(assertProtected('christianity', serve(text)), /cannot be read/, text);
});

test('the command refuses a museum that is not the one of the folder, and the launch asks the same question', async () => {
  await assert.rejects(main(['--country', 'christianity'], serve(WITH)), /they must agree/);
  assert.ok(LAUNCH.includes(protectedFolderCheck));
  // The museum of the tests has no folder in a real bucket: nothing is asked.
  const none = serve(WITH);
  assert.deepEqual(await protectedFolderCheck.run(none), []);
  assert.equal(none.asked.length, 0);
});

test('our museums lie in our own buckets, so the cleanup of islam.museum is not asked about them', async () => {
  assert.equal(sharesBuckets(), false);
  assert.equal(sharesBuckets(['religion-museums', 'another-bucket']), true);
});
