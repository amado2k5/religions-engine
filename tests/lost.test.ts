// What the screen says of a record that the museum does not hold (tools/check/lost.ts). The checks run without the private lists, so none of them can know why it is missing.
import './lib/own-work.ts';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Check, Problem } from '../tools/check/lib.ts';
import { idsIn, namesLost, openLines, openText } from '../tools/check/lost.ts';
import { runList } from '../tools/check/runner.ts';
import { LOST_ROWS } from '../tools/ingest/lib/reports.ts';

const CLASSES = new Set(['person', 'media', 'place', 'story']);

test('an id is found as an id, as an address and as a file, and a folder or a shard is none', () => {
  for (const text of ['person/test-x', '"person/test-x"', '/person/test-x/', 'https://test.example/person/test-x/', 'https://test.example/ar/person/test-x/#a', '/ku-latn/person/test-x/', 'content/en/person/test-x.md:12: a text', 'content/en/person/test-x.cites.json',
    'dist/person/test-x/index.html', '/private/tmp/m/dist/ar/person/test-x/index.html', 'a link to person/test-x.', '(person/test-x: 3)', '`person/test-x`', 'media/a:person/test-x',
    'cards/person/test-x.jpg', '/media/cards/person/test-x.jpg', 'https://test.example/media/cards/person/test-x.jpg', '$MUSEUM_WORK/media/cards/person/test-x.jpg is a preview card'])
    assert.ok(idsIn(text, CLASSES).includes('person/test-x'), text);
  for (const text of ['data/person/people-00.jsonl', 'derived/media/packs.json', 'schema/media-review/a.json', '$MUSEUM_WORK/media/a/b.webp', 'site/person/x.ts', '/all/person/kind/ruler/', '/media/cards/x.jpg', 'cards/unknown/x.jpg', 'cards/person/', 'cards-0001.tar', 'https://test.example/media/test/4-960.avif', 'person/Test', 'and/or', 'a person / test', 'person/'])
    assert.deepEqual(idsIn(text, CLASSES), [], text);
});

test('whatever check speaks of a record that is not there, the screen has the count and the place where a person looks, and the check fails as before', async () => {
  const problems: Problem[] = [
    { file: 'content/en/person/test-not-there.md', message: 'no page prints this account' },
    { file: 'content/en/story/test-story.md', line: 3, message: 'a link to person/test-not-there, and there is no such record' },
    { file: 'schema/picture-links.json', message: 'person/test-not-there is no record' }, { file: 'museum.json', message: 'map.outside names place/test-not-there' },
    { file: 'site/addresses.lock', message: 'the address /sultan/test-not-there/ is not in the build', lost: true },
    { file: 'derived/media/packs.json', message: 'cards/person/test-not-there.jpg is a preview card of a record that has none' },
    { file: 'data/person/people-00.jsonl', line: 1, message: 'person/test-ruler-one: has no source' },
  ];
  const check = (name: string, run: Check['run']): Check => ({ name, about: name, run });
  const out: string[] = [];
  const code = await runList([check('a', () => problems), check('b', () => { throw new Error('the story names person/test-not-there, and the museum has no such record'); }), { ...check('c', () => []), note: 'without person/test-not-there' }], [], (l) => out.push(l));
  const text = out.join('\n');
  assert.equal(code, 1);
  assert.doesNotMatch(text, /test-not-there/);
  assert.match(text, /FAIL +a +7 problem\(s\)/);
  assert.match(text, /person\/test-ruler-one: has no source/, 'a record of the museum is named');
  assert.match(text, /content\/en\/: 2 row\(s\) name what the museum does not hold; they stand in .*lost-rows\.json/);
  for (const file of ['schema/picture-links.json', 'museum.json', 'site/addresses.lock', 'derived/media/packs.json']) assert.ok(text.includes(`${file}: 1 row(s) name what the museum does not hold`), file);
  assert.ok(existsSync(LOST_ROWS));
  const rows = (JSON.parse(readFileSync(LOST_ROWS, 'utf8')) as { rows: Record<string, { row: string }[]> }).rows;
  assert.equal(rows['museum check a']!.length, 6);
  assert.match(rows['museum check b']![0]!.row, /the story names person\/test-not-there/);
});

test('a build that stops at a text of such a record says so without the name, and a shared subject of the engine is public', () => {
  assert.match(openText('museum build', 'content/en/story/a.md: the story names person/test-not-there, and the museum has no such record'), /^1 row\(s\) name what the museum does not hold/);
  assert.equal(openText('museum build', 'the page is too long'), 'the page is too long');
  assert.equal(namesLost('event/partition-1947 is a shared subject, and the museum has no record of it'), false);
  assert.deepEqual(openLines('museum check a', []), []);
});
