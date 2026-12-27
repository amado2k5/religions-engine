// The lists of a museum of a religion: names that opponents gave, the must-have list, and the marks of Coptic.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openWanted, wantedProblems } from '../../tools/ingest/lib/gaps.ts';
import { guardNames, refusedName } from '../../tools/ingest/lib/names-guard.ts';
import { norm, useRules } from '../../site/scripts/search-keys.js';

test('a name that opponents gave does not reach a community, and stays in the title of an object', () => {
  // "zzhostile" is the one word of Testland's list.
  assert.equal(refusedName('tradition/a', 'The Zzhostile Church'), true);
  assert.equal(refusedName('person/a', 'A Zzhostile'), true);
  assert.equal(refusedName('object/a', 'The Zzhostile Stele'), false);
  assert.equal(refusedName('object/a', 'The zzinsult Stele'), true, 'an insult is refused everywhere');
  assert.equal(refusedName('tradition/a', 'The Upper House'), false);
});

test('a name that a reader approved for one record stays there and nowhere else', () => {
  const reviewed = { 'tradition/a': ['Zzhostile Church of the Hill'] };
  assert.equal(refusedName('tradition/a', 'Zzhostile Church of the Hill', false, { reviewed }), false);
  assert.equal(refusedName('tradition/b', 'Zzhostile Church of the Hill', false, { reviewed }), true);
  const rec = { id: 'tradition/a', names: [{ t: 'Zzhostile Church of the Hill' }, { t: 'Zzhostiles' }, { t: 'zzhostile' }] };
  guardNames(rec, { reviewed, wrong: {} });
  assert.deepEqual(rec.names.map((n) => n.t), ['Zzhostile Church of the Hill', 'Zzhostiles']);
});

test('a wanted subject is open until it has a record or a reason, and names no record that is gone', () => {
  const w = { id: 'family/a', under: 'Families', name: 'A' };
  const ids = new Set(['tradition/a']);
  assert.deepEqual(wantedProblems([w, { ...w, id: 'family/b', has: ['tradition/a'] }, { ...w, id: 'family/c', left: 'No source of any kind was found' }], ids), []);
  assert.deepEqual(openWanted([w, { ...w, id: 'family/b', has: ['tradition/a'] }, { ...w, id: 'family/c', left: 'No source of any kind was found' }]).map((x) => x.id), ['family/a']);
  assert.match(wantedProblems([w, w], ids).join(), /two wanted subjects/);
  assert.match(wantedProblems([{ ...w, left: 'no' }], ids).join(), /states a reason/);
  assert.match(wantedProblems([{ ...w, has: ['tradition/a'], left: 'No source of any kind was found' }], ids).join(), /has records and is left out/);
  const gone = wantedProblems([{ ...w, has: ['tradition/gone'] }], ids).join();
  assert.match(gone, /1 of its 1 record/); assert.doesNotMatch(gone, /tradition\/gone/);
  assert.match(wantedProblems([{ ...w, id: 'Family A' }], ids).join(), /an id in small letters/);
});

test('a Coptic name is found without the stroke above its letters', () => {
  useRules({ folds: [], words: [] });
  assert.equal(norm('ⲙ\u0305ⲙⲁⲩ'), norm('ⲙⲙⲁⲩ'));
  assert.equal(norm('ⲉ\u0300ⲃⲟⲗ'), norm('ⲉⲃⲟⲗ'));
});
