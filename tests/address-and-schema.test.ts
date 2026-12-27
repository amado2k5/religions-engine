// The address of a record and back, and the lists of the engine with what a museum adds to them.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addressOf, classOfPath, idOfAddress, pathTables } from '../site/lib/address.ts';
import { BASE_SCHEMAS, mergeSchema, museumSchema, schema, type BaseSchema } from '../tools/lib/schema.ts';
import { floorNumber } from '../tools/lib/floors.ts';

test('an id gives its address, and the address gives the id', () => {
  for (const cls of Object.keys(schema('classes').classes)) {
    const id = `${cls}/test-one`;
    assert.equal(idOfAddress(addressOf(id)), id);
    assert.equal(idOfAddress(`${addressOf(id)}?q=1#a`), id);
  }
  for (const page of ['/', '/about/', '/no-such-class/x/', '/place/', '/place/a/b/', 'https://example.org/place/a/']) assert.equal(idOfAddress(page), undefined, page);
  assert.equal(classOfPath('no-such-class'), undefined);
});

test('a museum has its own word for a class, and the word leads to one class only', () => {
  const t = pathTables({ area: { path: 'island', page: true }, place: { page: true } });
  assert.deepEqual([t.paths.get('area'), t.classes.get('island'), t.classes.get('area'), t.paths.get('place')], ['island', 'area', undefined, 'place']);
  assert.throws(() => pathTables({ area: { path: 'land', page: true }, state: { path: 'land', page: true } }), /the same path "land"/);
  assert.throws(() => pathTables({ area: { path: 'place', page: true }, place: { path: 'town', page: true } }), /is the id of another class/);
  assert.throws(() => pathTables({ area: { path: 'My Land', page: true } }), /lower-case words/);
});

test('a museum adds keys and rows to a base list', () => {
  assert.deepEqual(mergeSchema('kinds', { kinds: { place: { city: ['city', 'cities'] } } }, { kinds: { place: { oasis: ['oasis', 'oases'] } } }),
    { kinds: { place: { city: ['city', 'cities'], oasis: ['oasis', 'oases'] } } });
  assert.deepEqual(mergeSchema('values', { rows: [['a', 1]] }, { rows: [['b', 2], ['a', 1]] }), { rows: [['a', 1], ['b', 2]] });
  // The same value again is no change, and the words of a class are the museum's own.
  assert.deepEqual(mergeSchema('flags', { flags: { x: 'means x' } }, { flags: { x: 'means x' } }), { flags: { x: 'means x' } });
  assert.deepEqual(mergeSchema('classes', { classes: { area: { label: 'area', page: true } } }, { classes: { area: { label: 'island', path: 'island' } } }),
    { classes: { area: { label: 'island', page: true, path: 'island' } } });
});

test('a museum that changes the meaning of a base key is stopped, with the key and both values', () => {
  assert.throws(() => mergeSchema('flags', { flags: { x: 'means x' } }, { flags: { x: 'means y' } }), /"flags\.x".*"means x".*"means y"/s);
  assert.throws(() => mergeSchema('kinds', { kinds: { place: { city: ['city', 'cities'] } } }, { kinds: { place: { city: ['town', 'towns'] } } }), /kinds\.place\.city/);
  assert.throws(() => mergeSchema('values', { rows: [['a', 1]] }, { rows: [['a', 2]] }), /the engine says/);
  assert.throws(() => mergeSchema('classes', { classes: { area: { page: true } } }, { classes: { area: { page: false } } }), /classes\.area\.page/);
  assert.throws(() => mergeSchema('quran-suras', {}, {}), /belongs to the engine/);
});

test('every base list loads, and a list of the museum alone is asked for by another door', () => {
  for (const name of BASE_SCHEMAS) assert.equal(typeof schema(name as BaseSchema), 'object', name);
  assert.throws(() => museumSchema('kinds'), /base list/);
  assert.throws(() => museumSchema('no-such-list'), /has no schema\/no-such-list\.json/);
  assert.deepEqual(museumSchema('no-such-list', { a: 1 }), { a: 1 });
});

test('a number that only a museum can state has no default', () => {
  assert.equal(floorNumber('stories', 'x', { stories: 0 }), 0);
  assert.throws(() => floorNumber('stories', 'the least number of stories', {}), /"floors\.stories" \(the least number of stories\)/);
  for (const bad of [-1, NaN, '3']) assert.throws(() => floorNumber('stories', 'x', { stories: bad as number }), /has no default/);
});
