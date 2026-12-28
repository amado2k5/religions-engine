// The layouts of the museums (site/design/): what every design gets from the engine, whatever it looks like.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { at, facing, tongue, type Version } from '../../site/design/blocks.ts';
import { findForm, museumOf } from '../../site/design/layout.ts';
import { placeNames } from '../../site/design/map.ts';
import { letterOf } from '../../site/kit/views.ts';
import { load } from '../../site/lib/store.ts';
import { partsOfSign } from '../../tools/fonts/ranges.ts';
import { undeclaredColours, type Design } from '../../tools/check/contrast.ts';

const version = (id: string, lit: number | undefined, lines: [string, string][]): Version => ({ id, lang: 'en', dir: 'ltr', edition: id, licence: 'CC0', terms: '', url: 'https://example.org/', ...(lit === undefined ? {} : { lit }), lines });

test('versions that count alike stand in rows of one reference; a parallel stands alone and is matched with nothing', () => {
  const f = facing({ title: 'T', system: 's', notes: [], aligned: [], versions: [version('a', 0, [['1:1', 'one'], ['1:2', 'two']]), version('p', undefined, [['7', 'other']]), version('b', 0, [['1:2', 'zwei'], ['1:3', 'drei']])] });
  assert.deepEqual(f.alike.map((v) => v.id), ['a', 'b']);
  assert.deepEqual(f.rows, [{ ref: '1:1', cells: ['one', undefined] }, { ref: '1:2', cells: ['two', 'zwei'] }, { ref: '1:3', cells: [undefined, 'drei'] }]);
  assert.deepEqual(f.apart.map((v) => v.id), ['p']);
});

test('the search field of a header has no name, so that no word is sent to the host without a script', () => {
  const form = findForm({ label: 'Find', button: 'Go' }).s;
  assert.doesNotMatch(form, /<input[^>]*\sname=/);
  assert.match(form, /action="\/search\/"/);
});

test('two names on the map never cover each other: the second takes another side, or stays in the list alone', () => {
  const names = placeNames([{ label: 'Antioch', x: 500, y: 200 }, { label: 'Edessa', x: 503, y: 201 }, { label: 'Rome', x: 100, y: 100 }], 1000);
  assert.equal(names[2], 0);
  assert.notEqual(names[0], names[1]);
  const many = placeNames(Array.from({ length: 12 }, (_, i) => ({ label: 'A long name of a place', x: 500 + i, y: 200 })), 1000);
  assert.ok(many.includes(undefined));
});

test('a decorative colour may draw a border and never a letter', () => {
  const surfaces = [{ name: 'ground', ground: '#ffffff', text: ['#000000'], ui: ['#000000'] }];
  const design: Design = { themes: { light: { surfaces, decor: ['#dddddd'] }, dark: { surfaces, decor: ['#dddddd'] } } };
  const faults = (css: string) => undeclaredColours([{ file: 'a.css', css }], design).length;
  assert.equal(faults(':root { --hair: #dddddd; } p { border-top: 1px solid var(--hair); }'), 0);
  assert.ok(faults(':root { --hair: #dddddd; } p { color: var(--hair); }') > 0);
  assert.ok(faults('p { color: #dddddd; }') > 0);
});

test('the heading of a part has the anchor that the text search leads to', () => { assert.equal(at({ id: 'account' }), 'h-account'); });

test('a vowel sign that is drawn on both sides of its letter brings its two parts into the font', () => {
  assert.deepEqual(partsOfSign(0x0bca), [0x0bc6, 0x0bbe]);
  assert.deepEqual(partsOfSign(0x0e33), [0x0e4d, 0x0e32]);
  assert.deepEqual(partsOfSign(0x0bbe), []);
  assert.deepEqual(partsOfSign(0x00e9), []);
});

test('a version in Latin letters says so', () => { assert.equal(tongue({ lang: 'pi-Latn' }), 'Pali, in Latin letters'); assert.equal(tongue({ lang: 'he' }), 'Hebrew'); });

test('a record without a page of its own has its row under its letter in the list of all names', () => {
  const none = () => { throw new Error('no page is written here'); };
  const { rowOf } = museumOf({ site: import.meta.dirname, sheet: [], firstFonts: [], themeColour: { dark: '#000', light: '#fff' }, lists: {}, names: { base: '/names/', title: 'Names', lede: '' }, nav: [], shell: none, record: none, list: none, namesPage: none, home: none });
  const store = load();
  const r = store.byClass.get('person')![0]!;
  r.low = true;
  assert.match(rowOf!(store, r), new RegExp(`^/names/${letterOf(r)}/`));
});

test('former records retain the public address of their collection', () => {
  const none = () => { throw new Error('no page is written here'); };
  const { formerAddress } = museumOf({
    site: import.meta.dirname, sheet: [], firstFonts: [], themeColour: { dark: '#000', light: '#fff' },
    lists: { object: { base: '/giving/', title: 'Objects', lede: '' } },
    names: { base: '/names/', title: 'Names', lede: '' }, nav: [],
    shell: none, record: none, list: none, namesPage: none, home: none,
  });
  assert.equal(formerAddress!('object/old'), '/giving/old/');
  assert.equal(formerAddress!('person/old'), undefined);
});
